import { z } from 'zod';
import pkg from './client/index.js';
import { createApp, allow, internal, call, audit, canView, dbUrl, here, start } from '../shared.js';

const db = new pkg.PrismaClient({ datasourceUrl: dbUrl('appointment') });
const app = createApp();
const schema = z.object({ doctorId: z.string().uuid(), date: z.string().date(), hour: z.coerce.number().int() });
const mine = req => req.user.role === 'DOCTOR' ? { doctorId: req.user.sub } : { patientId: req.user.sub };

app.get('/api/appointments', allow('PATIENT', 'DOCTOR'), async (req, res) =>
  res.json(await db.appointment.findMany({ where: mine(req), orderBy: [{ date: 'asc' }, { hour: 'asc' }] })));
app.post('/api/appointments', allow('PATIENT'), async (req, res) => {
  const bad = error => res.status(400).json({ error });
  const input = schema.safeParse(req.body);
  if (!input.success) return bad('Choose a doctor, date and time.');
  const { doctorId, date, hour } = input.data;
  const reply = await call(4003, `/internal/doctors/${doctorId}`);
  if (!reply.ok) return bad('Doctor not found.');
  const doctor = await reply.json();
  if (hour < doctor.startHour || hour >= doctor.endHour) return bad('Outside the doctor’s hours.');
  if ([0, 6].includes(new Date(date).getUTCDay())) return bad('Weekdays only.');
  if (new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+08:00`) < new Date()) return bad('Choose a future time.');
  try {
    const a = await db.appointment.create({ data: { doctorId, date, hour, doctorName: doctor.name,
      patientId: req.user.sub, patientName: req.user.name } });
    audit(req, 'BOOK', a.id);
  } catch (e) {
    if (e.code === 'P2002') return bad('That slot is taken.');
    throw e;
  }
  res.status(201).json({ message: 'Appointment booked.' });
});
app.delete('/api/appointments/:id', allow('PATIENT', 'DOCTOR'), async (req, res) => {
  const { count } = await db.appointment.deleteMany({ where: { id: req.params.id, ...mine(req) } });
  audit(req, count ? 'CANCEL' : 'DENIED_CANCEL', req.params.id);
  count ? res.json({ message: 'Appointment cancelled.' }) : res.status(404).json({ error: 'Not found.' });
});
app.get('/internal/link/:doctorId/:patientId', internal, async (req, res) =>
  res.sendStatus(await db.appointment.findFirst({ where: req.params }) ? 200 : 404));
start(app, 4004);
