import React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ViewOption {
  value: string;
  icon: React.ReactNode;
  label?: string;
}

interface HeaderViewToggleProps {
  value: string;
  onChange: (value: string) => void;
  options: ViewOption[];
  className?: string;
}

export const HeaderViewToggle: React.FC<HeaderViewToggleProps> = ({
  value,
  onChange,
  options,
  className,
}) => {
  return (
    <div className={cn("flex bg-muted rounded-lg p-1", className)}>
      {options.map((option) => (
        <Button
          key={option.value}
          variant={value === option.value ? 'default' : 'ghost'}
          size="sm"
          onClick={() => onChange(option.value)}
          title={option.label}
        >
          {option.icon}
        </Button>
      ))}
    </div>
  );
};
