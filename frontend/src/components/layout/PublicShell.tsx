import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { cn } from '@/lib/utils';

type PublicShellProps = {
  children: ReactNode;
  className?: string;
};

/** Layout centrado para páginas públicas (login, connect). */
export function PublicShell({ children, className }: PublicShellProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className={cn('w-full max-w-md space-y-8', className)}>
        <div className="flex flex-col items-center space-y-3 text-center">
          <BrandLogo className="h-12" />
        </div>
        {children}
      </div>
    </main>
  );
}
