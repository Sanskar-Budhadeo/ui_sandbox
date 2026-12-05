import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { ScoringCalculatorProps } from './types';

const INTENSITY_CRITERIA = [
  'Erythema', 'Edema/Papulation', 'Oozing/Crusting',
  'Excoriation', 'Lichenification', 'Dryness'
];

const getInterpretation = (score: number) => {
  if (score < 25) return 'Mild';
  if (score < 50) return 'Moderate';
  return 'Severe';
};

const getInterpretationColor = (score: number) => {
  if (score < 25) return 'bg-scoring-good text-white';
  if (score < 50) return 'bg-scoring-average text-white';
  return 'bg-scoring-critical text-white';
};

export const SCORADCalculator: React.FC<ScoringCalculatorProps> = ({ value, onChange, readOnly }) => {
  const [extent, setExtent] = useState(value?.details?.extent ?? 0);
  const [intensity, setIntensity] = useState<number[]>(
    value?.details?.intensity ?? Array(6).fill(0)
  );
  const [itch, setItch] = useState(value?.details?.itch ?? 0);
  const [sleep, setSleep] = useState(value?.details?.sleep ?? 0);

  const intensityTotal = intensity.reduce((a, b) => a + b, 0);
  const scorad = (extent / 5) + (3.5 * intensityTotal) + itch + sleep;
  const maxScore = 103;

  useEffect(() => {
    onChange({
      type: 'SCORAD',
      score: Math.round(scorad * 10) / 10,
      maxScore,
      interpretation: getInterpretation(scorad),
      details: { extent, intensity, itch, sleep, intensityTotal },
      recordedAt: new Date().toISOString(),
    });
  }, [extent, intensity, itch, sleep]);

  return (
    <Card>
      <CardHeader className="py-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">SCORAD — Atopic Dermatitis</CardTitle>
          <Badge className={getInterpretationColor(scorad)}>
            {Math.round(scorad * 10) / 10} / {maxScore} — {getInterpretation(scorad)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Extent (Rule of 9s) */}
        <div>
          <Label className="text-xs font-medium">A — Extent (% BSA affected, 0-100)</Label>
          <div className="flex items-center gap-3 mt-1">
            <Slider
              value={[extent]}
              onValueChange={([v]) => setExtent(v)}
              max={100}
              step={1}
              disabled={readOnly}
              className="flex-1"
            />
            <span className="text-sm font-mono w-10 text-right">{extent}%</span>
          </div>
        </div>

        {/* Intensity */}
        <div>
          <Label className="text-xs font-medium">B — Intensity (each 0-3, total: {intensityTotal}/18)</Label>
          <div className="grid grid-cols-2 gap-2 mt-1">
            {INTENSITY_CRITERIA.map((label, i) => (
              <div key={label} className="flex items-center gap-2">
                <span className="text-xs w-28 truncate">{label}</span>
                <Slider
                  value={[intensity[i]]}
                  onValueChange={([v]) => {
                    const next = [...intensity];
                    next[i] = v;
                    setIntensity(next);
                  }}
                  max={3}
                  step={1}
                  disabled={readOnly}
                  className="flex-1"
                />
                <span className="text-xs font-mono w-4">{intensity[i]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Subjective */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-xs font-medium">C — Itch VAS (0-10)</Label>
            <div className="flex items-center gap-3 mt-1">
              <Slider value={[itch]} onValueChange={([v]) => setItch(v)} max={10} step={1} disabled={readOnly} className="flex-1" />
              <span className="text-sm font-mono w-6 text-right">{itch}</span>
            </div>
          </div>
          <div>
            <Label className="text-xs font-medium">C — Sleep loss VAS (0-10)</Label>
            <div className="flex items-center gap-3 mt-1">
              <Slider value={[sleep]} onValueChange={([v]) => setSleep(v)} max={10} step={1} disabled={readOnly} className="flex-1" />
              <span className="text-sm font-mono w-6 text-right">{sleep}</span>
            </div>
          </div>
        </div>

        <p className="text-[10px] text-muted-foreground">
          SCORAD = A/5 + 7B/2 + C. &lt;25 Mild, 25-50 Moderate, &gt;50 Severe.
        </p>
      </CardContent>
    </Card>
  );
};
