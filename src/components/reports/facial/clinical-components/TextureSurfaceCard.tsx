import React from 'react';
import { Scan } from 'lucide-react';
import { CompactScoreCard } from './CompactScoreCard';

interface ScoreItem {
  score: number;
  assessment: string;
  confidence?: string;
}

interface TextureSurfaceCardProps {
  textureSurface?: {
    smoothness?: ScoreItem;
    pore_visibility?: ScoreItem;
    fine_lines_wrinkles?: ScoreItem;
    scarring_irregularities?: ScoreItem;
  };
}

export const TextureSurfaceCard: React.FC<TextureSurfaceCardProps> = ({ textureSurface }) => {
  if (!textureSurface) return null;

  const items = [
    { key: 'smoothness', label: 'Smoothness', data: textureSurface.smoothness },
    { key: 'pore_visibility', label: 'Pore Visibility', data: textureSurface.pore_visibility },
    { key: 'fine_lines', label: 'Fine Lines', data: textureSurface.fine_lines_wrinkles },
    { key: 'scarring', label: 'Scarring', data: textureSurface.scarring_irregularities }
  ].filter(item => item.data);

  if (items.length === 0) return null;

  return (
    <CompactScoreCard
      title="Texture & Surface"
      items={items.map(item => ({ ...item, data: item.data! }))}
    />
  );
};
