import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ProfileInvitesService } from '../profile-invites/profile-invites.service';
import { CreateLicensedProfileDto } from './dto/create-licensed-profile.dto';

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

  async listForTenant() {
    const tenantId = this.tenantContextService.getTenantId();
    return this.prisma.licensedProfile.findMany({
      where: { tenantId },
      include: {
        socialConnections: {
          where: { platform: 'instagram' },
          orderBy: { updatedAt: 'desc' },
          take: 1,
        },
        invites: {
          where: { status: 'PENDING' },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
