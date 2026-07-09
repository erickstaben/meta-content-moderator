import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

@Injectable()
export class InstagramRateLimitService {
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();
  private readonly maxPerMinute = 30;

  assertAllowed(tenantId: string): void {
    const now = Date.now();
    const bucket = this.buckets.get(tenantId) ?? { count: 0, resetAt: now + 60_000 };

    if (now > bucket.resetAt) {
      bucket.count = 0;
      bucket.resetAt = now + 60_000;
    }

    bucket.count += 1;
    this.buckets.set(tenantId, bucket);

    if (bucket.count > this.maxPerMinute) {
      throw new HttpException(
        'Instagram Graph API rate limit for tenant',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
