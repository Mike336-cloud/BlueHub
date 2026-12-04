import { PrismaClient } from '@prisma/client';

/**
 * Standalone Prisma client factory used by scripts/utilities outside Nest DI.
 */
export const createPrismaClient = (): PrismaClient => {
  return new PrismaClient();
};

