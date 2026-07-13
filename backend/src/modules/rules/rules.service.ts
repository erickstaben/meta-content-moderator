import { Injectable, NotFoundException } from '@nestjs/common';
import { ViolationSeverity } from '@prisma/client';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { UpdateRuleSetDto } from './dto/update-rule-set.dto';

@Injectable()
export class RulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async listRuleSets() {
    const tenantId = this.tenantContext.getTenantId();
    return this.prisma.ruleSet.findMany({
      where: { tenantId },
      include: { rules: true },
      orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
    });
  }

  async createRuleSet(
    name: string,
    rules: Array<{ code: string; description: string; severity?: ViolationSeverity }>,
  ) {
    const tenantId = this.tenantContext.getTenantId();

    if (rules.length > 0) {
      await this.prisma.ruleSet.updateMany({
        where: { tenantId, isActive: true },
        data: { isActive: false },
      });
    }

    return this.prisma.ruleSet.create({
      data: {
        tenantId,
        name,
        isActive: true,
        rules: {
          create: rules.map((r) => ({
            code: r.code,
            description: r.description,
            severity: r.severity ?? ViolationSeverity.MEDIUM,
          })),
        },
      },
      include: { rules: true },
    });
  }

  async updateRuleSet(id: string, dto: UpdateRuleSetDto) {
    const tenantId = this.tenantContext.getTenantId();
    const existing = await this.prisma.ruleSet.findFirst({
      where: { id, tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Rule set not found');
    }

    if (dto.isActive === true) {
      await this.prisma.ruleSet.updateMany({
        where: { tenantId, isActive: true, id: { not: id } },
        data: { isActive: false },
      });
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.rules) {
        await tx.rule.deleteMany({ where: { ruleSetId: id } });
        await tx.rule.createMany({
          data: dto.rules.map((r) => ({
            ruleSetId: id,
            code: r.code,
            description: r.description,
            severity: r.severity ?? ViolationSeverity.MEDIUM,
          })),
        });
      }

      return tx.ruleSet.update({
        where: { id },
        data: {
          name: dto.name,
          isActive: dto.isActive,
        },
        include: { rules: true },
      });
    });
  }

  async getActiveRuleSet(tenantId: string) {
    return this.prisma.ruleSet.findFirst({
      where: { tenantId, isActive: true },
      include: { rules: true },
      orderBy: { version: 'desc' },
    });
  }

  async deleteRuleSet(id: string) {
    const tenantId = this.tenantContext.getTenantId();
    const existing = await this.prisma.ruleSet.findFirst({
      where: { id, tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Rule set not found');
    }

    await this.prisma.ruleSet.delete({ where: { id } });
    return { deleted: true, id };
  }
}
