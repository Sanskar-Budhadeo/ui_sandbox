import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { 
  Camera, 
  Calendar, 
  Activity,
  TrendingUp,
  Dna
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

interface PatientQuickStatsProps {
  totalSessions: number;
  activePlans: number;
  lastVisit?: string;
  averageScore?: number;
  biologicalAge?: { chronological: number; biological: number } | null;
}

export const PatientQuickStats: React.FC<PatientQuickStatsProps> = ({
  totalSessions,
  activePlans,
  lastVisit,
  averageScore,
  biologicalAge,
}) => {
  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-scoring-excellent';
    if (score >= 70) return 'text-scoring-good';
    if (score >= 50) return 'text-scoring-average';
    if (score >= 30) return 'text-scoring-poor';
    return 'text-scoring-critical';
  };

  const stats = [
    {
      icon: Camera,
      label: 'Total Sessions',
      value: totalSessions,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
    },
    {
      icon: Activity,
      label: 'Active Plans',
      value: activePlans,
      color: activePlans > 0 ? 'text-success' : 'text-muted-foreground',
      bgColor: activePlans > 0 ? 'bg-success/10' : 'bg-muted',
    },
    {
      icon: Calendar,
      label: 'Last Visit',
      value: lastVisit ? formatDistanceToNow(new Date(lastVisit), { addSuffix: true }) : 'Never',
      color: 'text-info',
      bgColor: 'bg-info/10',
    },
    {
      icon: TrendingUp,
      label: 'Health Score',
      value: averageScore !== undefined ? `${averageScore}%` : '—',
      color: averageScore !== undefined ? getScoreColor(averageScore) : 'text-muted-foreground',
      bgColor: averageScore !== undefined ? 'bg-primary/10' : 'bg-muted',
    },
    ...(biologicalAge ? [{
      icon: Dna,
      label: 'Skin Age',
      value: `${biologicalAge.biological}y`,
      color: biologicalAge.biological <= biologicalAge.chronological ? 'text-scoring-excellent' : 'text-scoring-poor',
      bgColor: biologicalAge.biological <= biologicalAge.chronological ? 'bg-scoring-excellent/10' : 'bg-scoring-poor/10',
    }] : []),
  ];

  return (
    <div className={cn('grid gap-3', stats.length > 4 ? 'grid-cols-2 md:grid-cols-5' : 'grid-cols-2 md:grid-cols-4')}>
      {stats.map((stat) => (
        <Card key={stat.label} className="border-border/50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={cn('p-2 rounded-lg', stat.bgColor)}>
                <stat.icon className={cn('w-4 h-4', stat.color)} />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground truncate">{stat.label}</p>
                <p className={cn('text-lg font-semibold truncate', stat.color)}>
                  {stat.value}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
