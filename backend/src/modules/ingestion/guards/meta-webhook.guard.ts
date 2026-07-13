import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';

@Injectable()
export class MetaWebhookGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const required =
      this.configService.get<string>('META_WEBHOOK_SIGNATURE_REQUIRED', 'true') === 'true';
    if (!required) {
      return true;
    }

    const secret = this.configService.get<string>('INSTAGRAM_CLIENT_SECRET');
    if (!secret) {
      throw new UnauthorizedException('Instagram app secret not configured');
    }

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      rawBody?: Buffer;
      body: unknown;
    }>();

    const signatureHeader = this.header(request.headers, 'x-hub-signature-256');
    if (!signatureHeader?.startsWith('sha256=')) {
      throw new UnauthorizedException('Missing Meta webhook signature');
    }

    const rawBody = request.rawBody
      ? request.rawBody.toString('utf8')
      : JSON.stringify(request.body);

    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    const provided = signatureHeader.slice('sha256='.length);

    try {
      const valid = timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
      if (!valid) {
        throw new UnauthorizedException('Invalid Meta webhook signature');
      }
    } catch {
      throw new UnauthorizedException('Invalid Meta webhook signature');
    }

    return true;
  }

  private header(
    headers: Record<string, string | string[] | undefined>,
    name: string,
  ): string | undefined {
    const value = headers[name];
    return Array.isArray(value) ? value[0] : value;
  }
}
