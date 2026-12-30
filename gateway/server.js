import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';

const app = express();
const routes = { auth: 4001, patients: 4002, doctors: 4003, appointments: 4004, files: 4005, audit: 4006 };
for (const [name, port] of Object.entries(routes))
  app.use(createProxyMiddleware({ target: `http://127.0.0.1:${port}`, pathFilter: `/api/${name}`, xfwd: true }));
app.listen(4000, '127.0.0.1', () => console.log('Gateway on 4000'));
