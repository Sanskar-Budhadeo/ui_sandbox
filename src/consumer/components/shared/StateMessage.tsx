import React from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  variant?: 'error' | 'empty';
  title: string;
  description?: string;
  onRetry?: () => void;
  action?: React.ReactNode;
}

/** Shared empty / error / retry look for consumer reports, scan results and lists (UX-19). */
export const StateMessage: React.FC<Props> = ({ variant = 'empty', title, description, onRetry, action }) => {
  const Icon = variant === 'error' ? AlertTriangle : Inbox;
  return (
    <div role={variant === 'error' ? 'alert' : 'status'} className="flex flex-col items-center text-center px-6 py-12 gap-3">
      <div className={`h-12 w-12 rounded-full flex items-center justify-center ${variant === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'}`}>
        <Icon className="h-6 w-6" />
      </div>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {description && <p className="text-sm text-muted-foreground max-w-xs">{description}</p>}
      <div className="flex gap-2 mt-1">
        {onRetry && (
          <Button onClick={onRetry} className="h-11"><RefreshCw className="h-4 w-4 mr-2" />Try again</Button>
        )}
        {action}
      </div>
    </div>
  );
};

export default StateMessage;
