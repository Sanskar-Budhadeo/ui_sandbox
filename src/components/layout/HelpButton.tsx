import React from 'react';
import { HelpCircle } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { getHelpUrl } from '@/lib/help-context';

interface HelpButtonProps {
  className?: string;
  variant?: 'ghost' | 'outline';
  size?: 'icon' | 'sm';
}

/**
 * Opens the User Guide for the current portal, deep-linked to the section
 * that matches the current route.
 */
export const HelpButton: React.FC<HelpButtonProps> = ({
  className,
  variant = 'ghost',
  size = 'icon',
}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // Don't render the help button on the guide itself.
  if (pathname.includes('/user-guide')) return null;

  const handleClick = () => {
    navigate(getHelpUrl(pathname));
  };

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant={variant}
            size={size}
            onClick={handleClick}
            aria-label="Open help for this screen"
            className={className}
          >
            <HelpCircle className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Help for this screen</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export default HelpButton;
