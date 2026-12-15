/**
 * Carevia — synthetic seed data (Phase 2, task 2.3).
 *
 * Idempotent: safe to run repeatedly (upserts on stable ids/slugs/emails).
 * Synthetic demonstration data ONLY — no real patient data (spec §2).
 *
 * Run: pnpm seed   (or: pnpm exec prisma db seed)
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "argon2";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/** Demo password for ALL synthetic accounts (documented in README). */
const DEMO_PASSWORD = "CareviaDemo123!";

const now = new Date();

/**
 * Times are UTC-naive clinic wall-clock times (see DECISIONS.md / time.utils).
 * Build seeds in UTC so demo appointments line up with engine-generated slots.
 */
function daysFromNow(n: number, hour = 9, minute = 0): Date {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() + n);
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}

function addMinutes(d: Date, m: number): Date {
  return new Date(d.getTime() + m * 60_000);
}

async function main() {
  const passwordHash = await hash(DEMO_PASSWORD);

  // ------------------------------------------------------------------ clinic
  await prisma.clinicSettings.upsert({
    where: { id: "clinic" },
    create: {
      id: "clinic",
      clinicName: "Carevia Clinic",
      taglineFr: "Des soins, en toute simplicité.",
      taglineEn: "Care made simple.",
      introFr:
        "La Clinique Carevia accueille ses patients dans un environnement moderne et apaisant. " +
        "Notre équipe de médecins et de soignants met tout en œuvre pour des soins de qualité, " +
        "avec des rendez-vous simples à prendre.",
      introEn:
        "Carevia Clinic welcomes its patients in a modern, calming environment. " +
        "Our team of doctors and caregivers is committed to quality care, " +
        "with appointments that are simple to book.",
      address: "14 Avenue Habib Bourguiba",
      city: "Tunis",
      phone: "+216 71 123 456",
      email: "contact@carevia-demo.local",
      website: "https://carevia.example",
    },
    update: {},
  });

  const openingHours: Array<[number, boolean, number | null, number | null]> = [
    [1, true, 480, 1080], // Mon 08:00–18:00
    [2, true, 480, 1080],
    [3, true, 480, 1080],
    [4, true, 480, 1080],
    [5, true, 480, 1080],
    [6, true, 540, 780], // Sat 09:00–13:00
    [0, false, null, null], // Sun closed
  ];
  for (const [dayOfWeek, isOpen, openMinute, closeMinute] of openingHours) {
    await prisma.clinicOpeningHour.upsert({
      where: {
        settingsId_dayOfWeek: { settingsId: "clinic", dayOfWeek },
      },
      create: { settingsId: "clinic", dayOfWeek, isOpen, openMinute, closeMinute },
      update: { isOpen, openMinute, closeMinute },
    });
  }

  // -------------------------------------------------------------- specialties
  const specialties = [
    {
      id: "spec_general",
      slug: "general-medicine",
      nameFr: "Médecine générale",
      nameEn: "General medicine",
      descriptionFr: "Consultations, suivi et prévention pour toute la famille.",
      descriptionEn: "Consultations, follow-up and prevention for the whole family.",
      sortOrder: 1,
    },
    {
      id: "spec_dentistry",
      slug: "dentistry",
      nameFr: "Dentisterie",
      nameEn: "Dentistry",
      descriptionFr: "Soins dentaires conservateurs et prothèses.",
      descriptionEn: "Conservative dental care and prosthetics.",
      sortOrder: 2,
    },
    {
      id: "spec_pediatrics",
      slug: "pediatrics",
      nameFr: "Pédiatrie",
      nameEn: "Pediatrics",
      descriptionFr: "Suivi de croissance et soins des enfants.",
      descriptionEn: "Growth monitoring and child care.",
      sortOrder: 3,
    },
    {
      id: "spec_cardiology",
      slug: "cardiology",
      nameFr: "Cardiologie",
      nameEn: "Cardiology",
      descriptionFr: "Évaluation et suivi de la santé cardiaque.",
      descriptionEn: "Assessment and follow-up of heart health.",
      sortOrder: 4,
    },
  ];
  for (const s of specialties) {
    await prisma.specialty.upsert({
      where: { id: s.id },
      create: s,
      update: { ...s },
    });
  }

  // ----------------------------------------------------------------- services
  const services = [
    {
      id: "svc_general_consult",
      specialtyId: "spec_general",
      slug: "general-consultation",
      nameFr: "Consultation générale",
      nameEn: "General consultation",
      defaultDurationMin: 30,
      autoConfirm: true,
      sortOrder: 1,
    },
    {
      id: "svc_follow_up",
      specialtyId: "spec_general",
      slug: "medical-follow-up",
      nameFr: "Suivi médical",
      nameEn: "Medical follow-up",
      defaultDurationMin: 15,
      autoConfirm: true,
      sortOrder: 2,
    },
    {
      id: "svc_dental_checkup",
      specialtyId: "spec_dentistry",
      slug: "dental-checkup",
      nameFr: "Contrôle dentaire",
      nameEn: "Dental check-up",
      defaultDurationMin: 30,
      autoConfirm: false,
      sortOrder: 3,
    },
    {
      id: "svc_dental_cleaning",
      specialtyId: "spec_dentistry",
      slug: "dental-cleaning",
      nameFr: "Detartrage",
      nameEn: "Dental cleaning",
      defaultDurationMin: 45,
      autoConfirm: false,
      sortOrder: 4,
    },
    {
      id: "svc_pediatric",
      specialtyId: "spec_pediatrics",
      slug: "pediatric-visit",
      nameFr: "Consultation pédiatrique",
      nameEn: "Pediatric visit",
      defaultDurationMin: 20,
      autoConfirm: true,
      sortOrder: 5,
    },
    {
      id: "svc_cardio",
      specialtyId: "spec_cardiology",
      slug: "cardiology-consultation",
      nameFr: "Consultation cardiologie",
      nameEn: "Cardiology consultation",
      defaultDurationMin: 45,
      autoConfirm: false,
      sortOrder: 6,
    },
  ];
  for (const s of services) {
    await prisma.service.upsert({
      where: { id: s.id },
      create: s,
      update: { ...s },
    });
  }

  // ------------------------------------------------------------------ doctors
  const doctors = [
    {
      id: "doc_amina",
      firstName: "Amina",
      lastName: "Ben Salah",
      email: "amina.bensalah@carevia-demo.local",
      photoUrl: "/images/doctors/doctor-1.jpg",
      bioFr:
        "Médecin généraliste avec 12 ans d'expérience, spécialiste du suivi pediatric et de la médecine de famille.",
      bioEn:
        "General practitioner with 12 years of experience, specializing in pediatric follow-up and family medicine.",
      sortOrder: 1,
      specialtyIds: ["spec_general", "spec_pediatrics"],
    },
    {
      id: "doc_youssef",
      firstName: "Youssef",
      lastName: "Trabelsi",
      email: "youssef.trabelsi@carevia-demo.local",
      photoUrl: "/images/doctors/doctor-2.jpg",
      bioFr: "Chirurgien-dentiste, focus sur les soins conservateurs et l'implantologie.",
      bioEn: "Dentist focused on conservative care and implantology.",
      sortOrder: 2,
      specialtyIds: ["spec_dentistry"],
    },
    {
      id: "doc_leila",
      firstName: "Leila",
      lastName: "Haddad",
      email: "leila.haddad@carevia-demo.local",
      photoUrl: "/images/doctors/doctor-1.jpg",
      bioFr: "Cardiologue, consultation de dépistage et suivi au long cours.",
      bioEn: "Cardiologist for screening consultations and long-term follow-up.",
      sortOrder: 3,
      specialtyIds: ["spec_cardiology"],
    },
    {
      id: "doc_karim",
      firstName: "Karim",
      lastName: "Mansour",
      email: "karim.mansour@carevia-demo.local",
      photoUrl: "/images/doctors/doctor-2.jpg",
      bioFr: "Médecin généraliste et dentiste, consultations adultes.",
      bioEn: "General practitioner and dentist, adult consultations.",
      sortOrder: 4,
      specialtyIds: ["spec_general", "spec_dentistry"],
    },
  ];
  for (const d of doctors) {
    const { specialtyIds, ...rest } = d;
    await prisma.doctor.upsert({
      where: { id: d.id },
      create: { ...rest, specialties: { connect: specialtyIds.map((id) => ({ id })) } },
      update: { ...rest, specialties: { set: specialtyIds.map((id) => ({ id })) } },
    });
  }

  // Weekly schedules: minutes-from-midnight, break 12:30–13:30 (750–810)
  const weekday: Array<[number, number, number]> = [
    [1, 480, 1020],
    [2, 480, 1020],
    [3, 480, 1020],
    [4, 480, 1020],
    [5, 480, 1020],
  ];
  const schedules: Record<string, Array<[number, number, number]>> = {
    doc_amina: [...weekday, [6, 540, 780]], // + Sat morning
    doc_youssef: [
      [2, 480, 1020],
      [3, 480, 1020],
      [4, 480, 1020],
      [5, 480, 1020],
      [6, 480, 780],
    ],
    doc_leila: [
      [1, 540, 1020],
      [3, 540, 1020],
      [5, 540, 1020],
    ],
    doc_karim: weekday.slice(0, 4), // Mon–Thu
  };
  for (const [doctorId, days] of Object.entries(schedules)) {
    for (const [dayOfWeek, startMinute, endMinute] of days) {
      await prisma.weeklySchedule.upsert({
        where: { doctorId_dayOfWeek: { doctorId, dayOfWeek } },
        create: { doctorId, dayOfWeek, startMinute, endMinute, breakStartMinute: 750, breakEndMinute: 810 },
        update: { startMinute, endMinute, breakStartMinute: 750, breakEndMinute: 810 },
      });
    }
  }

  // Per-doctor service durations (a few overrides of the service default)
  const durations: Array<[string, string, number]> = [
    ["doc_amina", "svc_general_consult", 30],
    ["doc_amina", "svc_follow_up", 15],
    ["doc_amina", "svc_pediatric", 20],
    ["doc_youssef", "svc_dental_checkup", 30],
    ["doc_youssef", "svc_dental_cleaning", 60], // override: 60 instead of 45
    ["doc_leila", "svc_cardio", 45],
    ["doc_karim", "svc_general_consult", 30],
    ["doc_karim", "svc_dental_checkup", 30],
  ];
  for (const [doctorId, serviceId, durationMin] of durations) {
    await prisma.doctorServiceDuration.upsert({
      where: { doctorId_serviceId: { doctorId, serviceId } },
      create: { doctorId, serviceId, durationMin },
      update: { durationMin },
    });
  }

  // ----------------------------------------------------------- roles + users
  const ALL_PERMISSIONS = [
    "APPOINTMENTS_MANAGE",
    "PATIENTS_MANAGE",
    "DOCTORS_MANAGE",
    "SCHEDULES_MANAGE",
    "SERVICES_MANAGE",
    "SETTINGS_MANAGE",
    "STAFF_MANAGE",
    "ROLES_MANAGE",
    "LANDING_MANAGE",
    "ANALYTICS_VIEW",
    "REQUESTS_MANAGE",
    "WAITLIST_MANAGE",
    "AUDIT_VIEW",
  ] as const;

  const roles = [
    {
      id: "role_admin",
      name: "Administrateur",
      description: "Accès complet au système.",
      isSystem: true,
      permissions: [...ALL_PERMISSIONS],
    },
    {
      id: "role_reception",
      name: "Réception",
      description: "Gestion des rendez-vous et des patients.",
      isSystem: true,
      permissions: [
        "APPOINTMENTS_MANAGE",
        "PATIENTS_MANAGE",
        "REQUESTS_MANAGE",
        "WAITLIST_MANAGE",
        "ANALYTICS_VIEW",
      ],
    },
    {
      id: "role_doctor",
      name: "Médecin",
      description: "Agenda personnel et rendez-vous assignés.",
      isSystem: true,
      permissions: ["APPOINTMENTS_MANAGE", "ANALYTICS_VIEW"],
    },
  ];
  for (const r of roles) {
    const { permissions, ...rest } = r;
    await prisma.staffRole.upsert({
      where: { id: r.id },
      create: {
        ...rest,
        permissions: { create: permissions.map((permission) => ({ permission })) },
      },
      update: {
        ...rest,
        permissions: {
          deleteMany: {},
          create: permissions.map((permission) => ({ permission })),
        },
      },
    });
  }

  const staff = [
    {
      id: "user_admin",
      email: "admin@carevia-demo.local",
      firstName: "Nadia",
      lastName: "Aloui",
      roleId: "role_admin",
      doctorId: null as string | null,
    },
    {
      id: "user_reception",
      email: "reception@carevia-demo.local",
      firstName: "Mohamed",
      lastName: "Sassi",
      roleId: "role_reception",
      doctorId: null,
    },
    {
      id: "user_amina",
      email: "amina.bensalah@carevia-demo.local",
      firstName: "Amina",
      lastName: "Ben Salah",
      roleId: "role_doctor",
      doctorId: "doc_amina",
    },
    {
      id: "user_youssef",
      email: "youssef.trabelsi@carevia-demo.local",
      firstName: "Youssef",
      lastName: "Trabelsi",
      roleId: "role_doctor",
      doctorId: "doc_youssef",
    },
  ];
  for (const s of staff) {
    const { roleId, doctorId, ...userFields } = s;
    await prisma.user.upsert({
      where: { id: s.id },
      create: {
        ...userFields,
        type: "STAFF",
        passwordHash,
      },
      update: { passwordHash },
    });
    await prisma.staffProfile.upsert({
      where: { userId: s.id },
      create: { userId: s.id, roleId: s.roleId, doctorId: s.doctorId },
      update: { roleId: s.roleId, doctorId: s.doctorId },
    });
    if (s.doctorId) {
      await prisma.doctor.update({
        where: { id: s.doctorId },
        data: { userId: s.id },
      });
    }
  }

  const patients = [
    {
      id: "user_patient1",
      email: "patient@carevia-demo.local",
      firstName: "Ahmed",
      lastName: "Ben Ali",
      phone: "+216 55 000 111",
      dateOfBirth: new Date("1990-04-12"),
      additionalInfoEnabled: true,
      address: "8 Rue de Marseille, Tunis",
      emergencyContact: "Leila Ben Ali — +216 55 000 999",
    },
    {
      id: "user_patient2",
      email: "salma@carevia-demo.local",
      firstName: "Salma",
      lastName: "Trabelsi",
      phone: "+216 55 000 222",
      dateOfBirth: new Date("1985-11-02"),
      additionalInfoEnabled: false,
    },
  ];
  for (const p of patients) {
    await prisma.user.upsert({
      where: { id: p.id },
      create: { ...p, type: "PATIENT", passwordHash },
      update: { passwordHash },
    });
  }

  // ------------------------------------------------------------- appointments
  const appt1Start = daysFromNow(2, 10, 0);
  const appt5Start = daysFromNow(2, 10, 40); // respects 10-min cooldown after appt1
  const appointments = [
    {
      reference: "seed_appt_1",
      patientId: "user_patient1",
      doctorId: "doc_amina",
      serviceId: "svc_general_consult",
      startsAt: appt1Start,
      endsAt: addMinutes(appt1Start, 30),
      status: "CONFIRMED" as const,
    },
    {
      reference: "seed_appt_2",
      patientId: "user_patient2",
      doctorId: "doc_youssef",
      serviceId: "svc_dental_checkup",
      startsAt: daysFromNow(3, 14, 0),
      endsAt: daysFromNow(3, 14, 30),
      status: "PENDING" as const, // approval-required service
    },
    {
      reference: "seed_appt_3",
      patientId: "user_patient1",
      doctorId: "doc_amina",
      serviceId: "svc_follow_up",
      startsAt: daysFromNow(-5, 9, 0),
      endsAt: daysFromNow(-5, 9, 15),
      status: "COMPLETED" as const,
    },
    {
      reference: "seed_appt_4",
      guestFullName: "Invité Démo",
      guestEmail: "guest@carevia-demo.local",
      guestPhone: "+216 55 777 000",
      doctorId: "doc_leila",
      serviceId: "svc_cardio",
      startsAt: daysFromNow(1, 11, 0),
      endsAt: daysFromNow(1, 11, 45),
      status: "CONFIRMED" as const,
      createdByGuest: true,
    },
    {
      reference: "seed_appt_5",
      patientId: "user_patient1",
      doctorId: "doc_amina",
      serviceId: "svc_follow_up",
      startsAt: appt5Start,
      endsAt: addMinutes(appt5Start, 15),
      status: "CONFIRMED" as const,
    },
  ];
  for (const a of appointments) {
    const { reference, ...rest } = a;
    await prisma.appointment.upsert({
      where: { reference },
      create: { reference, ...rest },
      update: { ...rest },
    });
  }

  // --------------------------------------------- booking request + waitlist
  await prisma.bookingRequest.upsert({
    where: { id: "seed_req_1" },
    create: {
      id: "seed_req_1",
      patientId: "user_patient2",
      serviceId: "svc_cardio",
      doctorId: "doc_leila",
      preferredDates: [daysFromNow(7, 0, 0), daysFromNow(8, 0, 0)],
      preferredTimes: ["09:00", "14:00"],
      message: "Je cherche un créneau la semaine prochaine si possible.",
      status: "OPEN",
    },
    update: {},
  });

  await prisma.waitlistEntry.upsert({
    where: { id: "seed_wl_1" },
    create: {
      id: "seed_wl_1",
      patientId: "user_patient1",
      serviceId: "svc_dental_checkup",
      doctorId: "doc_youssef",
      preferredDates: [daysFromNow(4, 0, 0)],
      preferredTimes: ["10:00", "15:00"],
      status: "WAITING",
    },
    update: {},
  });

  // ------------------------------------------------- testimonials + FAQ
  const testimonials = [
    {
      id: "testi_1",
      authorName: "S. Bouazizi",
      authorLocation: "Tunis",
      quoteFr: "Prise de rendez-vous simple et rapide, personnel très accueillant.",
      quoteEn: "Simple and quick booking, very welcoming staff.",
      rating: 5,
      sortOrder: 1,
    },
    {
      id: "testi_2",
      authorName: "M. Gharbi",
      authorLocation: "Ariana",
      quoteFr: "Les rappels par email m'aident beaucoup à ne jamais oublier un rendez-vous.",
      quoteEn: "Email reminders really help me never miss an appointment.",
      rating: 5,
      sortOrder: 2,
    },
    {
      id: "testi_3",
      authorName: "R. Ben Ammar",
      authorLocation: "Lac 2",
      quoteFr: "Je peux annuler et me replacer sur liste d'attente en quelques clics.",
      quoteEn: "I can cancel and join the waitlist in a few clicks.",
      rating: 4,
      sortOrder: 3,
    },
  ];
  for (const t of testimonials) {
    await prisma.testimonial.upsert({
      where: { id: t.id },
      create: t,
      update: { ...t },
    });
  }

  const faqs = [
    {
      id: "faq_1",
      questionFr: "Comment prendre rendez-vous ?",
      questionEn: "How do I book an appointment?",
      answerFr:
        "Choisissez une spécialité, un médecin et un créneau disponible. " +
        "Vous pouvez réserver en tant qu'invité sans créer de compte.",
      answerEn:
        "Choose a specialty, a doctor and an available slot. " +
        "You can book as a guest without creating an account.",
      sortOrder: 1,
    },
    {
      id: "faq_2",
      questionFr: "Puis-je annuler ou reporter mon rendez-vous ?",
      questionEn: "Can I cancel or reschedule my appointment?",
      answerFr:
        "Oui, jusqu'au délai configurable par la clinique (par défaut 24 h avant). " +
        "Vous pouvez aussi rejoindre la liste d'attente pour un autre créneau.",
      answerEn:
        "Yes, until the clinic-configurable deadline (default 24 h before). " +
        "You can also join the waitlist for another slot.",
      sortOrder: 2,
    },
    {
      id: "faq_3",
      questionFr: "Tous les rendez-vous sont-ils confirmés immédiatement ?",
      questionEn: "Are all appointments confirmed immediately?",
      answerFr:
        "Certains services sont confirmés automatiquement ; d'autres nécessitent " +
        "l'approbation du personnel. Vous recevez une notification dans les deux cas.",
      answerEn:
        "Some services are confirmed automatically; others require staff approval. " +
        "You are notified either way.",
      sortOrder: 3,
    },
    {
      id: "faq_4",
      questionFr: "Quelles langues sont supportées ?",
      questionEn: "Which languages are supported?",
      answerFr: "Le français et l'anglais, avec un sélecteur de langue global.",
      answerEn: "French and English, with a global language switcher.",
      sortOrder: 4,
    },
    {
      id: "faq_5",
      questionFr: "Mes données sont-elles protégées ?",
      questionEn: "Is my data protected?",
      answerFr:
        "Oui. Seuls les informations nécessaires sont collectées, et seul le " +
        "personnel autorisé y a accès.",
      answerEn:
        "Yes. Only necessary information is collected, and only authorized " +
        "staff can access it.",
      sortOrder: 5,
    },
  ];
  for (const f of faqs) {
    await prisma.faqItem.upsert({
      where: { id: f.id },
      create: f,
      update: { ...f },
    });
  }

  // ---------------------------------------------------------------- summary
  const counts = {
    users: await prisma.user.count(),
    doctors: await prisma.doctor.count(),
    services: await prisma.service.count(),
    appointments: await prisma.appointment.count(),
  };
  console.log("Seed complete (idempotent). Synthetic data only.");
  console.log("Counts:", JSON.stringify(counts));
  console.log(`Demo accounts (password: ${DEMO_PASSWORD}):`);
  console.log("  admin      admin@carevia-demo.local      (Admin)");
  console.log("  reception  reception@carevia-demo.local  (Réception)");
  console.log("  doctor     amina.bensalah@carevia-demo.local (Médecin)");
  console.log("  patient    patient@carevia-demo.local    (Patient)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });