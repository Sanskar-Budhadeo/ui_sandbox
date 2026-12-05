
import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { MobileAnalysisDashboard } from './MobileAnalysisDashboard';

interface MetricData {
  id: string;
  icon: LucideIcon;
  value: number;
  label: string;
  color: string;
  bgColor: string;
  trend?: number;
  unit?: string;
  description?: string;
}

interface MobileVisualDashboardProps {
  metrics: MetricData[];
  title: string;
  category: 'medicine' | 'cosmetic' | 'skin' | 'hair';
  className?: string;
}

export const MobileVisualDashboard: React.FC<MobileVisualDashboardProps> = ({
  metrics,
  title,
  category,
  className
}) => {
  // Transform metrics for the dashboard component
  const dashboardMetrics = metrics.map(metric => ({
    title: metric.label,
    value: metric.value,
    unit: metric.unit || '%',
    trend: metric.trend,
    icon: metric.icon,
    color: metric.color,
    bgColor: metric.bgColor,
    description: metric.description
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={className}
    >
      <MobileAnalysisDashboard
        metrics={dashboardMetrics}
        title={title}
        category={category}
      />
    </motion.div>
  );
};
