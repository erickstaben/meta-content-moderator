import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import axios from 'axios';
import { InstagramService } from './instagram.service';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('InstagramService', () => {
  let service: InstagramService;

  const configServiceMock = {
    getOrThrow: jest.fn((key: string) => {
      const values: Record<string, string> = {
        INSTAGRAM_CLIENT_ID: 'client-id',
        INSTAGRAM_CLIENT_SECRET: 'client-secret',
        INSTAGRAM_REDIRECT_URI: 'http://localhost:3000/auth/instagram/callback',
      };
      return values[key];
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstagramService,
        {
          provide: ConfigService,
          useValue: configServiceMock,
        },
      ],
    }).compile();

    service = module.get(InstagramService);
  });

  it('should exchange code for access token', async () => {
    mockedAxios.post.mockResolvedValueOnce({
      data: { access_token: 'token', user_id: '123' },
    } as never);

    const result = await service.exchangeCodeForToken('code-value');

    expect(result).toEqual({ access_token: 'token', user_id: '123' });
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
  });

  it('should coerce numeric user_id from token response to string', async () => {
    mockedAxios.post.mockResolvedValueOnce({
      data: { access_token: 'token', user_id: 26991717183815400 },
    } as never);

    const result = await service.exchangeCodeForToken('code-value');

    expect(result.user_id).toBe('26991717183815400');
  });

  it('should fetch user media', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: { data: [{ id: 'm1', media_type: 'VIDEO', timestamp: '2025-01-01' }] },
    } as never);

    const result = await service.getUserMedia('user-id', 'token');

    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('m1');
  });
});
