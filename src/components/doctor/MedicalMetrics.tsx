import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Activity, Users, Clock, TrendingUp } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon: React.ReactNode;
  description?: string;
}

function MetricCard({ title, value, change, changeType = 'neutral', icon, description }: MetricCardProps) {
  const changeColorClass = {
    positive: 'text-scoring-excellent',
    negative: 'text-scoring-poor',
    neutral: 'text-muted-foreground'
  }[changeType];

  return (
    <Card className="border border-border bg-card/50 hover:bg-card transition-colors">
      <CardContent className="p-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-muted rounded-md flex items-center justify-center">
              {icon}
            </div>
            <p className="text-xs font-medium text-muted-foreground truncate">{title}</p>
          </div>
          <p className="text-2xl font-bold text-foreground">{value}</p>
          {change && (
            <p className={`text-xs ${changeColorClass}`}>{change}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface MedicalMetricsProps {
  doctorId: string;
}

export function MedicalMetrics({ doctorId }: MedicalMetricsProps) {
  const metrics = [
    {
      title: "Today's Sessions",
      value: 12,
      change: "+2 from yesterday",
      changeType: 'positive' as const,
      icon: <Activity className="w-4 h-4 text-category-medicine" />,
      description: "Active consultations"
    },
    {
      title: "Active Patients",
      value: 156,
      change: "+5 this week",
      changeType: 'positive' as const,
      icon: <Users className="w-4 h-4 text-category-skin" />,
      description: "Under treatment"
    },
    {
      title: "Monthly Sessions",
      value: 342,
      change: "+12% vs last month",
      changeType: 'positive' as const,
      icon: <TrendingUp className="w-4 h-4 text-category-cosmetic" />,
      description: "Completed"
    }
  ];

  return (
    <div>
      <div className="mb-3">
        <h2 className="text-lg font-semibold text-foreground">Practice Overview</h2>
        <p className="text-sm text-muted-foreground">Key metrics</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {metrics.map((metric, index) => (
          <MetricCard
            key={index}
            title={metric.title}
            value={metric.value}
            change={metric.change}
            changeType={metric.changeType}
            icon={metric.icon}
            description={metric.description}
          />
        ))}
      </div>
    </div>
  );
}