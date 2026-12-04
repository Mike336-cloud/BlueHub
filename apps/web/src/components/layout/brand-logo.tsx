import * as React from 'react';
import { Waves } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export function BrandLogo({
  href = '/',
  darkText = true,
  className,
}: {
  href?: string;
  darkText?: boolean;
  className?: string;
}): React.ReactElement {
  return (
    <Link href={href} className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-teal-400 shadow-sm">
        <Waves className="h-5 w-5" />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'text-lg font-bold tracking-tight',
            darkText ? 'text-navy-900' : 'text-white',
          )}
        >
          BlueHub
        </span>
        <span
          className={cn(
            'text-[10px] font-medium uppercase tracking-wider',
            darkText ? 'text-ocean-600' : 'text-ocean-200',
          )}
        >
          Blue Economy Intelligence
        </span>
      </span>
    </Link>
  );
}

