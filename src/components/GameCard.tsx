import { Link } from 'react-router-dom';
import { PixelBorder } from './PixelBorder';
import { cn } from '@/lib/utils';

interface GameCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  href: string;
  variant?: 'primary' | 'secondary' | 'accent';
}

export function GameCard({ title, description, icon, href, variant = 'primary' }: GameCardProps) {
  const hoverColors = {
    primary: 'hover:text-primary',
    secondary: 'hover:text-secondary',
    accent: 'hover:text-accent',
  };

  return (
    <Link to={href} className="block group">
      <PixelBorder variant={variant} className="h-full">
        <div className="flex flex-col items-center text-center space-y-4">
          <div className={cn('text-6xl transition-transform group-hover:scale-110', hoverColors[variant])}>
            {icon}
          </div>
          <h3 className="text-2xl font-mono font-bold text-foreground">{title}</h3>
          <p className="text-muted-foreground font-mono text-sm">{description}</p>
          <div className={cn('font-mono text-sm uppercase tracking-widest', hoverColors[variant])}>
            [ PLAY NOW ]
          </div>
        </div>
      </PixelBorder>
    </Link>
  );
}
