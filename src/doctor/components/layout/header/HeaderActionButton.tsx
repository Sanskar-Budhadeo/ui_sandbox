import React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface HeaderActionButtonProps {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: 'default' | 'outline' | 'ghost' | 'secondary';
  size?: 'default' | 'sm' | 'icon';
  disabled?: boolean;
  className?: string;
}

export const HeaderActionButton: React.FC<HeaderActionButtonProps> = ({
  label,
  icon,
  onClick,
  variant = 'default',
  size = 'default',
  disabled = false,
  className,
}) => {
  return (
    <Button
      variant={variant}
      size={size}
      onClick={onClick}
      disabled={disabled}
      className={cn(className)}
    >
      {icon && <span className="mr-2">{icon}</span>}
      {label}
    </Button>
  );
};
