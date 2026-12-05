import React from 'react';
import { MapPin } from 'lucide-react';

import { useMobileDetection } from '@/hooks/useMobileDetection';
import { BodyDiagram } from './BodyDiagram';

interface EnhancedBodyRegionSelectorProps {
  selectedRegion: string | null;
  onRegionSelect: (region: string) => void;
}

/**
 * Diagram-only body site picker. The doctor taps the site directly on the
 * front/back body diagram — no duplicate text lists or dropdowns.
 */
export const EnhancedBodyRegionSelector = ({
  selectedRegion,
  onRegionSelect,
}: EnhancedBodyRegionSelectorProps) => {
  const { isMobile } = useMobileDetection();

  return (
    <section
      aria-labelledby="body-region-heading"
      className="w-full min-h-[70vh] flex flex-col items-center justify-start px-4 py-5"
    >
      <div className="w-full max-w-md flex flex-col items-center gap-1 text-center">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
          <h2 id="body-region-heading" className="text-base font-semibold">
            Select the scan area
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Tap a highlighted area on the body, or use Tab and the arrow keys, then Enter.
        </p>
      </div>

      <div className="w-full max-w-md mt-4">
        <BodyDiagram
          selectedRegion={selectedRegion}
          onRegionSelect={onRegionSelect}
          compact={isMobile}
        />
      </div>
    </section>
  );
};
