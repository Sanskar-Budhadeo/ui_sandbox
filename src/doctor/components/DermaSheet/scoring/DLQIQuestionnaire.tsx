import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ScoringCalculatorProps } from './types';

const QUESTIONS = [
  'How itchy, sore, painful or stinging has your skin been?',
  'How embarrassed or self-conscious have you been because of your skin?',
  'How much has your skin interfered with you going shopping or looking after your home or garden?',
  'How much has your skin influenced the clothes you wear?',
  'How much has your skin affected any social or leisure activities?',
  'How much has your skin made it difficult for you to do any sport?',
  'Has your skin prevented you from working or studying?',
  'How much has your skin created problems with your partner or any of your close friends or relatives?',
  'How much has your skin caused any sexual difficulties?',
  'How much of a problem has the treatment for your skin been?',
];

const OPTIONS = [
  { value: 0, label: 'Not at all' },
  { value: 1, label: 'A little' },
  { value: 2, label: 'A lot' },
  { value: 3, label: 'Very much' },
];

const getInterpretation = (score: number) => {
  if (score <= 1) return 'No effect';
  if (score <= 5) return 'Small effect';
  if (score <= 10) return 'Moderate effect';
  if (score <= 20) return 'Very large effect';
  return 'Extremely large effect';
};

const getColor = (score: number) => {
  if (score <= 1) return 'bg-scoring-excellent text-white';
  if (score <= 5) return 'bg-scoring-good text-white';
  if (score <= 10) return 'bg-scoring-average text-white';
  if (score <= 20) return 'bg-scoring-poor text-white';
  return 'bg-scoring-critical text-white';
};

export const DLQIQuestionnaire: React.FC<ScoringCalculatorProps> = ({ value, onChange, readOnly }) => {
  const [answers, setAnswers] = useState<number[]>(
    value?.details?.answers ?? Array(10).fill(-1)
  );

  const answeredCount = answers.filter(a => a >= 0).length;
  const score = answers.reduce((sum, a) => sum + Math.max(a, 0), 0);

  useEffect(() => {
    if (answeredCount === 10) {
      onChange({
        type: 'DLQI',
        score,
        maxScore: 30,
        interpretation: getInterpretation(score),
        details: { answers },
        recordedAt: new Date().toISOString(),
      });
    }
  }, [answers]);

  return (
    <Card>
      <CardHeader className="py-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">DLQI — Quality of Life</CardTitle>
          <Badge className={answeredCount === 10 ? getColor(score) : 'bg-muted text-muted-foreground'}>
            {answeredCount === 10 ? `${score} / 30 — ${getInterpretation(score)}` : `${answeredCount}/10 answered`}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {QUESTIONS.map((q, i) => (
          <div key={i} className="space-y-1">
            <Label className="text-xs">
              <span className="text-muted-foreground mr-1">Q{i + 1}.</span> {q}
            </Label>
            <RadioGroup
              value={answers[i] >= 0 ? String(answers[i]) : ''}
              onValueChange={(v) => {
                const next = [...answers];
                next[i] = Number(v);
                setAnswers(next);
              }}
              disabled={readOnly}
              className="flex gap-4"
            >
              {OPTIONS.map(opt => (
                <div key={opt.value} className="flex items-center gap-1">
                  <RadioGroupItem value={String(opt.value)} id={`dlqi-${i}-${opt.value}`} />
                  <Label htmlFor={`dlqi-${i}-${opt.value}`} className="text-[10px] cursor-pointer">{opt.label}</Label>
                </div>
              ))}
            </RadioGroup>
          </div>
        ))}
        <p className="text-[10px] text-muted-foreground">
          DLQI: 0-1 No effect, 2-5 Small, 6-10 Moderate, 11-20 Very large, 21-30 Extremely large effect on life quality.
        </p>
      </CardContent>
    </Card>
  );
};
