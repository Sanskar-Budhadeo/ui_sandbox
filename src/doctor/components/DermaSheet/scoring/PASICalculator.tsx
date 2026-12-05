import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScoringCalculatorProps } from './types';

const REGIONS = [
  { key: 'head', label: 'Head', weight: 0.1 },
  { key: 'upper', label: 'Upper Extremities', weight: 0.2 },
  { key: 'trunk', label: 'Trunk', weight: 0.3 },
  { key: 'lower', label: 'Lower Extremities', weight: 0.4 },
];

const AREA_OPTIONS = [
  { value: 0, label: '0 — None (0%)' },
  { value: 1, label: '1 — <10%' },
  { value: 2, label: '2 — 10-29%' },
  { value: 3, label: '3 — 30-49%' },
  { value: 4, label: '4 — 50-69%' },
  { value: 5, label: '5 — 70-89%' },
  { value: 6, label: '6 — 90-100%' },
];

const getInterpretation = (score: number) => {
  if (score <= 5) return 'Mild';
  if (score <= 10) return 'Moderate';
  if (score <= 20) return 'Severe';
  return 'Very Severe';
};

const getColor = (score: number) => {
  if (score <= 5) return 'bg-scoring-good text-white';
  if (score <= 10) return 'bg-scoring-average text-white';
  if (score <= 20) return 'bg-scoring-poor text-white';
  return 'bg-scoring-critical text-white';
};

interface RegionData {
  area: number;
  erythema: number;
  thickness: number;
  scaling: number;
}

export const PASICalculator: React.FC<ScoringCalculatorProps> = ({ value, onChange, readOnly }) => {
  const [regions, setRegions] = useState<Record<string, RegionData>>(
    value?.details?.regions ?? Object.fromEntries(
      REGIONS.map(r => [r.key, { area: 0, erythema: 0, thickness: 0, scaling: 0 }])
    )
  );

  const pasi = REGIONS.reduce((total, region) => {
    const r = regions[region.key];
    return total + region.weight * r.area * (r.erythema + r.thickness + r.scaling);
  }, 0);

  useEffect(() => {
    onChange({
      type: 'PASI',
      score: Math.round(pasi * 10) / 10,
      maxScore: 72,
      interpretation: getInterpretation(pasi),
      details: { regions },
      recordedAt: new Date().toISOString(),
    });
  }, [regions]);

  const updateRegion = (key: string, field: keyof RegionData, val: number) => {
    setRegions(prev => ({ ...prev, [key]: { ...prev[key], [field]: val } }));
  };

  return (
    <Card>
      <CardHeader className="py-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">PASI — Psoriasis</CardTitle>
          <Badge className={getColor(pasi)}>
            {Math.round(pasi * 10) / 10} / 72 — {getInterpretation(pasi)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {REGIONS.map(region => {
          const r = regions[region.key];
          return (
            <div key={region.key} className="border rounded-lg p-2 space-y-2">
              <Label className="text-xs font-medium">{region.label} (×{region.weight})</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <div>
                  <span className="text-[10px] text-muted-foreground">Area</span>
                  <Select
                    value={String(r.area)}
                    onValueChange={v => updateRegion(region.key, 'area', Number(v))}
                    disabled={readOnly}
                  >
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {AREA_OPTIONS.map(o => (
                        <SelectItem key={o.value} value={String(o.value)} className="text-xs">{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {(['erythema', 'thickness', 'scaling'] as const).map(attr => (
                  <div key={attr}>
                    <span className="text-[10px] text-muted-foreground capitalize">{attr}</span>
                    <div className="flex items-center gap-1 mt-1">
                      <Slider
                        value={[r[attr]]}
                        onValueChange={([v]) => updateRegion(region.key, attr, v)}
                        max={4}
                        step={1}
                        disabled={readOnly}
                        className="flex-1"
                      />
                      <span className="text-xs font-mono w-4">{r[attr]}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        <p className="text-[10px] text-muted-foreground">
          PASI = Σ weight × area × (erythema + thickness + scaling). ≤5 Mild, 5-10 Moderate, 10-20 Severe, &gt;20 Very Severe.
        </p>
      </CardContent>
    </Card>
  );
};
