import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { IndianRupee, TrendingUp, Clock, ShieldCheck, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface BusinessIntelligenceData {
  lifetimeRevenue: number;
  avgSpendPerVisit: number;
  visitFrequencyDays: number;
  paymentCompliancePercent: number;
  outstandingBalance: number;
}

interface Props {
  data: BusinessIntelligenceData;
}

export const PatientBusinessIntelligence: React.FC<Props> = ({ data }) => {
  const metrics = [
    {
      icon: IndianRupee,
      label: 'Lifetime Revenue',
      value: `₹${data.lifetimeRevenue.toLocaleString()}`,
      color: 'text-scoring-excellent',
      bgColor: 'bg-scoring-excellent/10',
    },
    {
      icon: TrendingUp,
      label: 'Avg Spend / Visit',
      value: `₹${data.avgSpendPerVisit.toLocaleString()}`,
      color: 'text-category-cosmetic',
      bgColor: 'bg-category-cosmetic/10',
    },
    {
      icon: Clock,
      label: 'Visit Frequency',
      value: data.visitFrequencyDays > 0 ? `Every ${data.visitFrequencyDays}d` : 'N/A',
      color: 'text-primary',
      bgColor: 'bg-primary/10',
    },
    {
      icon: ShieldCheck,
      label: 'Payment Compliance',
      value: `${data.paymentCompliancePercent}%`,
      color: data.paymentCompliancePercent >= 80 ? 'text-scoring-excellent' : data.paymentCompliancePercent >= 50 ? 'text-scoring-average' : 'text-scoring-poor',
      bgColor: data.paymentCompliancePercent >= 80 ? 'bg-scoring-excellent/10' : data.paymentCompliancePercent >= 50 ? 'bg-scoring-average/10' : 'bg-scoring-poor/10',
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
    >
      <Card className="border-border rounded-xl overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-scoring-excellent via-category-cosmetic to-primary" />
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-scoring-excellent/10 flex items-center justify-center">
              <IndianRupee className="w-4 h-4 text-scoring-excellent" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Business Intelligence</h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {metrics.map((m) => (
              <div key={m.label} className="rounded-lg bg-muted/30 border border-border/50 p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <div className={cn('w-5 h-5 rounded flex items-center justify-center', m.bgColor)}>
                    <m.icon className={cn('w-3 h-3', m.color)} />
                  </div>
                  <span className="text-[10px] text-muted-foreground uppercase font-medium">{m.label}</span>
                </div>
                <p className={cn('text-lg font-bold', m.color)}>{m.value}</p>
              </div>
            ))}
          </div>

          {data.outstandingBalance > 0 && (
            <div className="flex items-center gap-2 rounded-lg bg-scoring-poor/5 border border-scoring-poor/20 p-3">
              <AlertTriangle className="w-4 h-4 text-scoring-poor shrink-0" />
              <div>
                <p className="text-xs font-medium text-scoring-poor">Outstanding Balance</p>
                <p className="text-sm font-bold text-foreground">₹{data.outstandingBalance.toLocaleString()}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
