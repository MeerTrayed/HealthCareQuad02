import { z } from 'zod';
import pkg from './client/index.js';
import { createApp, allow, internal, call, audit, canView, dbUrl, here, start } from '../shared.js';

const db = new pkg.PrismaClient({ datasourceUrl: dbUrl('audit') });
const app = createApp();
const schema = z.object({ userId: z.string().max(50), action: z.string().max(40), target: z.string().max(100) });
app.post('/internal/events', internal, async (req, res) => {
  await db.event.create({ data: schema.parse(req.body) });
  res.sendStatus(201);
});
app.get('/api/audit', allow('ADMIN'), async (req, res) =>
  res.json(await db.event.findMany({ orderBy: { id: 'desc' }, take: 100 })));
start(app, 4006);
