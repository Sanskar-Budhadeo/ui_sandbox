import React, { useState } from 'react';
import { Phone, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import { isDevEnvironment } from '@/lib/env/supabaseEnvironment';

interface ClickToCallButtonProps {
  phone?: string | null;
  patientName?: string | null;
  onCall?: (phone: string, patientName?: string) => Promise<void>;
  disabled?: boolean;
  size?: 'sm' | 'default' | 'icon';
  variant?: 'outline' | 'default' | 'ghost' | 'secondary';
  className?: string;
}

export const ClickToCallButton: React.FC<ClickToCallButtonProps> = ({
  phone,
  patientName,
  onCall,
  disabled = false,
  size = 'icon',
  variant = 'outline',
  className = '',
}) => {
  const [calling, setCalling] = useState(false);

  if (!phone) return null;

  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled || calling) return;

    if (!isDevEnvironment) {
      toast.info('WhatsApp calling will be available soon');
      return;
    }

    if (onCall) {
      setCalling(true);
      try {
        await onCall(phone, patientName || undefined);
      } catch (err) {
        console.error('Click to call error:', err);
      } finally {
        setCalling(false);
      }
    }
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size={size}
            variant={variant}
            onClick={handleClick}
            disabled={disabled || calling}
            className={`text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 ${className}`}
            aria-label={`Call ${patientName || phone} on WhatsApp${isDevEnvironment ? '' : ' (Coming Soon)'}`}
          >
            {calling ? (
              <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
            ) : (
              <Phone className="h-4 w-4" />
            )}
            {size !== 'icon' && <span className="ml-1.5">WhatsApp Call</span>}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>{isDevEnvironment ? `Call on WhatsApp (${phone})` : 'WhatsApp calling will be available soon'}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};


