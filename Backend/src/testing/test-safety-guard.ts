import type { PrismaClient } from '../generated/prisma';

export const APPROVED_TEST_DATABASES = new Set([
  'ecommerce_test',
  'ecommerce_e2e',
  'ecommerce_benchmark',
]);

export const FORBIDDEN_DATABASES = new Set([
  'ecommerce_db',
  'mysql',
  'sys',
  'information_schema',
  'performance_schema',
]);

export function parseDatabaseNameFromUrl(databaseUrl: string | undefined): string | null {
  if (!databaseUrl) return null;
  try {
    const parsed = new URL(databaseUrl);
    const dbName = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    return dbName || null;
  } catch {
    return null;
  }
}

/**
 * Mandatory safety guard executed before any test seed, reset, cleanup, or
 * destructive/concurrency operation. Verifies both the configured URL and the
 * live MySQL session identity via `SELECT DATABASE()`.
 */
export async function assertIsolatedTestDatabase(
  prisma: PrismaClient,
  expectedDb?: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  const configuredUrl = env.DATABASE_URL;
  const configuredDb = parseDatabaseNameFromUrl(configuredUrl);

  if (!configuredDb) {
    throw new Error('[TEST SAFETY GUARD] Refused: DATABASE_URL is missing or ambiguous.');
  }
  if (FORBIDDEN_DATABASES.has(configuredDb)) {
    throw new Error(
      `[TEST SAFETY GUARD] Refused: DATABASE_URL targets protected database "${configuredDb}".`,
    );
  }
  if (!APPROVED_TEST_DATABASES.has(configuredDb)) {
    throw new Error(
      `[TEST SAFETY GUARD] Refused: "${configuredDb}" is not in approved test databases (${Array.from(APPROVED_TEST_DATABASES).join(', ')}).`,
    );
  }
  if (expectedDb && configuredDb !== expectedDb) {
    throw new Error(
      `[TEST SAFETY GUARD] Refused: expected "${expectedDb}", got configured "${configuredDb}".`,
    );
  }

  const rows = await prisma.$queryRaw<Array<{ db: string | null }>>`SELECT DATABASE() AS db`;
  const liveDb = rows[0]?.db ?? null;

  if (!liveDb) {
    throw new Error('[TEST SAFETY GUARD] Refused: could not verify live connected MySQL database.');
  }
  if (FORBIDDEN_DATABASES.has(liveDb) || !APPROVED_TEST_DATABASES.has(liveDb)) {
    throw new Error(
      `[TEST SAFETY GUARD] Refused: live MySQL connection is "${liveDb}", NOT an approved isolated test database.`,
    );
  }
  if (liveDb !== configuredDb) {
    throw new Error(
      `[TEST SAFETY GUARD] Refused: live MySQL connection "${liveDb}" does not match DATABASE_URL "${configuredDb}".`,
    );
  }

  return liveDb;
}
