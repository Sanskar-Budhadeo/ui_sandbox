
import React from 'react';
import { CompactMetricCard } from './CompactMetricCard';
import { Activity, Heart, Shield, Zap, Droplets, Eye } from 'lucide-react';

interface CompactAnalysisGridProps {
  recentAnalyses: {
    medicine: any[];
    cosmetic: any[];
    skin: any[];
    hair: any[];
  };
}

export const CompactAnalysisGrid: React.FC<CompactAnalysisGridProps> = ({ recentAnalyses }) => {
  const getAnalysisCount = (type: string) => {
    return recentAnalyses[type as keyof typeof recentAnalyses]?.length || 0;
  };

  const totalAnalyses = Object.values(recentAnalyses).reduce((sum, arr) => sum + (arr?.length || 0), 0);

  const metrics = [
    {
      title: 'Total Analyses',
      value: totalAnalyses,
      icon: Activity,
      color: 'text-foreground',
      bgColor: 'bg-muted'
    },
    {
      title: 'Skin Analyses',
      value: getAnalysisCount('skin'),
      icon: Heart,
      color: 'text-category-skin',
      bgColor: 'bg-category-skin-light'
    },
    {
      title: 'Hair Analyses',
      value: getAnalysisCount('hair'),
      icon: Zap,
      color: 'text-category-hair',
      bgColor: 'bg-category-hair-light'
    },
    {
      title: 'Product Scans',
      value: getAnalysisCount('medicine') + getAnalysisCount('cosmetic'),
      icon: Shield,
      color: 'text-category-cosmetic',
      bgColor: 'bg-category-cosmetic-light'
    }
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {metrics.map((metric, index) => (
        <CompactMetricCard key={index} {...metric} />
      ))}
    </div>
  );
};
