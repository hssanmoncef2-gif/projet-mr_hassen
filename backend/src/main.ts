import { NestFactory } from '@nestjs/core';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { PrismaService } from './prisma/prisma.service.js';
import { hash } from 'argon2';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  if (process.env.CLEAR_PATIENTS_ON_START === '1') {
    const prisma = app.get(PrismaService);
    await prisma.$transaction(async (tx) => {
      await tx.notification.deleteMany({ where: { userId: { not: null } } });
      await tx.auditLog.deleteMany({ where: { actor: { type: 'PATIENT' } } });
      await tx.waitlistEntry.deleteMany({ where: { patient: { type: 'PATIENT' } } });
      await tx.bookingRequest.deleteMany({ where: { patient: { type: 'PATIENT' } } });
      await tx.appointment.deleteMany({ where: { patient: { type: 'PATIENT' } } });
      await tx.user.deleteMany({ where: { type: 'PATIENT' } });
    });
    console.log('Cleared all patient accounts and patient activity.');
  }
  if (process.env.RENAME_MEDALITRAD_ON_START === '1') {
    const prisma = app.get(PrismaService);
    await prisma.doctor.updateMany({
      where: { OR: [{ id: 'doc_medalitrad' }, { email: 'medalitrad@carevia.com' }] },
      data: { firstName: 'Med Ali', lastName: 'Trad' },
    });
    await prisma.user.updateMany({
      where: { email: 'medalitrad@carevia.com' },
      data: { firstName: 'Med Ali', lastName: 'Trad' },
    });
    const specialties = [
      ['doc_medalitrad', 'spec_general'],
      ['doc_maramthabet', 'spec_dentistry'],
      ['doc_nourhouda', 'spec_pediatrics'],
      ['doc_maryemjmal', 'spec_cardiology'],
    ] as const;
    for (const [doctorId, specialtyId] of specialties) {
      await prisma.doctor.update({
        where: { id: doctorId },
        data: { specialties: { connect: { id: specialtyId } } },
      }).catch(() => undefined);
    }
    console.log('Renamed the doctor to Med Ali Trad.');
  }
  if (process.env.RESET_STAFF_PASSWORDS_ON_START === '1') {
    const prisma = app.get(PrismaService);
    const passwords = [
      ['mrhassen', '13579MrHassen'],
      ['moncefhssan', '13579Moncef'],
      ['medalitrad', '13579MedAliTrad'],
      ['medaziz', '13579Medaziz'],
      ['mariemjmal', '13579MariemJmal'],
      ['maramthabet', '13579MaramThabet'],
      ['nourhouda', '13579NourHouda'],
    ] as const;
    for (const [username, password] of passwords) {
      if (username === 'mrhassen') {
        const admin = await prisma.user.upsert({
          where: { email: 'mrhassen@carevia.com' },
          create: {
            type: 'STAFF', email: 'mrhassen@carevia.com',
            firstName: 'Mr', lastName: 'Hassen', passwordHash: await hash(password),
            staffProfile: { create: { roleId: 'role_admin' } },
          },
          update: { passwordHash: await hash(password), isActive: true },
        });
        await prisma.staffProfile.upsert({
          where: { userId: admin.id },
          create: { userId: admin.id, roleId: 'role_admin' },
          update: { roleId: 'role_admin' },
        });
        continue;
      }
      await prisma.user.updateMany({
        where: { OR: [
          { email: `${username}@carevia.com` },
          { email: `${username}@carevia.local` },
          { email: `${username}@carevia-demo.local` },
          { id: username === 'mariemjmal' ? 'user_maryemjmal' : username === 'maramthabet' ? 'user_maramrabet' : `user_${username}` },
        ] },
        data: { passwordHash: await hash(password), email: `${username}@carevia.com`, isActive: true },
      });
    }
    await prisma.staffProfile.updateMany({
      where: { userId: 'user_moncefhssan' }, data: { roleId: 'role_reception' },
    });
    console.log('Reset staff passwords and normalized staff emails.');
  }

  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.setGlobalPrefix('api', { exclude: ['health', 'docs'] });
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') ?? [
      'http://localhost:3000',
    ],
    credentials: true,
  });

  const config = new DocumentBuilder()
    .setTitle('Carevia API')
    .setDescription('Healthcare appointment-booking platform API')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = process.env.PORT ?? 4000;
  await app.listen(port);
  console.log(`Carevia API running on http://localhost:${port} (docs: /docs)`);
}
await bootstrap();
