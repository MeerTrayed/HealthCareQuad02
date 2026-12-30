import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const privateKey = readFileSync('keys/private.pem');
const publicKey = readFileSync('keys/public.pem');
const cookie = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' };
const dummyHash = bcrypt.hashSync('not-a-real-password', 12);

const audit = (userId, action) => fetch('http://127.0.0.1:4006/internal/events', { method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-internal-key': process.env.INTERNAL_KEY },
  body: JSON.stringify({ userId, action, target: '' }) }).catch(() => {});

const app = express();
app.set('trust proxy', 'loopback');
app.use(helmet(), express.json({ limit: '10kb' }), cookieParser());

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10,
  message: { error: 'Too many attempts. Try again in 15 minutes.' } });

const email = z.string().trim().toLowerCase().email().max(120);
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  password: z.string().min(10).max(72)
    .regex(/[a-z]/).regex(/[A-Z]/).regex(/[0-9]/),
});
const loginSchema = z.object({ email, password: z.string().min(1).max(72) });

app.post('/api/auth/register', limiter, async (req, res) => {
  const input = registerSchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error:
    'Enter your name, a valid email, and a password of 10+ characters with upper case, lower case and a number.' });
  const { name, password } = input.data;
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    // role is never read from the request, so nobody can register as ADMIN
    await prisma.user.create({ data: { name, email: input.data.email, passwordHash } });
  } catch (e) {
    if (e.code === 'P2002') return res.status(409).json({ error: 'Could not register with these details.' });
    throw e;
  }
  res.status(201).json({ message: 'Account created. You can now log in.' });
});

app.post('/api/auth/login', limiter, async (req, res) => {
  const input = loginSchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: 'Enter your email and password.' });
  const user = await prisma.user.findUnique({ where: { email: input.data.email } });
  const ok = await bcrypt.compare(input.data.password, user?.passwordHash ?? dummyHash);
  audit(user?.id ?? '', user && ok ? 'LOGIN' : 'LOGIN_FAILED');
  if (!user || !ok) return res.status(401).json({ error: 'Wrong email or password.' });
  const token = jwt.sign({ sub: user.id, role: user.role, name: user.name }, privateKey,
    { algorithm: 'RS256', expiresIn: '15m' });
  res.cookie('token', token, { ...cookie, maxAge: 15 * 60 * 1000 })
    .json({ name: user.name, role: user.role });
});

app.get('/api/auth/me', async (req, res) => {
  let claims;
  try {
    claims = jwt.verify(req.cookies.token, publicKey, { algorithms: ['RS256'] });
  } catch {
    return res.status(401).json({ error: 'Please log in.' });
  }
  const user = await prisma.user.findUnique({ where: { id: claims.sub },
    select: { name: true, role: true } });
  if (!user) return res.status(401).json({ error: 'Please log in.' });
  res.json(user);
});

app.post('/api/auth/logout', (req, res) => res.clearCookie('token', cookie).status(204).end());

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: 'Something went wrong.' });
});

app.listen(4001, '127.0.0.1', () => console.log('Auth service on 4001'));
