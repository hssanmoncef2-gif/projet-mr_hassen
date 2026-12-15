import { Module } from '@nestjs/common';
import { BookingRequestsController } from './booking-requests.controller.js';

@Module({
  controllers: [BookingRequestsController],
})
export class BookingRequestsModule {}