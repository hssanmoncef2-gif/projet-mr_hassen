import { DatabaseHealthIndicator } from './database.health.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('DatabaseHealthIndicator', () => {
  it('reports up when the database answers', async () => {
    const prisma = { $queryRaw: vi.fn().mockResolvedValue([{ ok: 1 }]) };
    const indicator = new DatabaseHealthIndicator(
      prisma as unknown as PrismaService,
    );

    await expect(indicator.isHealthy()).resolves.toEqual({
      database: { status: 'up' },
    });
    expect(prisma.$queryRaw).toHaveBeenCalled();
  });

  it('reports down when the database query fails', async () => {
    const prisma = {
      $queryRaw: vi.fn().mockRejectedValue(new Error('connection lost')),
    };
    const indicator = new DatabaseHealthIndicator(
      prisma as unknown as PrismaService,
    );

    await expect(indicator.isHealthy()).resolves.toEqual({
      database: { status: 'down' },
    });
  });
});