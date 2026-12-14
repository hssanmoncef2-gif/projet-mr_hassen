import { Module } from '@nestjs/common';
import { ClinicController } from './clinic.controller.js';
import { LandingController } from './landing.controller.js';

@Module({
  controllers: [ClinicController, LandingController],
})
export class ClinicModule {}
