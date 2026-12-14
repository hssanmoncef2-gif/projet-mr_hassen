import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service.js';
import {
  CurrentUser,
  Public,
  RequirePermissions,
  type AuthUser,
} from '../common/decorators/auth.decorators.js';
import { mapPrismaError } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  faqSchema,
  landingContentUpdateSchema,
  testimonialSchema,
  type FaqDto,
  type LandingContentUpdateDto,
  type TestimonialDto,
} from './schemas.js';

const CLINIC_ID = 'clinic';

@ApiTags('clinic')
@Controller('landing')
export class LandingController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Public landing content (intro, testimonials, FAQ)' })
  async content() {
    const [settings, testimonials, faqs] = await this.prisma.$transaction([
      this.prisma.clinicSettings.findUnique({
        where: { id: CLINIC_ID },
        select: {
          clinicName: true,
          taglineFr: true,
          taglineEn: true,
          introFr: true,
          introEn: true,
          address: true,
          city: true,
          phone: true,
          email: true,
          website: true,
          logoUrl: true,
        },
      }),
      this.prisma.testimonial.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.faqItem.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
    ]);
    return { settings, testimonials, faqs };
  }

  @Patch('content')
  @RequirePermissions('LANDING_MANAGE')
  @ApiOperation({ summary: 'Update landing intro/taglines' })
  async updateContent(
    @Body({ schema: landingContentUpdateSchema }) body: LandingContentUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const settings = await this.prisma.clinicSettings.update({
        where: { id: CLINIC_ID },
        data: body,
      });
      await this.audit.log({
        actorId: user.id,
        action: 'landing.content_updated',
        entityType: 'ClinicSettings',
        entityId: CLINIC_ID,
        details: { fields: Object.keys(body) },
      });
      return settings;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  // ------------------------------------------------------------- testimonials

  @Get('testimonials')
  @RequirePermissions('LANDING_MANAGE')
  @ApiOperation({ summary: 'All testimonials (staff)' })
  listTestimonials() {
    return this.prisma.testimonial.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  @Post('testimonials')
  @RequirePermissions('LANDING_MANAGE')
  @ApiOperation({ summary: 'Create testimonial' })
  async createTestimonial(
    @Body({ schema: testimonialSchema }) body: TestimonialDto,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const testimonial = await this.prisma.testimonial.create({ data: body });
      await this.audit.log({
        actorId: user.id,
        action: 'landing.testimonial_created',
        entityType: 'Testimonial',
        entityId: testimonial.id,
      });
      return testimonial;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Patch('testimonials/:id')
  @RequirePermissions('LANDING_MANAGE')
  @ApiOperation({ summary: 'Update testimonial' })
  async updateTestimonial(
    @Param('id') id: string,
    @Body({ schema: testimonialSchema.partial() }) body: Partial<TestimonialDto>,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const testimonial = await this.prisma.testimonial.update({
        where: { id },
        data: body,
      });
      await this.audit.log({
        actorId: user.id,
        action: 'landing.testimonial_updated',
        entityType: 'Testimonial',
        entityId: id,
      });
      return testimonial;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Delete('testimonials/:id')
  @RequirePermissions('LANDING_MANAGE')
  @ApiOperation({ summary: 'Delete testimonial' })
  async deleteTestimonial(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      await this.prisma.testimonial.delete({ where: { id } });
      await this.audit.log({
        actorId: user.id,
        action: 'landing.testimonial_deleted',
        entityType: 'Testimonial',
        entityId: id,
      });
      return { ok: true };
    } catch (e) {
      mapPrismaError(e);
    }
  }

  // ---------------------------------------------------------------------- FAQ

  @Get('faq')
  @RequirePermissions('LANDING_MANAGE')
  @ApiOperation({ summary: 'All FAQ items (staff)' })
  listFaqs() {
    return this.prisma.faqItem.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  @Post('faq')
  @RequirePermissions('LANDING_MANAGE')
  @ApiOperation({ summary: 'Create FAQ item' })
  async createFaq(
    @Body({ schema: faqSchema }) body: FaqDto,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const faq = await this.prisma.faqItem.create({ data: body });
      await this.audit.log({
        actorId: user.id,
        action: 'landing.faq_created',
        entityType: 'FaqItem',
        entityId: faq.id,
      });
      return faq;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Patch('faq/:id')
  @RequirePermissions('LANDING_MANAGE')
  @ApiOperation({ summary: 'Update FAQ item' })
  async updateFaq(
    @Param('id') id: string,
    @Body({ schema: faqSchema.partial() }) body: Partial<FaqDto>,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const faq = await this.prisma.faqItem.update({ where: { id }, data: body });
      await this.audit.log({
        actorId: user.id,
        action: 'landing.faq_updated',
        entityType: 'FaqItem',
        entityId: id,
      });
      return faq;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Delete('faq/:id')
  @RequirePermissions('LANDING_MANAGE')
  @ApiOperation({ summary: 'Delete FAQ item' })
  async deleteFaq(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      await this.prisma.faqItem.delete({ where: { id } });
      await this.audit.log({
        actorId: user.id,
        action: 'landing.faq_deleted',
        entityType: 'FaqItem',
        entityId: id,
      });
      return { ok: true };
    } catch (e) {
      mapPrismaError(e);
    }
  }
}