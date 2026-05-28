import {
  BadRequestException,
  Controller,
  Get,
  Logger,
  Query,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Get('instagram/callback')
  async instagramCallback(@Query('code') code: string, @Res() res: Response) {
    if (!code) {
      throw new BadRequestException('Authorization code not provided');
    }

    try {
      const result = await this.authService.handleInstagramCallback(code);
      const frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');
      const redirectUrl = `${frontendUrl}/auth/instagram/callback?token=${encodeURIComponent(
        result.accessToken,
      )}`;
      return res.redirect(redirectUrl);
    } catch (error) {
      this.logger.error('Instagram callback failed', error);
      const frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');
      return res.redirect(
        `${frontendUrl}/auth/instagram/callback?error=authentication_failed`,
      );
    }
  }
}
