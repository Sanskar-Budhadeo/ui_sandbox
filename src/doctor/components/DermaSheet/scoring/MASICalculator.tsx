import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { ScoringCalculatorProps } from './types';

const ZONES = [
  { key: 'forehead', label: 'Forehead', weight: 0.3 },
  { key: 'rightMalar', label: 'Right Malar', weight: 0.3 },
  { key: 'leftMalar', label: 'Left Malar', weight: 0.3 },
  { key: 'chin', label: 'Chin', weight: 0.1 },
];

const getInterpretation = (score: number) => {
  if (score <= 7) return 'Mild';
  if (score <= 18) return 'Moderate';
  return 'Severe';
};

const getColor = (score: number) => {
  if (score <= 7) return 'bg-scoring-good text-white';
  if (score <= 18) return 'bg-scoring-average text-white';
  return 'bg-scoring-critical text-white';
};

interface ZoneData { area: number; darkness: number; homogeneity: number; }

export const MASICalculator: React.FC<ScoringCalculatorProps> = ({ value, onChange, readOnly }) => {
  const [zones, setZones] = useState<Record<string, ZoneData>>(
    value?.details?.zones ?? Object.fromEntries(
      ZONES.map(z => [z.key, { area: 0, darkness: 0, homogeneity: 0 }])
    )
  );

  const masi = ZONES.reduce((total, zone) => {
    const z = zones[zone.key];
    return total + zone.weight * z.area * (z.darkness + z.homogeneity);
  }, 0);

  useEffect(() => {
    onChange({
      type: 'MASI',
      score: Math.round(masi * 10) / 10,
      maxScore: 48,
      interpretation: getInterpretation(masi),
      details: { zones },
      recordedAt: new Date().toISOString(),
    });
  }, [zones]);

  const updateZone = (key: string, field: keyof ZoneData, val: number) => {
    setZones(prev => ({ ...prev, [key]: { ...prev[key], [field]: val } }));
  };

  return (
    <Card>
      <CardHeader className="py-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">MASI — Melasma</CardTitle>
          <Badge className={getColor(masi)}>
            {Math.round(masi * 10) / 10} / 48 — {getInterpretation(masi)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {ZONES.map(zone => {
          const z = zones[zone.key];
          return (
            <div key={zone.key} className="border rounded-lg p-2 space-y-1">
              <Label className="text-xs font-medium">{zone.label} (×{zone.weight})</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {([
                  { field: 'area' as const, label: 'Area (0-6)', max: 6 },
                  { field: 'darkness' as const, label: 'Darkness (0-4)', max: 4 },
                  { field: 'homogeneity' as const, label: 'Homogeneity (0-4)', max: 4 },
                ]).map(({ field, label, max }) => (
                  <div key={field}>
                    <span className="text-[10px] text-muted-foreground">{label}</span>
                    <div className="flex items-center gap-1 mt-1">
                      <Slider
                        value={[z[field]]}
                        onValueChange={([v]) => updateZone(zone.key, field, v)}
                        max={max}
                        step={1}
                        disabled={readOnly}
                        className="flex-1"
                      />
                      <span className="text-xs font-mono w-4">{z[field]}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        <p className="text-[10px] text-muted-foreground">
          MASI = Σ weight × area × (darkness + homogeneity). ≤7 Mild, 8-18 Moderate, &gt;18 Severe.
        </p>
      </CardContent>
    </Card>
  );
};
