import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';

/** Maps common Prisma known errors to HTTP exceptions. */
export function mapPrismaError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') {
      throw new NotFoundException('Record not found');
    }
    if (error.code === 'P2002') {
      throw new ConflictException('Record already exists');
    }
    if (error.code === 'P2003') {
      throw new BadRequestException('Invalid reference');
    }
  }
  throw error;
}