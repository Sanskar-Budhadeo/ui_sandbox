/**
 * RegionContext — single source of truth for the landing page's resolved
 * region content. Wrap the landing route in <RegionProvider> and consume
 * via useRegionContent().
 */
import React, { createContext, useContext, useMemo } from 'react';
import { useRegion, type UseRegionResult } from '@/hooks/useRegion';
import {
  getRegionContent,
  type RegionContent,
  type RegionKey,
} from '@/content/landing/regions';

interface RegionContextValue extends UseRegionResult {
  content: RegionContent;
}

const RegionContext = createContext<RegionContextValue | null>(null);

export const RegionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const region = useRegion();
  const content = useMemo(() => getRegionContent(region.region), [region.region]);
  const value = useMemo(() => ({ ...region, content }), [region, content]);
  return <RegionContext.Provider value={value}>{children}</RegionContext.Provider>;
};

export function useRegionContext(): RegionContextValue {
  const ctx = useContext(RegionContext);
  if (ctx) return ctx;
  // Safe fallback so consumers outside provider don't crash
  const region: RegionKey = 'GLOBAL';
  return {
    region,
    country: null,
    source: 'fallback',
    setRegion: () => {},
    content: getRegionContent('GLOBAL'),
  };
}

export function useRegionContent(): RegionContent {
  return useRegionContext().content;
}
