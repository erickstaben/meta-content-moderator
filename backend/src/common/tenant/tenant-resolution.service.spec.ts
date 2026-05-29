import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { TenantResolutionService } from './tenant-resolution.service';

describe('TenantResolutionService', () => {
  const prismaMock = {
    tenant: {
      findUnique: jest.fn(),
    },
    tenantApiKey: {
      findUnique: jest.fn(),
    },
  };

  let service: TenantResolutionService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TenantResolutionService(prismaMock as any);
  });

  it('resolves tenant from jwt payload', async () => {
    prismaMock.tenant.findUnique.mockResolvedValue({
      id: 'tenant-1',
      slug: 'default',
      name: 'Default',
    });

    const result = await service.resolve({
      jwtPayload: {
        sub: 'user-1',
        userId: 'user-1',
        email: 'admin@default.local',
        role: 'TENANT_ADMIN',
        tenantId: 'tenant-1',
      },
    });

    expect(result.source).toBe('jwt');
    expect(result.tenant.id).toBe('tenant-1');
  });

  it('rejects when slug and jwt tenants differ', async () => {
    prismaMock.tenant.findUnique
      .mockResolvedValueOnce({ id: 'tenant-1', slug: 'default', name: 'Default' })
      .mockResolvedValueOnce({ id: 'tenant-2', slug: 'other', name: 'Other' });

    await expect(
      service.resolve({
        jwtPayload: {
          sub: 'user-1',
          userId: 'user-1',
          email: 'admin@default.local',
          role: 'TENANT_ADMIN',
          tenantId: 'tenant-1',
        },
        tenantSlugHeader: 'other',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects when no tenant signal is provided', async () => {
    await expect(service.resolve({})).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
