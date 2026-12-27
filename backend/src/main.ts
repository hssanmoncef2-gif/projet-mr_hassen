import { NestFactory } from '@nestjs/core';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { PrismaService } from './prisma/prisma.service.js';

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
