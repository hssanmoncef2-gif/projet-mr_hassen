import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/auth.decorators.js';
import { AvailabilityService } from './availability.service.js';

@ApiTags('appointments')
@Controller('availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary:
      'Bookable slots for a doctor+service+date (closed days return status/closedReason)',
  })
  async daySlots(
    @Query('doctorId') doctorId: string,
    @Query('serviceId') serviceId: string,
    @Query('date') date: string, // YYYY-MM-DD
  ) {
    return this.availability.getDaySlots(doctorId, serviceId, date);
  }
}