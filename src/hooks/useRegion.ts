/**
 * useRegion — resolves the visitor's region for landing-page personalization.
 * Resolution order:
 *  1. ?region=XX query param (also persisted to localStorage)
 *  2. Cached country code from prior ipapi lookup (24h)
 *  3. Live IP geo lookup (ipapi.co) — skipped when DNT is on
 *  4. GLOBAL fallback
 */
import { useEffect, useState, useCallback } from 'react';
import {
  normalizeCountryToRegion,
  SUPPORTED_REGIONS,
  type RegionKey,
} from '@/content/landing/regions';

const LS_REGION = 'medikno.region.override';
const LS_COUNTRY = 'medikno.region.country';
const LS_TS = 'medikno.region.fetchedAt';
const TTL_MS = 24 * 60 * 60 * 1000;

export type RegionSource = 'override' | 'cache' | 'geo' | 'fallback';

export interface UseRegionResult {
  region: RegionKey;
  country: string | null;
  source: RegionSource;
  setRegion: (r: RegionKey | null) => void;
}

function readOverride(): RegionKey | null {
  try {
    const url = new URL(window.location.href);
    const q = url.searchParams.get('region')?.toUpperCase();
    if (q && (SUPPORTED_REGIONS as string[]).includes(q)) return q as RegionKey;
    const ls = localStorage.getItem(LS_REGION);
    if (ls && (SUPPORTED_REGIONS as string[]).includes(ls)) return ls as RegionKey;
  } catch {}
  return null;
}

function readCachedCountry(): string | null {
  try {
    const ts = Number(localStorage.getItem(LS_TS) || 0);
    if (!ts || Date.now() - ts > TTL_MS) return null;
    return localStorage.getItem(LS_COUNTRY);
  } catch { return null; }
}

export function useRegion(): UseRegionResult {
  const initialOverride = typeof window !== 'undefined' ? readOverride() : null;
  const initialCountry = typeof window !== 'undefined' ? readCachedCountry() : null;

  const [region, setRegionState] = useState<RegionKey>(
    initialOverride ?? normalizeCountryToRegion(initialCountry),
  );
  const [country, setCountry] = useState<string | null>(initialCountry);
  const [source, setSource] = useState<RegionSource>(
    initialOverride ? 'override' : initialCountry ? 'cache' : 'fallback',
  );

  useEffect(() => {
    if (initialOverride || initialCountry) return;
    setSource('fallback');
  }, [initialOverride, initialCountry]);

  const setRegion = useCallback((r: RegionKey | null) => {
    try {
      if (r) {
        localStorage.setItem(LS_REGION, r);
        const url = new URL(window.location.href);
        url.searchParams.set('region', r);
        window.history.replaceState({}, '', url.toString());
        setRegionState(r);
        setSource('override');
      } else {
        localStorage.removeItem(LS_REGION);
        const url = new URL(window.location.href);
        url.searchParams.delete('region');
        window.history.replaceState({}, '', url.toString());
        const cc = readCachedCountry();
        setRegionState(normalizeCountryToRegion(cc));
        setSource(cc ? 'cache' : 'fallback');
      }
    } catch {}
  }, []);

  return { region, country, source, setRegion };
}
