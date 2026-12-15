import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  CurrentUser,
  Public,
  RequirePermissions,
  RequireUserType,
  type AuthUser,
} from '../common/decorators/auth.decorators.js';
import { WaitlistService } from './waitlist.service.js';
import {
  claimSchema,
  guestWaitlistSchema,
  patientWaitlistSchema,
  type ClaimDto,
  type GuestWaitlistDto,
  type PatientWaitlistDto,
} from './schemas.js';

const STRICT = { default: { limit: 10, ttl: 60_000 } } as const;

function toMidnight(dateKeyStr: string): Date {
  return new Date(`${dateKeyStr}T00:00:00.000Z`);
}

@ApiTags('waitlist')
@Controller('waitlist')
export class WaitlistController {
  constructor(private readonly waitlist: WaitlistService) {}

  @Public()
  @Throttle(STRICT)
  @Post()
  @ApiOperation({ summary: 'Guest joins the cancellation waitlist' })
  async joinGuest(@Body({ schema: guestWaitlistSchema }) body: GuestWaitlistDto) {
    return this.waitlist.join({
      guestFullName: body.guestFullName,
      guestEmail: body.guestEmail,
      guestPhone: body.guestPhone,
      serviceId: body.serviceId,
      doctorId: body.doctorId,
      preferredDates: body.preferredDates?.map(toMidnight),
      preferredTimes: body.preferredTimes,
    });
  }

  @RequireUserType('PATIENT')
  @Post('mine')
  @ApiOperation({ summary: 'Patient joins the waitlist' })
  async joinMine(
    @CurrentUser() user: AuthUser,
    @Body({ schema: patientWaitlistSchema }) body: PatientWaitlistDto,
  ) {
    return this.waitlist.join({
      patientId: user.id,
      serviceId: body.serviceId,
      doctorId: body.doctorId,
      preferredDates: body.preferredDates?.map(toMidnight),
      preferredTimes: body.preferredTimes,
    });
  }

  @RequireUserType('PATIENT')
  @Get('mine')
  @ApiOperation({ summary: 'Current patient waitlist entries' })
  async listMine(@CurrentUser() user: AuthUser) {
    return this.waitlist.listMine(user.id);
  }

  @RequireUserType('PATIENT')
  @Delete('mine/:id')
  @ApiOperation({ summary: 'Withdraw own WAITING entry' })
  async withdrawMine(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.waitlist.withdrawOwn(id, user.id);
  }

  @Public()
  @Throttle(STRICT)
  @HttpCode(200)
  @Post('claim')
  @ApiOperation({ summary: 'Claim a notified waitlist slot (token from email)' })
  async claim(@Body({ schema: claimSchema }) body: ClaimDto) {
    return this.waitlist.claim(body.claimToken);
  }

  @RequirePermissions('WAITLIST_MANAGE')
  @Get()
  @ApiOperation({ summary: 'Staff waitlist queue (expires stale claims)' })
  async listQueue(@Query('status') status?: string) {
    return this.waitlist.listForStaff(status);
  }

  @RequirePermissions('WAITLIST_MANAGE')
  @Delete(':id')
  @ApiOperation({ summary: 'Remove a waitlist entry (staff)' })
  async remove(@Param('id') id: string) {
    return this.waitlist.staffRemove(id);
  }
}