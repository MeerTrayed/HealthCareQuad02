import { z } from 'zod';
import pkg from './client/index.js';
import { createApp, allow, internal, call, audit, canView, dbUrl, here, start } from '../shared.js';

const db = new pkg.PrismaClient({ datasourceUrl: dbUrl('patient') });
const app = createApp();
const schema = z.object({ phone: z.string().max(20), dob: z.string().date(),
  bloodType: z.string().max(3), allergies: z.string().max(500) });

app.get('/api/patients/:id', allow('PATIENT', 'DOCTOR'), async (req, res) => {
  const id = req.params.id === 'me' ? req.user.sub : req.params.id;
  if (!await canView(req, id)) {
    audit(req, 'DENIED_RECORD', id);
    return res.status(404).json({ error: 'Not found.' });
  }
  audit(req, 'VIEW_RECORD', id);
  res.json(await db.record.findUnique({ where: { userId: id } }) ?? {});
});
app.put('/api/patients/me', allow('PATIENT'), async (req, res) => {
  const input = schema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: 'Check the details and date of birth.' });
  const userId = req.user.sub;
  await db.record.upsert({ where: { userId }, update: input.data, create: { userId, ...input.data } });
  audit(req, 'UPDATE_RECORD', userId);
  res.json({ message: 'Record saved.' });
});
start(app, 4002);
