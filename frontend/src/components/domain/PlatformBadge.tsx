import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type Platform = 'INSTAGRAM' | 'TIKTOK' | 'YOUTUBE' | 'LINKEDIN' | 'GENERIC';

const PLATFORM_LABELS: Record<Platform, string> = {
  INSTAGRAM: 'Instagram',
  TIKTOK: 'TikTok',
  YOUTUBE: 'YouTube',
  LINKEDIN: 'LinkedIn',
  GENERIC: 'Rede',
};

type PlatformBadgeProps = {
  platform: Platform;
  className?: string;
};

export function PlatformBadge({ platform, className }: PlatformBadgeProps) {
  return (
    <Badge variant="secondary" className={cn('font-normal', className)}>
      {PLATFORM_LABELS[platform]}
    </Badge>
  );
}
