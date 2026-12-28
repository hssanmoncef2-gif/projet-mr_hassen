import { Module } from '@nestjs/common';
import { BookingRequestsController } from './booking-requests.controller.js';
import { AppointmentsModule } from '../appointments/appointments.module.js';

@Module({
  imports: [AppointmentsModule],
  controllers: [BookingRequestsController],
})
export class BookingRequestsModule {}
