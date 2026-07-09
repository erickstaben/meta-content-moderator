import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConsultantsService } from '../consultants/consultants.service';
import { InstagramService } from '../instagram/instagram.service';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { VideosService } from './videos.service';

describe('VideosService', () => {
  let service: VideosService;

  const prismaMock = {
    mediaAsset: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };

  const tenantContextServiceMock = {
    getTenantId: jest.fn().mockReturnValue('tenant-1'),
  };

  const consultantsServiceMock = {
    findOne: jest.fn(),
    getInstagramConnection: jest.fn(),
    ensureInstagramTokenFresh: jest.fn(),
  };

  const instagramServiceMock = {
    getMediaDetails: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VideosService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: TenantContextService, useValue: tenantContextServiceMock },
        { provide: ConsultantsService, useValue: consultantsServiceMock },
        { provide: InstagramService, useValue: instagramServiceMock },
      ],
    }).compile();

    service = module.get(VideosService);
  });

  it('should reject when media is not video', async () => {
    consultantsServiceMock.findOne.mockResolvedValue({
      id: 'c1',
      access_token: 'token',
      instagram_user_id: 'ig-1',
    });
    consultantsServiceMock.getInstagramConnection.mockResolvedValue({
      id: 'conn-1',
      accessToken: 'token',
    });
    consultantsServiceMock.ensureInstagramTokenFresh.mockResolvedValue({
      accessToken: 'token',
    });
    instagramServiceMock.getMediaDetails.mockResolvedValue({
      id: 'm1',
      media_type: 'IMAGE',
    });

    await expect(
      service.downloadVideo({ consultantId: 'c1', videoId: 'm1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('should list downloaded videos by consultant', async () => {
    prismaMock.mediaAsset.findMany.mockResolvedValue([
      {
        id: 'v1',
        licensedProfileId: 'c1',
        externalMediaId: 'm1',
        title: 'Video',
        sourceUrl: 'https://example.com/video.mp4',
        localFilePath: '/tmp/video.mp4',
        downloadedAt: new Date('2026-01-01T00:00:00.000Z'),
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);

    const result = await service.findByConsultant('c1');

    expect(result).toEqual([
      {
        id: 'v1',
        consultant_id: 'c1',
        instagram_media_id: 'm1',
        title: 'Video',
        url: 'https://example.com/video.mp4',
        local_file_path: '/tmp/video.mp4',
        downloaded_at: new Date('2026-01-01T00:00:00.000Z'),
        created_at: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
    expect(prismaMock.mediaAsset.findMany).toHaveBeenCalledTimes(1);
  });
});
