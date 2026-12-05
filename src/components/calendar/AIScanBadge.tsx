import React from 'react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  RefreshCw,
  ScanLine
} from 'lucide-react';

export type AIScanStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | null | undefined;

interface AIScanBadgeProps {
  status: AIScanStatus;
  compact?: boolean;
  showLabel?: boolean;
  onStartScan?: () => void;
  onRetryScan?: () => void;
  className?: string;
}

const getStatusConfig = (status: AIScanStatus) => {
  switch (status) {
    case 'completed':
      return {
        icon: CheckCircle2,
        label: 'Scan Done',
        shortLabel: '✓',
        className: 'bg-green-100 text-green-700 border-green-300',
        iconClass: 'text-green-600'
      };
    case 'in_progress':
    case 'pending':
      return {
        icon: Loader2,
        label: 'Scanning...',
        shortLabel: '⏳',
        className: 'bg-blue-100 text-blue-700 border-blue-300 animate-pulse',
        iconClass: 'text-blue-600 animate-spin'
      };
    case 'failed':
      return {
        icon: RefreshCw,
        label: 'Retry Scan',
        shortLabel: '⚠',
        className: 'bg-red-100 text-red-700 border-red-300',
        iconClass: 'text-red-600'
      };
    default:
      return {
        icon: AlertCircle,
        label: 'No Scan',
        shortLabel: '❌',
        className: 'bg-amber-100 text-amber-700 border-amber-300',
        iconClass: 'text-amber-600'
      };
  }
};

export const AIScanBadge: React.FC<AIScanBadgeProps> = ({
  status,
  compact = false,
  showLabel = true,
  onStartScan,
  onRetryScan,
  className
}) => {
  const config = getStatusConfig(status);
  const Icon = config.icon;
  
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (status === 'failed' && onRetryScan) {
      onRetryScan();
    } else if (!status && onStartScan) {
      onStartScan();
    }
  };

  const isClickable = (!status && onStartScan) || (status === 'failed' && onRetryScan);

  if (compact) {
    return (
      <span 
        className={cn(
          'inline-flex items-center justify-center w-4 h-4 rounded-full text-[8px]',
          config.className,
          isClickable && 'cursor-pointer hover:opacity-80',
          className
        )}
        onClick={isClickable ? handleClick : undefined}
        title={config.label}
      >
        <Icon size={10} className={config.iconClass} />
      </span>
    );
  }

  return (
    <Badge 
      variant="outline"
      className={cn(
        'text-[10px] px-1.5 py-0 gap-1 font-medium',
        config.className,
        isClickable && 'cursor-pointer hover:opacity-80',
        className
      )}
      onClick={isClickable ? handleClick : undefined}
    >
      <Icon size={10} className={config.iconClass} />
      {showLabel && <span>{config.label}</span>}
    </Badge>
  );
};

// Larger variant for consultation view
export const AIScanBadgeLarge: React.FC<AIScanBadgeProps> = ({
  status,
  onStartScan,
  onRetryScan,
  className
}) => {
  const config = getStatusConfig(status);
  const Icon = config.icon;
  
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (status === 'failed' && onRetryScan) {
      onRetryScan();
    } else if (!status && onStartScan) {
      onStartScan();
    }
  };

  const isClickable = (!status && onStartScan) || (status === 'failed' && onRetryScan);

  return (
    <div 
      className={cn(
        'flex items-center gap-2 px-3 py-1.5 rounded-lg border',
        config.className,
        isClickable && 'cursor-pointer hover:opacity-80 transition-opacity',
        className
      )}
      onClick={isClickable ? handleClick : undefined}
    >
      <Icon size={16} className={config.iconClass} />
      <span className="text-sm font-medium">{config.label}</span>
    </div>
  );
};
