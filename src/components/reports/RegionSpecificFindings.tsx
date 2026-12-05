/**
 * Region-specific findings produced by the layered DermAI prompt
 * (Master + Universal + Organ + Scan + optional Disease + region JSON schema).
 *
 * The analysis returns a single `region_specific` object on the report payload;
 * this component renders it identically in every view (simplified dermatoscope
 * report, desktop report, doctor-portal reports and the print view).
 */
import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { REGION_KEY_LABELS, toScanRegionKey } from '@/dermatoscope/lib/regionToTaxonomy';

const NOT_VISIBLE = /^not clearly visible$/i;

const stringify = (v: unknown): string => {
  if (Array.isArray(v)) {
    return v
      .map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))
      .filter(Boolean)
      .join(', ');
  }
  if (v && typeof v === 'object') return JSON.stringify(v);
  return String(v ?? '');
};

export function getRegionSpecificEntries(regionSpecific: unknown): [string, unknown][] {
  if (!regionSpecific || typeof regionSpecific !== 'object' || Array.isArray(regionSpecific)) return [];
  return Object.entries(regionSpecific as Record<string, unknown>).filter(([, v]) => {
    if (v === null || v === undefined) return false;
    if (Array.isArray(v)) return v.filter((x) => x !== null && x !== undefined && String(x).trim()).length > 0;
    if (typeof v === 'string') return v.trim().length > 0;
    return true;
  });
}

interface RegionSpecificFindingsProps {
  /** The `region_specific` object from `analysis_data`. */
  regionSpecific: unknown;
  /** Taxonomy region key used for the section title, e.g. `scalp`. */
  regionKey?: string | null;
  /** `compact` = dermatoscope/mobile card, `detailed` = desktop/print section. */
  variant?: 'compact' | 'detailed';
  className?: string;
}

export const RegionSpecificFindings: React.FC<RegionSpecificFindingsProps> = ({
  regionSpecific,
  regionKey,
  variant = 'detailed',
  className,
}) => {
  const entries = getRegionSpecificEntries(regionSpecific);
  if (entries.length === 0) return null;

  let label: string | null = null;
  try {
    label = regionKey ? REGION_KEY_LABELS[toScanRegionKey(regionKey)] ?? null : null;
  } catch {
    label = null;
  }
  const title = label ? `${label} findings` : 'Region-specific findings';

  if (variant === 'compact') {
    return (
      <Card className={`shadow-sm border-primary/30 bg-primary/5 ${className ?? ''}`}>
        <CardContent className="p-2.5 space-y-1.5">
          <p className="text-[10px] font-semibold text-primary uppercase tracking-wide">{title}</p>
          <div className="space-y-1">
            {entries.map(([k, v]) => (
              <div key={k} className="text-[11.5px] leading-snug">
                <span className="font-medium capitalize text-foreground">{k.replace(/_/g, ' ')}: </span>
                <span className="text-muted-foreground">{stringify(v)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <section className={`rounded-xl border border-primary/25 bg-primary/[0.04] p-4 ${className ?? ''}`}>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-primary mb-3">{title}</h3>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
        {entries.map(([k, v]) => {
          const value = stringify(v);
          return (
            <div key={k} className="min-w-0">
              <dt className="text-[11px] font-medium capitalize text-muted-foreground">
                {k.replace(/_/g, ' ')}
              </dt>
              <dd
                className={`text-[13px] leading-snug break-words ${
                  NOT_VISIBLE.test(value) ? 'text-muted-foreground italic' : 'text-foreground'
                }`}
              >
                {value}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
};

export default RegionSpecificFindings;
