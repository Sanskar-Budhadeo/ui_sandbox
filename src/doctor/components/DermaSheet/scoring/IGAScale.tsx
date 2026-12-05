import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ScoringCalculatorProps } from './types';

const IGA_GRADES = [
  { grade: 0, label: 'Clear', description: 'No inflammatory or non-inflammatory lesions', color: 'bg-scoring-excellent' },
  { grade: 1, label: 'Almost Clear', description: 'Rare non-inflammatory lesions, no more than a few scattered comedones and papules', color: 'bg-scoring-good' },
  { grade: 2, label: 'Mild', description: 'Some non-inflammatory lesions. No more than a few inflammatory lesions (papules/pustules)', color: 'bg-scoring-average' },
  { grade: 3, label: 'Moderate', description: 'Many non-inflammatory and inflammatory lesions. No nodulo-cystic lesions', color: 'bg-scoring-poor' },
  { grade: 4, label: 'Severe', description: 'Many non-inflammatory and inflammatory lesions. Up to a few nodulo-cystic lesions', color: 'bg-scoring-critical' },
];

export const IGAScale: React.FC<ScoringCalculatorProps> = ({ value, onChange, readOnly }) => {
  const [selected, setSelected] = useState<number>(value?.details?.grade ?? -1);

  useEffect(() => {
    if (selected >= 0) {
      const grade = IGA_GRADES[selected];
      onChange({
        type: 'IGA',
        score: selected,
        maxScore: 4,
        interpretation: grade.label,
        details: { grade: selected, label: grade.label, description: grade.description },
        recordedAt: new Date().toISOString(),
      });
    }
  }, [selected]);

  return (
    <Card>
      <CardHeader className="py-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">IGA — Acne Global Assessment</CardTitle>
          {selected >= 0 && (
            <Badge className={cn(IGA_GRADES[selected].color, 'text-white')}>
              Grade {selected} — {IGA_GRADES[selected].label}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {IGA_GRADES.map(g => (
            <button
              key={g.grade}
              onClick={() => !readOnly && setSelected(g.grade)}
              disabled={readOnly}
              className={cn(
                'w-full text-left p-2 rounded-lg border transition-all flex items-start gap-3',
                selected === g.grade
                  ? 'border-primary bg-primary/5 ring-1 ring-primary'
                  : 'border-border hover:border-primary/30'
              )}
            >
              <div className={cn('w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5', g.color)}>
                {g.grade}
              </div>
              <div>
                <span className="text-sm font-medium">{g.label}</span>
                <p className="text-[10px] text-muted-foreground mt-0.5">{g.description}</p>
              </div>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
