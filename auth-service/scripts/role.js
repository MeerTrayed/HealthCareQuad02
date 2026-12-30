import { PrismaClient } from '@prisma/client';
const [email, role] = process.argv.slice(2);
const db = new PrismaClient();
await db.user.update({ where: { email: email.toLowerCase() }, data: { role } });
console.log(`${email} is now ${role}. Log out and log in again.`);
await db.$disconnect();
