import { cn } from '@/lib/utils';
import markOnDark from '@/assets/brand/mark-on-dark.svg';
import mark from '@/assets/brand/mark.svg';

type BrandMarkProps = {
  variant?: 'light' | 'dark';
  className?: string;
};

export function BrandMark({ variant = 'light', className }: BrandMarkProps) {
  const src = variant === 'dark' ? markOnDark : mark;
  return <img src={src} alt="" className={cn('h-8 w-8', className)} aria-hidden />;
}
