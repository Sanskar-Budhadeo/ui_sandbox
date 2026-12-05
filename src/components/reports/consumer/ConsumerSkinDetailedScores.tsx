import React, { useState } from 'react';
import { ComprehensiveSkinScores, SkinScore } from '@/types/skin-analysis';
import { ChevronDown, ChevronUp, Eye, Droplets, Sparkles, Target } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ConsumerSkinDetailedScoresProps {
  scores?: ComprehensiveSkinScores;
}

const getScoreColor = (score: number): string => {
  if (score >= 85) return 'text-scoring-excellent';
  if (score >= 70) return 'text-scoring-good';
  if (score >= 50) return 'text-scoring-average';
  if (score >= 30) return 'text-scoring-poor';
  return 'text-scoring-critical';
};

const getScoreBg = (score: number): string => {
  if (score >= 85) return 'bg-scoring-excellent/10';
  if (score >= 70) return 'bg-scoring-good/10';
  if (score >= 50) return 'bg-scoring-average/10';
  if (score >= 30) return 'bg-scoring-poor/10';
  return 'bg-scoring-critical/10';
};

const ScoreItem: React.FC<{ label: string; scoreData?: SkinScore }> = ({ label, scoreData }) => {
  const score = scoreData?.score ?? 0;
  
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1.5">
        <span className={cn("text-sm font-semibold", getScoreColor(score))}>{score}</span>
        <div className={cn("w-2 h-2 rounded-full", getScoreBg(score))} />
      </div>
    </div>
  );
};

interface ScoreCategoryProps {
  title: string;
  icon: React.ReactNode;
  items: { label: string; scoreData?: SkinScore }[];
}

const ScoreCategory: React.FC<ScoreCategoryProps> = ({ title, icon, items }) => {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 mb-2">
        {icon}
        <span className="text-xs font-medium text-foreground">{title}</span>
      </div>
      <div className="space-y-0.5">
        {items.map((item) => (
          <ScoreItem key={item.label} label={item.label} scoreData={item.scoreData} />
        ))}
      </div>
    </div>
  );
};

export const ConsumerSkinDetailedScores: React.FC<ConsumerSkinDetailedScoresProps> = ({ scores }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!scores) return null;

  const categories = [
    {
      title: 'Texture & Surface',
      icon: <Target className="h-3.5 w-3.5 text-category-skin" />,
      items: [
        { label: 'Spots', scoreData: scores.spots },
        { label: 'Pores', scoreData: scores.pores },
        { label: 'Texture', scoreData: scores.texture },
        { label: 'Acne', scoreData: scores.acne },
      ],
    },
    {
      title: 'Aging & Firmness',
      icon: <Sparkles className="h-3.5 w-3.5 text-category-skin" />,
      items: [
        { label: 'Wrinkles', scoreData: scores.wrinkles },
        { label: 'Firmness', scoreData: scores.firmness },
        { label: 'Radiance', scoreData: scores.radiance },
        { label: 'Moisture', scoreData: scores.moisture },
      ],
    },
    {
      title: 'Eye Area',
      icon: <Eye className="h-3.5 w-3.5 text-category-skin" />,
      items: [
        { label: 'Eye Bags', scoreData: scores.eyebags },
        { label: 'Dark Circles', scoreData: scores.dark_circles },
        { label: 'Upper Eyelid', scoreData: scores.droopy_upper_eyelid },
        { label: 'Lower Eyelid', scoreData: scores.droopy_lower_eyelid },
      ],
    },
    {
      title: 'Balance',
      icon: <Droplets className="h-3.5 w-3.5 text-category-skin" />,
      items: [
        { label: 'Oiliness', scoreData: scores.oiliness },
        { label: 'Redness', scoreData: scores.redness },
        { label: 'Tear Trough', scoreData: scores.tear_trough },
      ],
    },
  ];

  // Show preview of top scores when collapsed
  const previewScores = [
    { label: 'Texture', score: scores.texture?.score },
    { label: 'Firmness', score: scores.firmness?.score },
    { label: 'Hydration', score: scores.moisture?.score },
    { label: 'Radiance', score: scores.radiance?.score },
  ].filter(s => s.score !== undefined);

  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between"
      >
        <div className="flex items-center gap-2">
          <span className="text-base">🔬</span>
          <h3 className="text-sm font-semibold text-foreground">Detailed Analysis</h3>
        </div>
        {isExpanded ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {!isExpanded && previewScores.length > 0 && (
        <div className="flex gap-3 mt-3 overflow-x-auto pb-1">
          {previewScores.map(({ label, score }) => (
            <div key={label} className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs text-muted-foreground">{label}:</span>
              <span className={cn("text-xs font-semibold", getScoreColor(score!))}>{score}</span>
            </div>
          ))}
        </div>
      )}

      {isExpanded && (
        <div className="grid grid-cols-2 gap-4 mt-4 pt-3 border-t border-border">
          {categories.map((category) => (
            <ScoreCategory
              key={category.title}
              title={category.title}
              icon={category.icon}
              items={category.items}
            />
          ))}
        </div>
      )}
    </div>
  );
};
