import { PrismaClient, TenantCircuitState } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const slug = process.env.DEFAULT_TENANT_SLUG ?? 'default';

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

  console.log(`Seeded tenant: ${tenant.slug} (${tenant.id})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
