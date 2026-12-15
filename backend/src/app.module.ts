import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { AppointmentsModule } from './appointments/appointments.module.js';
import { BookingRequestsModule } from './requests/booking-requests.module.js';
import { AuditModule } from './audit/audit.module.js';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { CatalogModule } from './catalog/catalog.module.js';
import { ClinicModule } from './clinic/clinic.module.js';
import { PeopleModule } from './people/people.module.js';
import { AuthzGuard } from './common/guards/authz.guard.js';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { HealthModule } from './health/health.module.js';
import { MailModule } from './mail/mail.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { WaitlistModule } from './waitlist/waitlist.module.js';
import { SchedulesModule } from './schedules/schedules.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        // Global baseline; sensitive routes tighten this with @Throttle.
        ttl: 60_000,
        limit: 120,
      },
    ]),
    PrismaModule,
    MailModule,
    NotificationsModule,
    AuditModule,
    AppointmentsModule,
    AuthModule,
    CatalogModule,
    SchedulesModule,
    PeopleModule,
    ClinicModule,
    BookingRequestsModule,
    WaitlistModule,
    HealthModule,
  ],
  controllers: [],
  providers: [
    // Guard order matters: rate limit -> authenticate -> authorize.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AuthzGuard },
  ],
})
export class AppModule {}