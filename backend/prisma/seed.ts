import { PrismaClient, TenantCircuitState, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const slug = process.env.DEFAULT_TENANT_SLUG ?? 'default';
  const passwordHash = await bcrypt.hash('changeme', 10);

  const tenant = await prisma.tenant.upsert({
    where: { slug },
    update: { name: 'Default Tenant' },
    create: {
      slug,
      name: 'Default Tenant',
    },
  });

  await prisma.tenantUsagePolicy.upsert({
    where: { tenantId: tenant.id },
    update: {},
    create: {
      tenantId: tenant.id,
      circuitState: TenantCircuitState.OK,
    },
  });

  await prisma.tenantApiKey.upsert({
    where: { apiKey: 'dev-default-api-key' },
    update: { tenantId: tenant.id, name: 'Local development key' },
    create: {
      tenantId: tenant.id,
      name: 'Local development key',
      apiKey: 'dev-default-api-key',
    },
  });

  await prisma.user.upsert({
    where: { email: 'superadmin@provider.local' },
    update: {
      name: 'Provider Super Admin',
      role: UserRole.SUPER_ADMIN,
      passwordHash,
      tenantId: null,
    },
    create: {
      email: 'superadmin@provider.local',
      name: 'Provider Super Admin',
      role: UserRole.SUPER_ADMIN,
      passwordHash,
      tenantId: null,
    },
  });

  await prisma.ruleSet.upsert({
    where: {
      tenantId_name_version: {
        tenantId: tenant.id,
        name: 'Conduta padrao',
        version: 1,
      },
    },
    update: { isActive: true },
    create: {
      tenantId: tenant.id,
      name: 'Conduta padrao',
      version: 1,
      isActive: true,
      rules: {
        create: [
          {
            code: 'NO_ALCOHOL',
            description: 'Proibido promover consumo de alcool',
            severity: 'HIGH',
          },
          {
            code: 'NO_OFFENSIVE',
            description: 'Sem linguagem ofensiva ou discriminatoria',
            severity: 'CRITICAL',
          },
        ],
      },
    },
  });

  await prisma.tenantNotificationSettings.upsert({
    where: { tenantId: tenant.id },
    update: {},
    create: {
      tenantId: tenant.id,
      enabled: false,
      webhookUrl: null,
      alertEmail: null,
    },
  });

  await prisma.user.upsert({
    where: { email: 'admin@default.local' },
    update: {
      name: 'Default Tenant Admin',
      role: UserRole.TENANT_ADMIN,
      passwordHash,
      tenantId: tenant.id,
    },
    create: {
      email: 'admin@default.local',
      name: 'Default Tenant Admin',
      role: UserRole.TENANT_ADMIN,
      passwordHash,
      tenantId: tenant.id,
    },
  });

  console.log(`Seeded tenant: ${tenant.slug} (${tenant.id})`);
  console.log('Dev API key: dev-default-api-key');
  console.log('Platform logins (password: changeme):');
  console.log('  superadmin@provider.local  [SUPER_ADMIN, cross-tenant]');
  console.log('  admin@default.local        [TENANT_ADMIN, default tenant]');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
