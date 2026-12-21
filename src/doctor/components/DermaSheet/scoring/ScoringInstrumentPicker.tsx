import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, X, Activity } from 'lucide-react';
import { SCORADCalculator } from './SCORADCalculator';
import { PASICalculator } from './PASICalculator';
import { DLQIQuestionnaire } from './DLQIQuestionnaire';
import { MASICalculator } from './MASICalculator';
import { IGAScale } from './IGAScale';
import { ScoringInstrumentData, ScoringInstruments } from './types';
import { cn } from '@/lib/utils';
import { WhatsAppShareButton } from '../WhatsAppShareButton';

const INSTRUMENTS = [
  { key: 'SCORAD', label: 'SCORAD', description: 'Atopic Dermatitis', color: 'border-border/80 hover:border-teal-600/50 hover:bg-teal-50/40 dark:hover:bg-teal-950/30' },
  { key: 'PASI', label: 'PASI', description: 'Psoriasis', color: 'border-border/80 hover:border-teal-600/50 hover:bg-teal-50/40 dark:hover:bg-teal-950/30' },
  { key: 'DLQI', label: 'DLQI', description: 'Quality of Life', color: 'border-border/80 hover:border-teal-600/50 hover:bg-teal-50/40 dark:hover:bg-teal-950/30' },
  { key: 'MASI', label: 'MASI', description: 'Melasma', color: 'border-border/80 hover:border-teal-600/50 hover:bg-teal-50/40 dark:hover:bg-teal-950/30' },
  { key: 'IGA', label: 'IGA', description: 'Acne Grading', color: 'border-border/80 hover:border-teal-600/50 hover:bg-teal-50/40 dark:hover:bg-teal-950/30' },
];

const CALCULATOR_MAP: Record<string, React.FC<any>> = {
  SCORAD: SCORADCalculator,
  PASI: PASICalculator,
  DLQI: DLQIQuestionnaire,
  MASI: MASICalculator,
  IGA: IGAScale,
};

const INSTRUMENT_LABELS: Record<string, string> = {
  SCORAD: 'SCORAD (Atopic Dermatitis)',
  PASI: 'PASI (Psoriasis)',
  DLQI: 'DLQI (Quality of Life)',
  MASI: 'MASI (Melasma)',
  IGA: 'IGA (Acne Grading)',
};

interface ScoringInstrumentPickerProps {
  value: ScoringInstruments;
  onChange: (instruments: ScoringInstruments) => void;
  readOnly?: boolean;
  patientName?: string;
  patientPhone?: string | null;
}

function buildShareText(
  key: string,
  data: ScoringInstrumentData,
  patientName?: string,
): string {
  const lines = [
    `📋 *${INSTRUMENT_LABELS[key] || key} — Clinical Score*`,
    patientName ? `👤 Patient: ${patientName}` : '',
    `📅 Date: ${new Date().toLocaleDateString('en-IN')}`,
    '',
    `*Score:* ${data.score}/${data.maxScore}`,
    `*Interpretation:* ${data.interpretation}`,
  ];
  return lines.filter(Boolean).join('\n');
}

function buildSummaryShareText(
  instruments: ScoringInstruments,
  patientName?: string,
): string {
  const entries = Object.entries(instruments).filter(([, d]) => !!d);
  const lines = [
    '📋 *Dermatology Scoring Summary*',
    patientName ? `👤 Patient: ${patientName}` : '',
    `📅 Date: ${new Date().toLocaleDateString('en-IN')}`,
    '',
  ];
  entries.forEach(([key, d]) => {
    lines.push(`*${INSTRUMENT_LABELS[key] || key}:* ${d.score}/${d.maxScore} — ${d.interpretation}`);
  });
  return lines.filter(Boolean).join('\n');
}

export const ScoringInstrumentPicker: React.FC<ScoringInstrumentPickerProps> = ({
  value,
  onChange,
  readOnly,
  patientName,
  patientPhone,
}) => {
  const [activeInstruments, setActiveInstruments] = useState<string[]>(
    Object.keys(value || {})
  );

  const addInstrument = (key: string) => {
    if (!activeInstruments.includes(key)) {
      setActiveInstruments(prev => [...prev, key]);
    }
  };

  const removeInstrument = (key: string) => {
    setActiveInstruments(prev => prev.filter(k => k !== key));
    const next = { ...value };
    delete next[key];
    onChange(next);
  };

  const handleUpdate = (key: string, data: ScoringInstrumentData) => {
    onChange({ ...value, [key]: data });
  };

  const unusedInstruments = INSTRUMENTS.filter(i => !activeInstruments.includes(i.key));
  const completedScores = Object.entries(value || {}).filter(([, d]) => !!d);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">Clinical Scoring Instruments</span>
        </div>
        {completedScores.length > 1 && (
          <WhatsAppShareButton
            phone={patientPhone}
            text={buildSummaryShareText(value, patientName)}
            label="Share all"
            size="sm"
          />
        )}
      </div>

      {/* Summary badges for completed instruments */}
      {activeInstruments.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {activeInstruments.map(key => {
            const data = value?.[key];
            return data ? (
              <Badge key={key} variant="outline" className="text-xs gap-1">
                {key}: {data.score}/{data.maxScore} — {data.interpretation}
              </Badge>
            ) : null;
          })}
        </div>
      )}

      {/* Active instrument calculators */}
      {activeInstruments.map(key => {
        const Calculator = CALCULATOR_MAP[key];
        const data = value?.[key];
        return Calculator ? (
          <div key={key} className="relative">
            <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
              {data && (
                <WhatsAppShareButton
                  phone={patientPhone}
                  text={buildShareText(key, data, patientName)}
                  iconOnly
                  variant="ghost"
                  title={`Send ${key} score via WhatsApp`}
                />
              )}
              {!readOnly && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => removeInstrument(key)}
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </div>
            <Calculator
              value={value?.[key]}
              onChange={(data: ScoringInstrumentData) => handleUpdate(key, data)}
              readOnly={readOnly}
            />
          </div>
        ) : null;
      })}

      {/* Add instrument buttons */}
      {!readOnly && unusedInstruments.length > 0 && (
        <Card>
          <CardContent className="py-3">
            <span className="text-xs text-muted-foreground mb-2 block">Add Scoring Instrument</span>
            <div className="flex flex-wrap gap-2">
              {unusedInstruments.map(inst => (
                <Button
                  key={inst.key}
                  variant="outline"
                  size="sm"
                  className={cn('text-xs', inst.color)}
                  onClick={() => addInstrument(inst.key)}
                >
                  <Plus className="h-3 w-3 mr-1" />
                  {inst.label} — {inst.description}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
