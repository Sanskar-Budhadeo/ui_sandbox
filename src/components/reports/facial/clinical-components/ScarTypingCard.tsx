import React from 'react';
import { Target } from 'lucide-react';
import { CompactScoreCard } from './CompactScoreCard';

interface ScoreItem {
  score: number;
  assessment: string;
  confidence?: string;
}

interface ScarTypingCardProps {
  scarTyping?: {
    icepick?: ScoreItem;
    boxcar?: ScoreItem;
    rolling?: ScoreItem;
    hypertrophic?: ScoreItem;
  };
}

export const ScarTypingCard: React.FC<ScarTypingCardProps> = ({ scarTyping }) => {
  if (!scarTyping) return null;

  const items = [
    { key: 'icepick', label: 'Ice-pick Scars', data: scarTyping.icepick },
    { key: 'boxcar', label: 'Boxcar Scars', data: scarTyping.boxcar },
    { key: 'rolling', label: 'Rolling Scars', data: scarTyping.rolling },
    { key: 'hypertrophic', label: 'Hypertrophic Scars', data: scarTyping.hypertrophic }
  ].filter(item => item.data);

  if (items.length === 0) return null;

  return (
    <CompactScoreCard
      title="Scar Type Classification"
      scoringType="severity"
      items={items.flatMap(item => item.data ? [{ ...item, data: item.data }] : [])}
    />
  );
};
