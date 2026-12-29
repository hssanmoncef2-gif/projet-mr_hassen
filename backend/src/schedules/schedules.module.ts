import { Module } from '@nestjs/common';
import { SchedulesController } from './schedules.controller.js';
import { DoctorDaysOffController } from './doctor-days-off.controller.js';

@Module({
  controllers: [SchedulesController, DoctorDaysOffController],
})
export class SchedulesModule {}
