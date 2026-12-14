import { Module } from '@nestjs/common';
import { DoctorsController } from './doctors.controller.js';
import { ServicesController } from './services.controller.js';
import { SpecialtiesController } from './specialties.controller.js';

@Module({
  controllers: [SpecialtiesController, ServicesController, DoctorsController],
})
export class CatalogModule {}