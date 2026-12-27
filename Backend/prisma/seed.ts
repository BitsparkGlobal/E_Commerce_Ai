import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import * as argon2 from 'argon2';
import { PrismaClient, UserStatus } from '../src/generated/prisma';

const connectionUrl = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
if (!connectionUrl) {
  throw new Error('DATABASE_URL or DATABASE_MIGRATION_URL must be set to run seed.');
}

const parsed = new URL(connectionUrl);
const adapter = new PrismaMariaDb({
  host: parsed.hostname,
  port: Number(parsed.port || 3306),
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password),
  database: parsed.pathname.replace(/^\//, ''),
  connectionLimit: 5,
  allowPublicKeyRetrieval: true,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const organization = await prisma.organization.upsert({
    where: { slug: 'fieldwork-supply' },
    update: {},
    create: {
      name: 'FORME',
      slug: 'fieldwork-supply',
      legalName: 'FORME Enterprise Ltd.',
      defaultCurrency: 'USD',
      timezone: 'UTC',
      creditLimit: '1000000.00',
      metadata: { seeded: true },
    },
  });

  const brand = await prisma.brand.upsert({
    where: { organizationId_slug: { organizationId: organization.id, slug: 'forme' } },
    update: {},
    create: {
      organizationId: organization.id,
      name: 'FORME',
      slug: 'forme',
      description: 'Primary clothing brand',
    },
  });

  await prisma.store.upsert({
    where: { organizationId_code: { organizationId: organization.id, code: 'WEB-MAIN' } },
    update: {},
    create: {
      organizationId: organization.id,
      brandId: brand.id,
      name: 'Main Online Store',
      code: 'WEB-MAIN',
      type: 'ONLINE',
      currency: 'USD',
      taxRate: '0.0000',
      timezone: 'UTC',
    },
  });

  // Exactly two initial system roles: USER and ADMIN
  const userRole = await prisma.role.upsert({
    where: { organizationId_slug: { organizationId: organization.id, slug: 'USER' } },
    update: { name: 'USER', isSystem: true },
    create: {
      organizationId: organization.id,
      name: 'USER',
      slug: 'USER',
      description: 'Default customer account role',
      isSystem: true,
    },
  });

  const adminRole = await prisma.role.upsert({
    where: { organizationId_slug: { organizationId: organization.id, slug: 'ADMIN' } },
    update: { name: 'ADMIN', isSystem: true },
    create: {
      organizationId: organization.id,
      name: 'ADMIN',
      slug: 'ADMIN',
      description: 'System administrator role',
      isSystem: true,
    },
  });

  const adminPermissions = [
    { module: 'platform', action: 'manage', resource: 'all', code: 'platform:manage:all', description: 'Full platform administrative access' },
    { module: 'admin', action: 'read', resource: 'dashboard', code: 'admin:read:dashboard', description: 'Access admin dashboard' },
    { module: 'users', action: 'manage', resource: 'all', code: 'users:manage:all', description: 'Manage user accounts' },
  ];

  const userPermissions = [
    { module: 'account', action: 'manage', resource: 'self', code: 'account:manage:self', description: 'Manage own account and sessions' },
  ];

  for (const p of [...adminPermissions, ...userPermissions]) {
    const perm = await prisma.permission.upsert({
      where: { code: p.code },
      update: {},
      create: p,
    });

    if (adminPermissions.some((ap) => ap.code === p.code)) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: adminRole.id, permissionId: perm.id } },
        update: {},
        create: { roleId: adminRole.id, permissionId: perm.id },
      });
    } else {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: userRole.id, permissionId: perm.id } },
        update: {},
        create: { roleId: userRole.id, permissionId: perm.id },
      });
    }
  }

  // Secure ADMIN seeding purely from environment variables (never overwrite existing password)
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME?.trim() || 'Platform Admin';
  const [firstName, ...restName] = adminName.split(/\s+/);
  const lastName = restName.join(' ') || 'Admin';

  if (adminEmail && adminPassword) {
    const existingAdmin = await prisma.user.findUnique({
      where: { organizationId_email: { organizationId: organization.id, email: adminEmail } },
    });

    if (!existingAdmin) {
      const passwordHash = await argon2.hash(adminPassword, {
        type: argon2.argon2id,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 4,
      });

      const adminUser = await prisma.user.create({
        data: {
          organizationId: organization.id,
          email: adminEmail,
          passwordHash,
          firstName,
          lastName,
          status: UserStatus.ACTIVE,
          emailVerifiedAt: new Date(),
          passwordChangedAt: new Date(),
          mfaRequired: process.env.NODE_ENV === 'production',
          mustChangePassword: process.env.NODE_ENV === 'production',
        },
      });

      await prisma.userRole.create({
        data: { userId: adminUser.id, roleId: adminRole.id },
      });

      console.log(`Seeded ADMIN account: ${adminEmail}`);
    } else {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: existingAdmin.id, roleId: adminRole.id } },
        update: {},
        create: { userId: existingAdmin.id, roleId: adminRole.id },
      });
      console.log(`ADMIN account already exists (password preserved): ${adminEmail}`);
    }
  } else {
    console.warn('ADMIN_EMAIL or ADMIN_PASSWORD not set; skipped initial ADMIN user creation.');
  }

  console.log('Seed completed cleanly (roles: USER, ADMIN).');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
