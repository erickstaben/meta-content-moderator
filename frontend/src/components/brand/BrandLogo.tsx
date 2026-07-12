import { cn } from '@/lib/utils';
import logo from '@/assets/brand/logo.svg';

type BrandLogoProps = {
  className?: string;
};

export function BrandLogo({ className }: BrandLogoProps) {
  return <img src={logo} alt="Monitoria" className={cn('h-10 w-auto', className)} />;
}
