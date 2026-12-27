import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "argon2";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const doctors = [
  ["doc_medalitrad", "user_medalitrad", "Medalitrad", "", "medalitrad@carevia.local", "13579Medalitrad"],
  ["doc_maramrabet", "user_maramrabet", "Maram", "Rabet", "maramrabet@carevia.local", "13579MaramRabet"],
  ["doc_nourhouda", "user_nourhouda", "Nour Houda", "", "nourhouda@carevia.local", "13579NourHouda"],
  ["doc_maryemjmal", "user_maryemjmal", "Maryem", "Jmal", "maryemjmal@carevia.local", "13579MaryemJmal"],
] as const;
const names = ["Amina Trabelsi", "Ahmed Ben Salem", "Sarra Kallel", "Youssef Mejri", "Hana Gharbi", "Walid Jaziri", "Meriem Saidi", "Fares Haddad", "Rania Ayari", "Omar Tlili", "Amel Chaabane", "Karim Dridi", "Nour Ben Amor", "Malek Hamdi", "Sonia Mzabi", "Hichem Belhassen", "Asma Ferchichi", "Bilel Khemiri", "Dorra Ben Romdhane", "Anis Jelassi", "Lina Karray", "Seif Ben Youssef", "Leila Mabrouk", "Tarek Sassi", "Nadia Ktari", "Mehdi Bouazizi", "Wafa Zribi", "Rayen Ben Ali", "Imen Saad", "Sofiene Mansour", "Ines Cherif", "Moez Lahmar", "Sabrine Kammoun", "Hamza Feki", "Mariem Ben Salem", "Ayoub Riahi", "Chaima Guesmi", "Zied Baccouche", "Houda Sfar", "Adem Jelidi", "Nesrine Mami", "Fadhel Jlassi", "Rim Ben Amor", "Wassim Kefi", "Mouna Jaziri", "Samiha Triki"];

async function main() {
  const role = await prisma.staffRole.findUniqueOrThrow({ where: { id: "role_doctor" } });
  for (const [doctorId, userId, firstName, lastName, email, password] of doctors) {
    await prisma.doctor.upsert({ where: { id: doctorId }, create: { id: doctorId, firstName, lastName, email }, update: { firstName, lastName, email } });
    const user = await prisma.user.upsert({ where: { id: userId }, create: { id: userId, type: "STAFF", email, firstName, lastName, passwordHash: await hash(password) }, update: { email, firstName, lastName } });
    await prisma.staffProfile.upsert({ where: { userId }, create: { userId: user.id, doctorId, roleId: role.id }, update: { doctorId, roleId: role.id } });
    await prisma.doctor.update({ where: { id: doctorId }, data: { userId } });
  }
  for (let i = 0; i < names.length; i++) {
    const [firstName, ...rest] = names[i].split(" ");
    const n = i + 5;
    await prisma.user.upsert({ where: { id: `user_patient${n}` }, create: { id: `user_patient${n}`, type: "PATIENT", email: `${firstName.toLowerCase()}${n}@carevia.local`, firstName, lastName: rest.join(" "), passwordHash: await hash(`13579${firstName}`) }, update: {} });
  }
  const appointments = await prisma.appointment.findMany({ where: { status: { in: ["PENDING", "CONFIRMED"] } }, orderBy: { startsAt: "asc" } });
  for (let i = 0; i < appointments.length; i++) await prisma.appointment.update({ where: { id: appointments[i].id }, data: { doctorId: doctors[i % doctors.length][0] } });
  const patientIds = (await prisma.user.findMany({ where: { type: "PATIENT" }, select: { id: true }, orderBy: { id: "asc" } })).map((p) => p.id);
  const doctorServices = [
    ["doc_medalitrad", "svc_general_consult", "general"],
    ["doc_maramrabet", "svc_dental_checkup", "dental"],
    ["doc_nourhouda", "svc_pediatric", "pediatric"],
    ["doc_maryemjmal", "svc_cardio", "cardio"],
  ] as const;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  let created = 0;
  // Fill a fixed rolling presentation window: 30 days back through 60 days ahead.
  // This keeps the agenda useful when reviewers move between months.
  for (let day = -30; day <= 60; day++) {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() + day);
    const weekday = date.getUTCDay();
    if (weekday === 0) continue;
    const slots = weekday === 6 ? 5 : 8;
    for (let doctorIndex = 0; doctorIndex < doctorServices.length; doctorIndex++) {
      const [doctorId, serviceId, specialty] = doctorServices[doctorIndex];
      for (let slot = 0; slot < Math.min(10, slots); slot++) {
        const startsAt = new Date(date);
        const startMinute = (weekday === 6 ? 9 * 60 : 8 * 60) + slot * 45;
        startsAt.setUTCMinutes(startMinute);
        const endsAt = new Date(startsAt.getTime() + 30 * 60 * 1000);
        const reference = `care-${date.toISOString().slice(0, 10)}-${doctorIndex + 1}-${slot + 1}`;
        // One distinct patient per simultaneous slot across the clinic.
        const patientIndex = ((day * 32 + doctorIndex * 8 + slot) % patientIds.length + patientIds.length) % patientIds.length;
        const patientId = patientIds[patientIndex];
        const existing = await prisma.appointment.findUnique({ where: { reference } });
        if (!existing) {
          const past = startsAt < new Date();
          await prisma.appointment.create({ data: { reference, doctorId, serviceId, patientId, startsAt, endsAt, status: past ? "COMPLETED" : "CONFIRMED", checkedInAt: past ? new Date(startsAt.getTime() - 8 * 60 * 1000) : null, cancellationReason: null } });
          created++;
        }
      }
    }
  }
  console.log(`Synced ${doctors.length} doctors, ${names.length + 4} patients, ${appointments.length + created} active appointments (${created} new).`);
}
main().finally(() => prisma.$disconnect());
