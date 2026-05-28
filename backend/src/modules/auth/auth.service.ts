import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConsultantsService } from '../consultants/consultants.service';
import { InstagramService } from '../instagram/instagram.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly instagramService: InstagramService,
    private readonly consultantsService: ConsultantsService,
    private readonly jwtService: JwtService,
  ) {}

  async handleInstagramCallback(code: string) {
    const tokenData = await this.instagramService.exchangeCodeForToken(code);
    const userInfo = await this.instagramService.getUserInfo(tokenData.access_token);
    const consultant = await this.consultantsService.upsertFromInstagram({
      instagramUserId: tokenData.user_id,
      instagramUsername: userInfo.username,
      accessToken: tokenData.access_token,
      expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    });

    const accessToken = await this.jwtService.signAsync({
      sub: consultant.id,
      consultantId: consultant.id,
      instagramUserId: consultant.instagram_user_id,
      username: consultant.instagram_username,
    });

    return {
      accessToken,
      consultantId: consultant.id,
      username: consultant.instagram_username,
    };
  }
}
