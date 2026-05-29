import { Tenant } from '@prisma/client';

export const TENANT_SLUG_HEADER = 'x-tenant-slug';
export const TENANT_API_KEY_HEADER = 'x-api-key';

export interface RequestTenantContext {
  tenant: Tenant;
  source: 'jwt' | 'api-key' | 'tenant-slug';
}
