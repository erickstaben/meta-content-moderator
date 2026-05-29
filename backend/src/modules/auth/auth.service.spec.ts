import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { ConsultantsService } from '../consultants/consultants.service';
import { InstagramService } from '../instagram/instagram.service';
import { TenantsService } from '../tenants/tenants.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;

  const instagramServiceMock = {
    exchangeCodeForToken: jest.fn(),
    getUserInfo: jest.fn(),
  };

  const consultantsServiceMock = {
    upsertFromInstagram: jest.fn(),
  };

  const jwtServiceMock = {
    signAsync: jest.fn(),
  };

  const tenantsServiceMock = {
    resolveTenantForAuth: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: InstagramService, useValue: instagramServiceMock },
        { provide: ConsultantsService, useValue: consultantsServiceMock },
        { provide: JwtService, useValue: jwtServiceMock },
        { provide: TenantsService, useValue: tenantsServiceMock },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  it('should complete instagram callback and issue jwt with tenant', async () => {
    tenantsServiceMock.resolveTenantForAuth.mockResolvedValue({
      id: 'tenant-1',
      slug: 'default',
    });
    instagramServiceMock.exchangeCodeForToken.mockResolvedValue({
      access_token: 'ig-token',
      user_id: 'ig-user-id',
    });
    instagramServiceMock.getUserInfo.mockResolvedValue({
      id: 'ig-user-id',
      username: 'consultor1',
    });
    consultantsServiceMock.upsertFromInstagram.mockResolvedValue({
      id: 'consultant-id',
      instagram_user_id: 'ig-user-id',
      instagram_username: 'consultor1',
    });
    jwtServiceMock.signAsync.mockResolvedValue('jwt-token');

    const result = await service.handleInstagramCallback('oauth-code', 'default');

    expect(result).toEqual({
      accessToken: 'jwt-token',
      consultantId: 'consultant-id',
      username: 'consultor1',
      tenantSlug: 'default',
    });
    expect(consultantsServiceMock.upsertFromInstagram).toHaveBeenCalledWith(
      expect.objectContaining({ instagramUserId: 'ig-user-id' }),
      'tenant-1',
    );
    expect(jwtServiceMock.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-1' }),
    );
  });
});
