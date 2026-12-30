import { z } from 'zod';
import pkg from './client/index.js';
import { createApp, allow, internal, call, audit, canView, dbUrl, here, start } from '../shared.js';

const db = new pkg.PrismaClient({ datasourceUrl: dbUrl('doctor') });
const app = createApp();
const schema = z.object({ specialty: z.string().min(2).max(60),
  startHour: z.coerce.number().int().min(8).max(17), endHour: z.coerce.number().int().min(9).max(18) })
  .refine(d => d.endHour > d.startHour);

app.get('/api/doctors', allow('PATIENT', 'DOCTOR', 'ADMIN'), async (req, res) =>
  res.json(await db.doctor.findMany()));
app.put('/api/doctors/me', allow('DOCTOR'), async (req, res) => {
  const input = schema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: 'Hours must be 8 to 18, end after start.' });
  const userId = req.user.sub, data = { ...input.data, name: req.user.name };
  await db.doctor.upsert({ where: { userId }, update: data, create: { userId, ...data } });
  audit(req, 'UPDATE_SCHEDULE', userId);
  res.json({ message: 'Schedule saved.' });
});
app.get('/internal/doctors/:id', internal, async (req, res) => {
  const d = await db.doctor.findUnique({ where: { userId: req.params.id } });
  d ? res.json(d) : res.sendStatus(404);
});
start(app, 4003);
