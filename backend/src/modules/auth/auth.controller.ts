import { Controller, Get, Query, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Get('instagram/callback')
  async instagramCallback(
    @Query('code') code: string,
    @Query('tenant') tenantSlug: string | undefined,
    @Res() res: Response,
  ) {
    const result = await this.authService.handleInstagramCallback(code, tenantSlug);
    const frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');
    const redirectUrl = new URL('/auth/callback', frontendUrl);
    redirectUrl.searchParams.set('token', result.accessToken);
    redirectUrl.searchParams.set('consultantId', result.consultantId);
    redirectUrl.searchParams.set('username', result.username);
    redirectUrl.searchParams.set('tenantSlug', result.tenantSlug);
    return res.redirect(redirectUrl.toString());
  }
}
