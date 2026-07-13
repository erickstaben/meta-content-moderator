import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import { ConsultantsService } from '../consultants/consultants.service';
import { InstagramService } from '../instagram/instagram.service';
import { IngestionService } from '../ingestion/ingestion.service';
import { ProfileInvitesService } from '../profile-invites/profile-invites.service';
import { TenantsService } from '../tenants/tenants.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;

  const instagramServiceMock = {
    exchangeCodeForToken: jest.fn(),
    exchangeLongLivedToken: jest.fn(),
    getUserInfo: jest.fn(),
  };

  const consultantsServiceMock = {
    connectInstagramToProfile: jest.fn(),
  };

  const jwtServiceMock = {
    signAsync: jest.fn(),
  };

  const tenantsServiceMock = {
    findByIdOrThrow: jest.fn(),
  };

  const usersServiceMock = {
    validateCredentials: jest.fn(),
    findByIdOrThrow: jest.fn(),
    isPlatformAdmin: jest.fn(),
  };

  const profileInvitesServiceMock = {
    findPendingByToken: jest.fn(),
    markCompleted: jest.fn(),
  };

  const ingestionServiceMock = {
    bootstrapConnection: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: InstagramService, useValue: instagramServiceMock },
        { provide: ConsultantsService, useValue: consultantsServiceMock },
        { provide: JwtService, useValue: jwtServiceMock },
        { provide: TenantsService, useValue: tenantsServiceMock },
        { provide: UsersService, useValue: usersServiceMock },
        { provide: ProfileInvitesService, useValue: profileInvitesServiceMock },
        { provide: IngestionService, useValue: ingestionServiceMock },
      ],
    }).compile();

    service = module.get(AuthService);
    jest.clearAllMocks();
  });

  it('should login tenant admin and issue jwt', async () => {
    usersServiceMock.validateCredentials.mockResolvedValue({
      id: 'user-1',
      email: 'admin@default.local',
      name: 'Admin',
      role: UserRole.TENANT_ADMIN,
      tenantId: 'tenant-1',
      licensedProfileId: null,
    });
    usersServiceMock.isPlatformAdmin.mockReturnValue(true);
    tenantsServiceMock.findByIdOrThrow.mockResolvedValue({
      id: 'tenant-1',
      slug: 'default',
    });
    jwtServiceMock.signAsync.mockResolvedValue('jwt-token');

    const result = await service.login({
      email: 'admin@default.local',
      password: 'changeme',
    });

    expect(result.accessToken).toBe('jwt-token');
    expect(result.user.role).toBe(UserRole.TENANT_ADMIN);
    expect(jwtServiceMock.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        role: UserRole.TENANT_ADMIN,
        tenantId: 'tenant-1',
      }),
    );
  });

  it('should complete instagram invite callback without platform jwt', async () => {
    profileInvitesServiceMock.findPendingByToken.mockResolvedValue({
      id: 'invite-1',
      tenantId: 'tenant-1',
      licensedProfileId: 'profile-1',
      tenant: { slug: 'default', name: 'Default' },
      licensedProfile: { displayName: 'Consultor A' },
    });
    instagramServiceMock.exchangeCodeForToken.mockResolvedValue({
      access_token: 'ig-short',
      user_id: 'ig-1',
    });
    instagramServiceMock.exchangeLongLivedToken.mockResolvedValue({
      access_token: 'ig-long',
      expires_in: 5_184_000,
    });
    instagramServiceMock.getUserInfo.mockResolvedValue({ username: 'consultor' });
    consultantsServiceMock.connectInstagramToProfile.mockResolvedValue({});

    const result = await service.handleInstagramInviteCallback('code', 'invite-token');

    expect(consultantsServiceMock.connectInstagramToProfile).toHaveBeenCalled();
    expect(profileInvitesServiceMock.markCompleted).toHaveBeenCalledWith('invite-1');
    expect(ingestionServiceMock.bootstrapConnection).toHaveBeenCalledWith('tenant-1', 'profile-1');
    expect(result.instagramUsername).toBe('consultor');
  });
});
