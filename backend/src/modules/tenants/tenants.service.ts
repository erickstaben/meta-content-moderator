import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Tenant } from '@prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async getDefaultTenant(): Promise<Tenant> {
    const slug = this.configService.get<string>('DEFAULT_TENANT_SLUG') ?? 'default';
    return this.findBySlugOrThrow(slug);
  }

  async resolveTenantForAuth(tenantSlug?: string): Promise<Tenant> {
    if (tenantSlug) {
      return this.findBySlugOrThrow(tenantSlug);
    }
    return this.getDefaultTenant();
  }

  async findBySlugOrThrow(slug: string): Promise<Tenant> {
    const tenant = await this.prisma.tenant.findUnique({ where: { slug } });
    if (!tenant) {
      throw new NotFoundException(`Tenant "${slug}" not found. Run: npx prisma db seed`);
    }
    return tenant;
  }

  async findByIdOrThrow(tenantId: string): Promise<Tenant> {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) {
      throw new NotFoundException(`Tenant "${tenantId}" not found`);
    }
    return tenant;
  }
}
