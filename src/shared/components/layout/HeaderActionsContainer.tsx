import React from 'react';
import { cn } from '@/lib/utils';

export interface HeaderActionsContainerProps {
  children: React.ReactNode;
  className?: string;
}

export const HeaderActionsContainer: React.FC<HeaderActionsContainerProps> = ({
  children,
  className,
}) => {
  return (
    <div className={cn("flex flex-wrap items-center gap-3 min-w-0 max-w-full", className)}>
      {children}
    </div>
  );
};

export default HeaderActionsContainer;
