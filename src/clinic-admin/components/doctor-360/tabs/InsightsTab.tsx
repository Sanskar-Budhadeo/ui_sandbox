import React from 'react';
import { Card } from '@/components/ui/card';
import { Sparkles } from 'lucide-react';

export const InsightsTab: React.FC<{ metrics: any; rx: any; doctorName?: string }> = ({ metrics, rx, doctorName }) => {
  if (!metrics) return null;
  const insights: string[] = [];
  const noShowRate = metrics.total ? (metrics.noShow / metrics.total) * 100 : 0;
  if (noShowRate > 15) insights.push(`High no-show rate of ${noShowRate.toFixed(0)}% — consider sending reminder messages 24h before.`);
  if (metrics.onTimePct < 70 && metrics.completed > 5) insights.push(`On-time start rate is ${metrics.onTimePct}% — review buffer time between appointments.`);
  if (metrics.avgDuration > 45) insights.push(`Average consult duration of ${metrics.avgDuration}m is above typical 30–40m — consider longer slot defaults.`);
  if (metrics.uniquePatients && metrics.followup / metrics.uniquePatients < 0.3) insights.push('Low follow-up rate — opportunity to set up automated recall campaigns.');
  if (rx?.avgPerRx && Number(rx.avgPerRx) > 5) insights.push(`Average ${rx.avgPerRx} medicines per Rx — review for polypharmacy.`);
  if (!insights.length) insights.push(`${doctorName || 'Doctor'} is performing within healthy ranges across no-show, on-time, and prescribing metrics.`);

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="w-5 h-5 text-primary" />
        <h3 className="font-semibold">Optimization Suggestions</h3>
      </div>
      <ul className="space-y-3">
        {insights.map((i, idx) => (
          <li key={idx} className="flex gap-3 text-sm">
            <span className="text-primary font-bold">{idx + 1}.</span>
            <span>{i}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
};
