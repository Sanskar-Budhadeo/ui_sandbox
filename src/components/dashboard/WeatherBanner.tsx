import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Cloud, CloudRain, Wind, X, Shield, Droplets, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useWeatherData } from '@/hooks/useWeatherData';

interface WeatherBannerProps {
  className?: string;
}

const getIcon = (iconType: string) => {
  switch (iconType) {
    case 'sun':
      return <Sun className="h-4 w-4" />;
    case 'cloud':
      return <Cloud className="h-4 w-4" />;
    case 'wind':
      return <Wind className="h-4 w-4" />;
    case 'shield':
      return <Shield className="h-4 w-4" />;
    case 'droplets':
      return <Droplets className="h-4 w-4" />;
    default:
      return <Sun className="h-4 w-4" />;
  }
};

export const WeatherBanner: React.FC<WeatherBannerProps> = ({ className }) => {
  const [dismissed, setDismissed] = useState(false);
  const { data, isLoading, hasLocationPermission, requestLocation } = useWeatherData();

  if (dismissed) return null;

  // Loading state
  if (isLoading) {
    return (
      <div className={cn("mb-4", className)}>
        <div className="relative flex items-center gap-3 px-4 py-3 rounded-xl border bg-muted/50 border-border">
          <Skeleton className="w-8 h-8 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const advice = data.skincareAdvice;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        exit={{ opacity: 0, height: 0 }}
        className={cn("mb-4", className)}
      >
        <div className={cn(
          "relative flex items-center gap-3 px-4 py-3 rounded-xl border",
          advice.bgColor
        )}>
          <div className={cn(
            "flex-shrink-0 w-8 h-8 rounded-lg bg-background flex items-center justify-center",
            advice.levelColor
          )}>
            {getIcon(advice.icon)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-foreground">
                {advice.message}
              </p>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <p className="text-xs text-muted-foreground flex-1">
                {advice.tip}
              </p>
              {data.source === 'api' && (
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground/70 bg-muted/50 px-1.5 py-0.5 rounded-full">
                  <MapPin className="h-2.5 w-2.5" />
                  Live
                </span>
              )}
              {data.source === 'cached' && (
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground/70 bg-muted/50 px-1.5 py-0.5 rounded-full">
                  <MapPin className="h-2.5 w-2.5" />
                  Cached
                </span>
              )}
            </div>
            {hasLocationPermission === false && data.source === 'seasonal' && (
              <button
                onClick={requestLocation}
                className="text-xs text-primary hover:underline mt-1 flex items-center gap-1"
              >
                <MapPin className="h-3 w-3" />
                Enable location for accuracy
              </button>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 flex-shrink-0 text-muted-foreground hover:text-foreground"
            onClick={() => setDismissed(true)}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default WeatherBanner;
