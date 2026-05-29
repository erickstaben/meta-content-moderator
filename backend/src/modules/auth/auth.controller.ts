import { Body, Controller, Get, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('session')
  @UseGuards(JwtAuthGuard)
  getSession(@Req() req: { user: JwtPayload }) {
    return this.authService.getSession(req.user);
  }

  @Get('instagram/callback')
  async instagramCallback(
    @Query('code') code: string,
    @Query('state') inviteToken: string | undefined,
    @Query('error') oauthError: string | undefined,
    @Res() res: Response,
  ) {
    const frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');

    if (oauthError) {
      const errorUrl = new URL('/connect/error', frontendUrl);
      errorUrl.searchParams.set('reason', oauthError);
      return res.redirect(errorUrl.toString());
    }

    if (!inviteToken) {
      const errorUrl = new URL('/connect/error', frontendUrl);
      errorUrl.searchParams.set('reason', 'missing_invite');
      return res.redirect(errorUrl.toString());
    }

    try {
      const result = await this.authService.handleInstagramInviteCallback(
        code,
        inviteToken,
      );
      const successUrl = new URL('/connect/success', frontendUrl);
      successUrl.searchParams.set('tenant', result.tenantSlug);
      successUrl.searchParams.set('username', result.instagramUsername);
      return res.redirect(successUrl.toString());
    } catch {
      const errorUrl = new URL('/connect/error', frontendUrl);
      errorUrl.searchParams.set('reason', 'callback_failed');
      return res.redirect(errorUrl.toString());
    }
  }
}
