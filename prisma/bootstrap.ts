/**
 * Safe, idempotent production bootstrap (never deletes anything):
 *  - creates the four roles registration depends on
 *  - creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME (only if that email doesn't exist)
 * Run automatically on deploy: `npm run db:bootstrap`.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  for (const [name, label] of [["CITIZEN", "Citizen / Driver"], ["VEHICLE_OWNER", "Vehicle Owner"], ["GOVERNMENT", "Government Authority"], ["ADMIN", "Administrator"]]) {
    await db.role.upsert({ where: { name }, create: { name, label }, update: { label } });
  }
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) { console.log("Roles ready. (Set ADMIN_EMAIL and ADMIN_PASSWORD to create the first administrator.)"); return; }
  if (password.length < 10) throw new Error("ADMIN_PASSWORD must be at least 10 characters.");
  if (await db.user.findUnique({ where: { email } })) { console.log(`Roles ready. Admin ${email} already exists — left unchanged.`); return; }
  const role = await db.role.findUniqueOrThrow({ where: { name: "ADMIN" } });
  await db.user.create({ data: { email, name: process.env.ADMIN_NAME?.trim() || "Administrator", passwordHash: await bcrypt.hash(password, 11), roleId: role.id } });
  console.log(`Roles ready. Created administrator ${email}.`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
