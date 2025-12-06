import { cn } from '@/lib/utils';
import { ButtonHTMLAttributes, forwardRef } from 'react';

interface RetroButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export const RetroButton = forwardRef<HTMLButtonElement, RetroButtonProps>(
  ({ className, variant = 'primary', size = 'md', children, ...props }, ref) => {
    const variants = {
      primary: 'bg-primary text-primary-foreground border-primary hover:bg-primary/90 shadow-[4px_4px_0px_0px_hsl(var(--foreground))]',
      secondary: 'bg-secondary text-secondary-foreground border-secondary hover:bg-secondary/90 shadow-[4px_4px_0px_0px_hsl(var(--foreground))]',
      accent: 'bg-accent text-accent-foreground border-accent hover:bg-accent/90 shadow-[4px_4px_0px_0px_hsl(var(--foreground))]',
      ghost: 'bg-transparent text-foreground border-foreground hover:bg-foreground/10',
    };

    const sizes = {
      sm: 'px-4 py-2 text-sm',
      md: 'px-6 py-3 text-base',
      lg: 'px-8 py-4 text-lg',
    };

    return (
      <button
        ref={ref}
        className={cn(
          'font-mono font-bold border-4 uppercase tracking-wider transition-all active:translate-x-[4px] active:translate-y-[4px] active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

RetroButton.displayName = 'RetroButton';
