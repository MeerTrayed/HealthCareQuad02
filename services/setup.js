import { appendFileSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const env = '../auth-service/.env';
if (!readFileSync(env, 'utf8').includes('INTERNAL_KEY'))
  appendFileSync(env, `\nINTERNAL_KEY="${randomBytes(32).toString('hex')}"\n`);
process.loadEnvFile(env);
const base = process.env.DATABASE_URL;
for (const s of ['patient', 'doctor', 'appointment', 'files', 'audit'])
  execSync(`npx prisma db push --schema=${s}/schema.prisma`, { stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: base.replace(/\/[^/?]*(\?.*)?$/, `/healthcare_${s}`) } });
