import React from 'react';
import { Button } from '@/components/ui/button';
import { Phone } from 'lucide-react';
import { useCall } from '@/doctor/contexts/CallContext';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface CallPatientButtonProps {
  phone: string;
  patientName: string;
  patientId?: string;
  variant?: 'icon' | 'button' | 'inline';
  size?: 'sm' | 'default';
  className?: string;
}

export const CallPatientButton: React.FC<CallPatientButtonProps> = ({
  phone,
  patientName,
  patientId,
  variant = 'icon',
  size = 'sm',
  className,
}) => {
  const { callState, makeCall } = useCall();
  const isDisabled = callState.isActive || callState.isConnecting || !phone;

  const handleCall = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!isDisabled) {
      makeCall(phone, patientName, patientId);
    }
  };

  if (!phone) return null;

  if (variant === 'inline') {
    return (
      <button
        onClick={handleCall}
        disabled={isDisabled}
        className={cn(
          "inline-flex items-center gap-1 text-primary hover:text-primary/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors",
          className
        )}
        title={`Call ${patientName}`}
      >
        <Phone className="w-3 h-3" />
      </button>
    );
  }

  if (variant === 'button') {
    return (
      <Button
        variant="outline"
        size={size}
        onClick={handleCall}
        disabled={isDisabled}
        className={cn("gap-1.5", className)}
      >
        <Phone className="w-3.5 h-3.5" />
        Call
      </Button>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={handleCall}
          disabled={isDisabled}
          className={cn(
            "h-7 w-7 rounded-full text-primary hover:bg-primary/10 hover:text-primary",
            className
          )}
        >
          <Phone className="w-3.5 h-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>Call {patientName}</p>
      </TooltipContent>
    </Tooltip>
  );
};
