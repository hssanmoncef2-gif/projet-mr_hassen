import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PatientsController } from './patients.controller.js';
import { RolesController, StaffController } from './staff-roles.controller.js';

@Module({
  imports: [AuthModule], // TokensService for session revocation on password reset
  controllers: [PatientsController, StaffController, RolesController],
})
export class PeopleModule {}