import { Injectable, NotFoundException } from '@nestjs/common';
import { SocialConnectionStatus } from '@prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { TenantsService } from '../tenants/tenants.service';
import { InstagramService } from '../instagram/instagram.service';
import { ConsultantRecord } from './consultant.types';

@Injectable()
export class ConsultantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantsService: TenantsService,
    private readonly instagramService: InstagramService,
  ) {}

  async findAll(): Promise<ConsultantRecord[]> {
    const tenant = await this.tenantsService.getDefaultTenant();
    const profiles = await this.prisma.licensedProfile.findMany({
      where: { tenantId: tenant.id },
      include: {
        socialConnections: {
          where: { platform: 'instagram' },
          orderBy: { updatedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return profiles
      .map((profile) => this.toConsultantRecord(profile))
      .filter((record): record is ConsultantRecord => record !== null);
  }

  async findOne(id: string): Promise<ConsultantRecord> {
    const record = await this.findOneOrNull(id);
    if (!record) {
      throw new NotFoundException('Consultant not found');
    }
    return record;
  }

  async findByInstagramUserId(instagramUserId: string): Promise<ConsultantRecord | null> {
    const tenant = await this.tenantsService.getDefaultTenant();
    const connection = await this.prisma.socialConnection.findUnique({
      where: {
        tenantId_platform_externalUserId: {
          tenantId: tenant.id,
          platform: 'instagram',
          externalUserId: instagramUserId,
        },
      },
      include: { licensedProfile: true },
    });

    if (!connection) {
      return null;
    }

    return this.toConsultantRecord({
      ...connection.licensedProfile,
      socialConnections: [connection],
    });
  }

  async upsertFromInstagram(params: {
    instagramUserId: string;
    instagramUsername: string;
    accessToken: string;
    expiresAt: Date;
  }): Promise<ConsultantRecord> {
    const tenant = await this.tenantsService.getDefaultTenant();
    const existing = await this.findByInstagramUserId(params.instagramUserId);

    if (existing) {
      await this.prisma.socialConnection.updateMany({
        where: {
          tenantId: tenant.id,
          licensedProfileId: existing.id,
          platform: 'instagram',
          externalUserId: params.instagramUserId,
        },
        data: {
          username: params.instagramUsername,
          accessToken: params.accessToken,
          expiresAt: params.expiresAt,
          status: SocialConnectionStatus.ACTIVE,
        },
      });
      return this.findOne(existing.id);
    }

    const profile = await this.prisma.licensedProfile.create({
      data: {
        tenantId: tenant.id,
        displayName: params.instagramUsername,
        socialConnections: {
          create: {
            tenantId: tenant.id,
            platform: 'instagram',
            externalUserId: params.instagramUserId,
            username: params.instagramUsername,
            accessToken: params.accessToken,
            expiresAt: params.expiresAt,
            status: SocialConnectionStatus.ACTIVE,
          },
        },
      },
      include: {
        socialConnections: {
          where: { platform: 'instagram' },
          take: 1,
        },
      },
    });

    const record = this.toConsultantRecord(profile);
    if (!record) {
      throw new NotFoundException('Failed to create consultant profile');
    }
    return record;
  }

  async getPostsFromInstagram(consultantId: string) {
    const consultant = await this.findOne(consultantId);
    return this.instagramService.getUserMedia(
      consultant.instagram_user_id,
      consultant.access_token,
    );
  }

  private async findOneOrNull(id: string): Promise<ConsultantRecord | null> {
    const tenant = await this.tenantsService.getDefaultTenant();
    const profile = await this.prisma.licensedProfile.findFirst({
      where: { id, tenantId: tenant.id },
      include: {
        socialConnections: {
          where: { platform: 'instagram' },
          orderBy: { updatedAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!profile) {
      return null;
    }

    return this.toConsultantRecord(profile);
  }

  private toConsultantRecord(profile: {
    id: string;
    createdAt: Date;
    updatedAt: Date;
    socialConnections: Array<{
      externalUserId: string;
      username: string;
      accessToken: string;
      refreshToken: string | null;
      expiresAt: Date | null;
    }>;
  }): ConsultantRecord | null {
    const connection = profile.socialConnections[0];
    if (!connection) {
      return null;
    }

    return {
      id: profile.id,
      instagram_user_id: connection.externalUserId,
      instagram_username: connection.username,
      access_token: connection.accessToken,
      refresh_token: connection.refreshToken,
      expires_at: connection.expiresAt,
      created_at: profile.createdAt,
      updated_at: profile.updatedAt,
    };
  }
}
