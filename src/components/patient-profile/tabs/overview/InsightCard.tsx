import React from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface Props {
  id?: string;
  title: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  icon: React.ElementType;
  tone?: 'default' | 'excellent' | 'good' | 'average' | 'poor' | 'critical' | 'cosmetic' | 'medicine';
  badge?: React.ReactNode;
  onClick?: () => void;
}

const TONE_CLS: Record<NonNullable<Props['tone']>, string> = {
  default: 'text-primary bg-primary/10',
  excellent: 'text-scoring-excellent bg-scoring-excellent/10',
  good: 'text-scoring-good bg-scoring-good/10',
  average: 'text-scoring-average bg-scoring-average/10',
  poor: 'text-scoring-poor bg-scoring-poor/10',
  critical: 'text-scoring-critical bg-scoring-critical/10',
  cosmetic: 'text-category-cosmetic bg-category-cosmetic/10',
  medicine: 'text-category-medicine bg-category-medicine/10',
};

export const InsightCard: React.FC<Props> = ({
  id, title, value, subtitle, icon: Icon, tone = 'default', badge, onClick,
}) => {
  return (
    <Card
      id={id}
      onClick={onClick}
      className={cn(
        'border-border p-3 flex flex-col gap-2 min-h-[110px]',
        onClick && 'cursor-pointer hover:shadow-md transition-shadow'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className={cn('h-8 w-8 rounded-lg flex items-center justify-center shrink-0', TONE_CLS[tone])}>
          <Icon className="h-4 w-4" />
        </div>
        {badge}
      </div>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">{title}</p>
        <p className="text-lg font-bold text-foreground leading-tight truncate">{value}</p>
        {subtitle && <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{subtitle}</p>}
      </div>
    </Card>
  );
};
