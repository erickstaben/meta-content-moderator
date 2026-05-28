import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConsultantsService } from '../consultants/consultants.service';
import { InstagramService } from '../instagram/instagram.service';
import { Video } from './entities/video.entity';
import { VideosService } from './videos.service';

describe('VideosService', () => {
  let service: VideosService;

  const videoRepositoryMock = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
  };

  const consultantsServiceMock = {
    findOne: jest.fn(),
  };

  const instagramServiceMock = {
    getMediaDetails: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VideosService,
        { provide: getRepositoryToken(Video), useValue: videoRepositoryMock },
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
    videoRepositoryMock.find.mockResolvedValue([{ id: 'v1' }]);
    const result = await service.findByConsultant('c1');
    expect(result).toEqual([{ id: 'v1' }]);
    expect(videoRepositoryMock.find).toHaveBeenCalledTimes(1);
  });
});
