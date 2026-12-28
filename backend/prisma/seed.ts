/**
 * Carevia — initial clinic data and operating-week schedule.
 *
 * Repeat runs preserve existing accounts and appointments.
 * Fixture data is used for local and presentation environments.
 *
 * Run: pnpm seed   (or: pnpm exec prisma db seed)
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "argon2";
import { clinicWeek } from "./clinic-week.js";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const now = new Date();
const staff = [
  {id: "user_moncefhssan", email: "moncefhssan@carevia.local", firstName: "Moncefhssan", lastName: "", roleId: "role_admin", doctorId: null, key: "MONCEFHSSAN"},
  {id: "user_medaziz", email: "medaziz@carevia.local", firstName: "Medaziz", lastName: "", roleId: "role_reception", doctorId: null, key: "MEDAZIZ"},
  {id: "user_medalitrad", email: "medalitrad@carevia.com", firstName: "Med Ali", lastName: "Trad", roleId: "role_doctor", doctorId: "doc_medalitrad", key: "MEDALITRAD"},
  {id: "user_maramrabet", email: "maramrabet@carevia.local", firstName: "Maram", lastName: "Thabet", roleId: "role_doctor", doctorId: "doc_maramrabet", key: "MARAMRABET"},
  {id: "user_nourhouda", email: "nourhouda@carevia.local", firstName: "Nour Houda", lastName: "", roleId: "role_doctor", doctorId: "doc_nourhouda", key: "NOURHOUDA"},
  {id: "user_maryemjmal", email: "maryemjmal@carevia.local", firstName: "Maryem", lastName: "Jmal", roleId: "role_doctor", doctorId: "doc_maryemjmal", key: "MARYEMJMAL"},
];
const corePatients = [
  {id: "user_patient1", email: "ines@carevia.local", firstName: "Inès", lastName: "Mansouri", key: "PATIENT1"},
  {id: "user_patient2", email: "sami@carevia.local", firstName: "Sami", lastName: "Gharbi", key: "PATIENT2"},
  {id: "user_patient3", email: "yasmine@carevia.local", firstName: "Yasmine", lastName: "Khelifi", key: "PATIENT3"},
  {id: "user_patient4", email: "nabil@carevia.local", firstName: "Nabil", lastName: "Bouzid", key: "PATIENT4"},
];
const extraNames = ["Amina Trabelsi", "Ahmed Ben Salem", "Sarra Kallel", "Youssef Mejri", "Hana Gharbi", "Walid Jaziri", "Meriem Saidi", "Fares Haddad", "Rania Ayari", "Omar Tlili", "Amel Chaabane", "Karim Dridi", "Nour Ben Amor", "Malek Hamdi", "Sonia Mzabi", "Hichem Belhassen", "Asma Ferchichi", "Bilel Khemiri", "Dorra Ben Romdhane", "Anis Jelassi", "Lina Karray", "Seif Ben Youssef", "Leila Mabrouk", "Tarek Sassi", "Nadia Ktari", "Mehdi Bouazizi", "Wafa Zribi", "Rayen Ben Ali", "Imen Saad", "Sofiene Mansour", "Ines Cherif", "Moez Lahmar", "Sabrine Kammoun", "Hamza Feki", "Mariem Ben Salem", "Ayoub Riahi", "Chaima Guesmi", "Zied Baccouche", "Houda Sfar", "Adem Jelidi", "Nesrine Mami", "Fadhel Jlassi", "Rim Ben Amor", "Wassim Kefi", "Mouna Jaziri", "Samiha Triki"];
const patients = [...corePatients, ...extraNames.map((fullName, index) => {
  const [firstName, ...last] = fullName.split(" ");
  const n = String(index + 5).padStart(2, "0");
  return { id: `user_patient${index + 5}`, email: `${firstName.toLowerCase()}${index + 5}@carevia.local`, firstName, lastName: last.join(" "), key: `PATIENT${index + 5}` };
})];

async function main() {
  const existing = await prisma.user.count();
  if (existing) {
    const ids = [...staff, ...patients].map(u => u.id);
    if (existing === ids.length && await prisma.user.count({ where: { id: { in: ids } } }) === existing) {
    console.log("Carevia already initialized. Existing accounts and appointments preserved.");
      return;
    }
    throw new Error("Use an empty database for the clinic.");
  }
  const passwords = new Map<string, string>();
  for (const account of [...staff, ...patients]) {
    const password = process.env["CAREVIA_" + account.key] ?? `13579${account.firstName.replaceAll(" ", "")}`;
    if (!password || password.length < 10 || password.length > 128) throw new Error("Missing or invalid password for " + account.key);
    passwords.set(account.key, await hash(password));
  }
  const fixtures = process.argv.includes("--fixtures");
  if (fixtures && new URL(process.env.DATABASE_URL!).pathname !== "/carevia_test") throw new Error("Use carevia_test for fixtures.");
  await prisma.$transaction(async (prisma) => {
  // ------------------------------------------------------------------ clinic
  await prisma.clinicSettings.upsert({
    where: { id: "clinic" },
    create: {
      id: "clinic",
      clinicName: "Carevia Clinic",
      logoUrl: "/logos/carevia.png",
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
      email: "contact@carevia.local",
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
  const doctorId = "doc_medalitrad";
  const doctorProfiles = [
    ["doc_medalitrad", "Med Ali", "Trad", "medalitrad@carevia.com", "spec_general"],
    ["doc_maramrabet", "Maram", "Thabet", "maramrabet@carevia.local", "spec_dentistry"],
    ["doc_nourhouda", "Nour Houda", "", "nourhouda@carevia.local", "spec_pediatrics"],
    ["doc_maryemjmal", "Maryem", "Jmal", "maryemjmal@carevia.local", "spec_cardiology"],
  ] as const;
  for (const [id, firstName, lastName, email, specialtyId] of doctorProfiles) {
    await prisma.doctor.create({data: {
      id, firstName, lastName, email,
      specialties: { connect: { id: specialtyId } },
    }});
    for (const [dayOfWeek, open, startMinute, endMinute] of openingHours) {
      if (!open || startMinute === null || endMinute === null) continue;
      await prisma.weeklySchedule.create({data: {
        doctorId: id, dayOfWeek, startMinute, endMinute,
        breakStartMinute: dayOfWeek === 6 ? null : 750,
        breakEndMinute: dayOfWeek === 6 ? null : 810,
      }});
    }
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

  for (const {roleId, doctorId, key, ...account} of staff) {
    await prisma.user.create({data: {
      ...account, type: "STAFF", passwordHash: passwords.get(key)!,
      staffProfile: {create: {roleId, doctorId}},
    }});
    if (doctorId) await prisma.doctor.update({where: {id: doctorId}, data: {userId: account.id}});
  }
  for (const {key, ...account} of patients) {
    await prisma.user.create({data: {...account, type: "PATIENT", passwordHash: passwords.get(key)!}});
  }

  if (fixtures) {
    // The parallel-booking test needs a second independent calendar without a login.
    await prisma.doctor.create({data: {
      id: "doc_parallel", firstName: "Test", lastName: "Parallel",
      specialties: {connect: [{id: "spec_general"}]},
      weeklySchedules: {create: [{dayOfWeek: 1, startMinute: 480, endMinute: 1020}]},
    }});
    return;
  }
  const visits = clinicWeek(now);
  for (const visit of visits) {
    const appointment = await prisma.appointment.create({data: visit});
    if (visit.checkedInAt) {
      await prisma.auditLog.create({data: {
        actorId: "user_medaziz", action: "appointment.checked_in",
        entityType: "Appointment", entityId: appointment.id, appointmentId: appointment.id,
        createdAt: visit.checkedInAt, details: {checkedInAt: visit.checkedInAt.toISOString()},
      }});
    }
  }
  const nextMonday = visits[0].startsAt;
  await prisma.bookingRequest.create({data: {
    patientId: "user_patient2", serviceId: "svc_cardio", doctorId,
    preferredDates: [nextMonday], preferredTimes: ["14:00"],
    message: "Un créneau en début d’après-midi serait idéal.", status: "OPEN",
  }});
  await prisma.bookingRequest.create({data: {
    patientId: "user_patient3", serviceId: "svc_general_consult", doctorId,
    preferredDates: [new Date(nextMonday.getTime() + 86400000)], preferredTimes: ["10:30"],
    message: "Je suis disponible mardi matin.", status: "OPEN",
  }});
  await prisma.bookingRequest.create({data: {
    patientId: "user_patient4", serviceId: "svc_follow_up", doctorId,
    preferredDates: [new Date(nextMonday.getTime() + 2 * 86400000)], preferredTimes: ["15:00"],
    message: "Merci de me proposer le prochain créneau disponible.", status: "OPEN",
  }});
  await prisma.waitlistEntry.create({data: {
    patientId: "user_patient1", serviceId: "svc_dental_checkup", doctorId,
    preferredDates: [nextMonday], preferredTimes: ["09:00"], status: "WAITING",
  }});
  await prisma.waitlistEntry.create({data: {
    patientId: "user_patient2", serviceId: "svc_general_consult", doctorId,
    preferredDates: [new Date(nextMonday.getTime() + 86400000)], preferredTimes: ["08:30", "09:00"], status: "WAITING",
  }});
  await prisma.waitlistEntry.create({data: {
    patientId: "user_patient4", serviceId: "svc_follow_up", doctorId,
    preferredDates: [new Date(nextMonday.getTime() + 3 * 86400000)], preferredTimes: ["16:00"], status: "WAITING",
  }});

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

  }, {timeout: 30000});
  console.log("Clinic initialized with three staff, four patients and one week of appointments.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
