import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { ConsultantsService } from '../consultants/consultants.service';
import { InstagramService } from '../instagram/instagram.service';
import { MediaPreparationService } from './media-preparation.service';

describe('MediaPreparationService', () => {
  let service: MediaPreparationService;

  const prismaMock = {
    queueJob: { findUnique: jest.fn() },
    mediaAsset: { findUnique: jest.fn(), update: jest.fn() },
    socialConnection: { findFirst: jest.fn() },
    queueJobUpdate: jest.fn(),
  };

  const storageMock = {
    putObject: jest.fn(),
    getBucket: jest.fn().mockReturnValue('meta-media'),
  };

  const instagramMock = {
    getMediaDetails: jest.fn(),
  };

  const consultantsMock = {
    ensureInstagramTokenFresh: jest.fn(),
  };

  const analysisQueueMock = {
    add: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MediaPreparationService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: StorageService, useValue: storageMock },
        { provide: InstagramService, useValue: instagramMock },
        { provide: ConsultantsService, useValue: consultantsMock },
        {
          provide: getQueueToken(QUEUE_NAMES.ANALYSIS_DISPATCH),
          useValue: analysisQueueMock,
        },
      ],
    }).compile();

    service = module.get(MediaPreparationService);
    jest.clearAllMocks();
  });

  it('skips download when storage key already exists', async () => {
    prismaMock.queueJob.findUnique.mockResolvedValue({
      id: 'job-1',
      tenantId: 'tenant-1',
      licensedProfileId: 'profile-1',
      ingestionEventId: 'event-1',
      ingestionEvent: {
        normalizedPayload: {
          platform: 'instagram',
          externalMediaId: 'media-1',
          externalUserId: 'ig-1',
          mediaType: 'IMAGE',
          publishedAt: '2026-05-29T12:00:00+0000',
        },
        rawPayload: {},
      },
    });

    prismaMock.mediaAsset.findUnique.mockResolvedValue({
      id: 'asset-1',
      storageKey: 'tenant-1/profile-1/media-1.jpg',
      sourceUrl: 'https://cdn.example/img.jpg',
      title: 'Post',
    });

    const result = await service.prepare('job-1');

    expect(storageMock.putObject).not.toHaveBeenCalled();
    expect(analysisQueueMock.add).toHaveBeenCalled();
    expect(result.storageKey).toBe('tenant-1/profile-1/media-1.jpg');
  });
});
