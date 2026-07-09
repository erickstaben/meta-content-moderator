import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AnalyzerApiKeyGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
    }>();
    const expected = this.configService.get<string>('ANALYZER_API_KEY');
    if (!expected) {
      return true;
    }
    const provided = request.headers['x-analyzer-api-key'];
    if (provided !== expected) {
      throw new UnauthorizedException('Invalid analyzer API key');
    }
    return true;
  }
}
