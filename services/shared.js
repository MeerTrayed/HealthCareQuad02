import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const here = p => fileURLToPath(new URL(p, import.meta.url));
process.loadEnvFile(here('../auth-service/.env'));
if (!process.env.INTERNAL_KEY) throw new Error('Run "npm run setup" first');
const publicKey = readFileSync(here('../auth-service/keys/public.pem'));
export const dbUrl = n => process.env.DATABASE_URL.replace(/\/[^/?]*(\?.*)?$/, `/healthcare_${n}`);

export function createApp() {
  const app = express();
  app.use(helmet(), express.json({ limit: '10kb' }), cookieParser());
  return app;
}
export const allow = (...roles) => (req, res, next) => {
  try { req.user = jwt.verify(req.cookies.token, publicKey, { algorithms: ['RS256'] }); }
  catch { return res.status(401).json({ error: 'Please log in again.' }); }
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Not allowed.' });
  next();
};
export const internal = (req, res, next) =>
  req.get('x-internal-key') === process.env.INTERNAL_KEY ? next() : res.sendStatus(403);
export const call = (port, path, options = {}) => fetch(`http://127.0.0.1:${port}${path}`, {
  ...options, headers: { 'Content-Type': 'application/json', 'x-internal-key': process.env.INTERNAL_KEY } });
export const audit = (req, action, target = '') => call(4006, '/internal/events', { method: 'POST',
  body: JSON.stringify({ userId: req.user.sub, action, target }) }).catch(() => {});
// IDOR check: the patient, or a doctor who has an appointment with that patient
export const canView = async (req, patientId) => req.user.sub === patientId ||
  (req.user.role === 'DOCTOR' && (await call(4004, `/internal/link/${req.user.sub}/${patientId}`)).ok);
export function start(app, port) {
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 500)
      .json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File must be 2 MB or less.' : 'Something went wrong.' });
  });
  app.listen(port, '127.0.0.1', () => console.log(`Listening on ${port}`));
}
