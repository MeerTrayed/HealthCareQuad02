import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import pkg from './client/index.js';
import { createApp, allow, internal, call, audit, canView, dbUrl, here, start } from '../shared.js';

const db = new pkg.PrismaClient({ datasourceUrl: dbUrl('files') });
const app = createApp();
mkdirSync(here('./files/uploads'), { recursive: true });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });
// check the file's first bytes, not the name or type sent by the browser
const types = [['25504446', 'application/pdf', 'pdf'], ['89504e47', 'image/png', 'png'], ['ffd8ff', 'image/jpeg', 'jpg']];

app.post('/api/files', allow('PATIENT'), upload.single('file'), async (req, res) => {
  const hex = req.file?.buffer.subarray(0, 4).toString('hex');
  const type = types.find(t => hex?.startsWith(t[0]));
  if (!type) return res.status(400).json({ error: 'Only PDF, PNG or JPG files.' });
  const id = randomUUID();
  const name = req.file.originalname.replace(/\.[^.]*$/, '').replace(/[^\w -]/g, '_').slice(0, 60) + '.' + type[2];
  writeFileSync(here(`./files/uploads/${id}`), req.file.buffer);
  await db.file.create({ data: { id, name, mime: type[1], ownerId: req.user.sub } });
  audit(req, 'UPLOAD', id);
  res.status(201).json({ message: 'File uploaded.' });
});
app.get('/api/files', allow('PATIENT', 'DOCTOR'), async (req, res) => {
  const ownerId = String(req.query.patient ?? req.user.sub);
  if (!await canView(req, ownerId)) return res.status(404).json({ error: 'Not found.' });
  res.json(await db.file.findMany({ where: { ownerId } }));
});
app.get('/api/files/:id/download', allow('PATIENT', 'DOCTOR'), async (req, res) => {
  const f = await db.file.findUnique({ where: { id: req.params.id } });
  if (!f || !await canView(req, f.ownerId)) {
    audit(req, 'DENIED_FILE', req.params.id);
    return res.status(404).json({ error: 'Not found.' });
  }
  audit(req, 'DOWNLOAD', f.id);
  res.type(f.mime).download(here(`./files/uploads/${f.id}`), f.name);
});
start(app, 4005);
