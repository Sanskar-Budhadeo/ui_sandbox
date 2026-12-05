import React from 'react';
import { Droplet } from 'lucide-react';
import { CompactScoreCard } from './CompactScoreCard';

interface ScoreItem {
  score: number;
  assessment: string;
  confidence?: string;
}

interface SebumInflammationCardProps {
  sebumInflammation?: {
    oil_shine?: ScoreItem;
    redness_erythema?: ScoreItem;
  };
}

export const SebumInflammationCard: React.FC<SebumInflammationCardProps> = ({ sebumInflammation }) => {
  if (!sebumInflammation) return null;

  const items = [
    { key: 'oil_shine', label: 'Oil/Shine Levels', data: sebumInflammation.oil_shine },
    { key: 'redness', label: 'Redness/Erythema', data: sebumInflammation.redness_erythema }
  ].filter(item => item.data);

  if (items.length === 0) return null;

  return (
    <CompactScoreCard
      title="Sebum & Inflammation"
      items={items.map(item => ({ ...item, data: item.data! }))}
    />
  );
};
