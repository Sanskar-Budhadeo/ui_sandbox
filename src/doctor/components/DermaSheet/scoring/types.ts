export interface ScoringInstrumentData {
  type: string;
  score: number;
  maxScore: number;
  interpretation: string;
  details: Record<string, any>;
  recordedAt: string;
}

export interface ScoringInstruments {
  [key: string]: ScoringInstrumentData;
}

export interface ScoringCalculatorProps {
  value?: ScoringInstrumentData;
  onChange: (data: ScoringInstrumentData) => void;
  readOnly?: boolean;
}
