import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ProfileInvitesService } from '../profile-invites/profile-invites.service';
import { CreateLicensedProfileDto } from './dto/create-licensed-profile.dto';
import { ListLicensedProfilesDto } from './dto/list-licensed-profiles.dto';

const profileListInclude = {
  socialConnections: {
    where: { platform: 'instagram' },
    orderBy: { updatedAt: 'desc' as const },
    take: 1,
    select: {
      id: true,
      username: true,
      status: true,
      expiresAt: true,
      lastSyncedAt: true,
      externalUserId: true,
    },
  },
  invites: {
    where: { status: 'PENDING' as const },
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    select: { id: true, token: true, expiresAt: true, inviteeEmail: true },
  },
};

@Injectable()
export class LicensedProfilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContextService: TenantContextService,
    private readonly profileInvitesService: ProfileInvitesService,
    private readonly configService: ConfigService,
  ) {}

  async createWithInvite(dto: CreateLicensedProfileDto, createdByUserId: string) {
    const tenantId = this.tenantContextService.getTenantId();

    const profile = await this.prisma.licensedProfile.create({
      data: {
        tenantId,
        displayName: dto.displayName,
        inviteeEmail: dto.inviteeEmail,
      },
    });

    const invite = await this.profileInvitesService.createInvite({
      tenantId,
      licensedProfileId: profile.id,
      createdByUserId,
      inviteeEmail: dto.inviteeEmail,
    });

    const frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');
    const inviteUrl = this.profileInvitesService.buildInviteUrl(
      invite.token,
      frontendUrl,
    );

    return {
      profile,
      invite: {
        id: invite.id,
        token: invite.token,
        expiresAt: invite.expiresAt,
        inviteUrl,
      },
    };
  }

  async listForTenant(query: ListLicensedProfilesDto) {
    const tenantId = this.tenantContextService.getTenantId();
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const where: Prisma.LicensedProfileWhereInput = { tenantId };

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { displayName: { contains: term, mode: 'insensitive' } },
        { inviteeEmail: { contains: term, mode: 'insensitive' } },
        {
          socialConnections: {
            some: {
              platform: 'instagram',
              username: { contains: term, mode: 'insensitive' },
            },
          },
        },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.licensedProfile.findMany({
        where,
        include: profileListInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.licensedProfile.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getById(id: string) {
    const tenantId = this.tenantContextService.getTenantId();
    const profile = await this.prisma.licensedProfile.findFirst({
      where: { id, tenantId },
      include: {
        socialConnections: {
          where: { platform: 'instagram' },
          orderBy: { updatedAt: 'desc' },
        },
        invites: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        mediaAssets: {
          orderBy: { createdAt: 'desc' },
          take: 100,
          include: {
            analysisResults: {
              orderBy: { analyzedAt: 'desc' },
              include: { alerts: true },
            },
            queueJobs: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { id: true, status: true },
            },
          },
        },
        _count: {
          select: {
            mediaAssets: true,
            violationAlerts: true,
            ingestionEvents: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Licensed profile not found');
    }

    return profile;
  }

  async setDisabled(id: string, disabled: boolean) {
    const tenantId = this.tenantContextService.getTenantId();
    const existing = await this.prisma.licensedProfile.findFirst({
      where: { id, tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Licensed profile not found');
    }

    return this.prisma.licensedProfile.update({
      where: { id },
      data: { disabledAt: disabled ? new Date() : null },
      include: profileListInclude,
    });
  }

  async remove(id: string) {
    const tenantId = this.tenantContextService.getTenantId();
    const existing = await this.prisma.licensedProfile.findFirst({
      where: { id, tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Licensed profile not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.licensedProfile.delete({ where: { id } });
    });

    return { deleted: true, id };
  }

  async resendInvite(id: string, createdByUserId: string) {
    const tenantId = this.tenantContextService.getTenantId();
    const profile = await this.prisma.licensedProfile.findFirst({
      where: { id, tenantId },
    });
    if (!profile) {
      throw new NotFoundException('Licensed profile not found');
    }

    await this.prisma.profileInvite.updateMany({
      where: {
        licensedProfileId: id,
        tenantId,
        status: 'PENDING',
      },
      data: { status: 'EXPIRED' },
    });

    const invite = await this.profileInvitesService.createInvite({
      tenantId,
      licensedProfileId: id,
      createdByUserId,
      inviteeEmail: profile.inviteeEmail ?? undefined,
    });

    const frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');
    const inviteUrl = this.profileInvitesService.buildInviteUrl(
      invite.token,
      frontendUrl,
    );

    return {
      invite: {
        id: invite.id,
        token: invite.token,
        expiresAt: invite.expiresAt,
        inviteUrl,
      },
    };
  }
}
