import "dotenv/config";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { hash } from "argon2";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";

const url = new URL(process.env.DATABASE_URL!);
if (process.argv[2] !== url.hostname + url.pathname || !process.argv[3]) {
  throw new Error("Pass the exact hostname/database and a new private login file path.");
}
const roster = [
  ["mrhassen", "Mr Hassen", "admin"],
  ["moncefhssan", "Moncef Hssan", "reception"],
  ["medalitrad", "Med Ali Trad", "reception"],
  ["medaziz", "Medaziz", "reception"],
  ["mariemjmal", "Mariem Jmal", "doctor", "spec_cardiology"],
  ["maramthabet", "Maram Thabet", "doctor", "spec_dentistry"],
  ["nourhouda", "Nour Houda", "doctor", "spec_pediatrics"],
];
const accounts = await Promise.all(roster.map(async ([name, display, role, specialty]) => {
  const password = randomBytes(12).toString("base64url");
  return { email: name + "@carevia.com", display, role, specialty, password, passwordHash: await hash(password) };
}));
writeFileSync(process.argv[3], accounts.map(a => a.email + "  " + a.password).join("\n") + "\n", {flag:"wx", mode:0o600});
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
try {
  await db.$transaction(async tx => {
    await tx.emailMessage.deleteMany();
    await tx.notification.deleteMany();
    await tx.auditLog.deleteMany();
    await tx.waitlistEntry.deleteMany();
    await tx.bookingRequest.deleteMany();
    await tx.appointment.deleteMany();
    await tx.scheduleException.deleteMany();
    await tx.staffProfile.deleteMany();
    await tx.doctor.deleteMany();
    await tx.user.deleteMany();
    for (const a of accounts) {
      const [firstName, ...rest] = a.display.split(" ");
      const identity = {firstName, lastName: rest.join(" "), email: a.email};
      const user = await tx.user.create({data:{...identity, passwordHash:a.passwordHash, type:"STAFF"}});
      const doctor = a.specialty && await tx.doctor.create({data:{
        ...identity, userId:user.id, specialties:{connect:{id:a.specialty}},
        weeklySchedules:{create:Array.from({length:6}, (_, i) => ({
          dayOfWeek:i+1, startMinute:i===5?540:480, endMinute:i===5?780:1080,
          breakStartMinute:i===5?null:750, breakEndMinute:i===5?null:810
        }))}
      }});
      await tx.staffProfile.create({data:{userId:user.id, roleId:"role_"+a.role, doctorId:doctor ? doctor.id : null}});
    }
  });
} finally { await db.$disconnect(); }
