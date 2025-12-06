import { cn } from '@/lib/utils';
import { ReactNode } from 'react';

interface PixelBorderProps {
  children: ReactNode;
  className?: string;
  variant?: 'primary' | 'secondary' | 'accent';
}

export function PixelBorder({ children, className, variant = 'primary' }: PixelBorderProps) {
  const borderColors = {
    primary: 'border-primary shadow-[4px_4px_0px_0px_hsl(var(--primary))]',
    secondary: 'border-secondary shadow-[4px_4px_0px_0px_hsl(var(--secondary))]',
    accent: 'border-accent shadow-[4px_4px_0px_0px_hsl(var(--accent))]',
  };

  return (
    <div
      className={cn(
        'border-4 bg-card p-6 transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px]',
        borderColors[variant],
        className
      )}
    >
      {children}
    </div>
  );
}
