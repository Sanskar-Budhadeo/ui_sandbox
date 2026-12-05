import React from 'react';
import { Card } from '@/components/ui/card';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export const PerformanceTab: React.FC<{ metrics: any }> = ({ metrics }) => {
  if (!metrics) return null;
  const data = metrics.trendArr || [];
  const funnel = [
    { stage: 'Booked', value: metrics.total },
    { stage: 'Checked-in', value: metrics.total - metrics.noShow - metrics.cancelled },
    { stage: 'Completed', value: metrics.completed },
  ];
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h3 className="font-semibold mb-3">Appointments per day</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card className="p-4">
        <h3 className="font-semibold mb-3">Conversion funnel</h3>
        <div className="space-y-2">
          {funnel.map(f => (
            <div key={f.stage}>
              <div className="flex justify-between text-sm mb-1"><span>{f.stage}</span><span className="font-bold">{f.value}</span></div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-primary" style={{ width: `${funnel[0].value ? (f.value/funnel[0].value)*100 : 0}%` }} />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
