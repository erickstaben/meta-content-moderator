import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';

const MAX_SKEW_MS = 5 * 60 * 1000;

@Injectable()
export class ProcessingWebhookGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      rawBody?: Buffer;
      body: unknown;
    }>();

    const token = this.configService.get<string>('MODERATOR_CALLBACK_TOKEN');
    const secret = this.configService.get<string>('WEBHOOK_SIGNING_SECRET');

    if (!token || !secret) {
      throw new UnauthorizedException('Webhook auth not configured');
    }

    const auth = this.header(request.headers, 'authorization');
    if (auth !== `Bearer ${token}`) {
      throw new UnauthorizedException('Invalid callback token');
    }

    const timestamp = this.header(request.headers, 'x-webhook-timestamp');
    const signature = this.header(request.headers, 'x-signature');

    if (!timestamp || !signature) {
      throw new UnauthorizedException('Missing webhook signature headers');
    }

    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > MAX_SKEW_MS) {
      throw new UnauthorizedException('Webhook timestamp skew too large');
    }

    const rawBody = request.rawBody
      ? request.rawBody.toString('utf8')
      : JSON.stringify(request.body);

    const expected = createHmac('sha256', secret)
      .update(`${timestamp}.${rawBody}`)
      .digest('hex');

    const provided = signature.startsWith('sha256=') ? signature.slice(7) : signature;

    try {
      const valid = timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
      if (!valid) {
        throw new UnauthorizedException('Invalid webhook signature');
      }
    } catch {
      throw new UnauthorizedException('Invalid webhook signature');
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
