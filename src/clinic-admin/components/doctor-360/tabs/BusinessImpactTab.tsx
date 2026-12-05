import React from 'react';
import { Card } from '@/components/ui/card';

export const BusinessImpactTab: React.FC<{ metrics: any }> = ({ metrics }) => {
  if (!metrics) return null;
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <Card className="p-4">
        <p className="text-xs text-muted-foreground uppercase">Revenue</p>
        <p className="text-3xl font-bold mt-1">₹{metrics.revenue.toLocaleString()}</p>
      </Card>
      <Card className="p-4">
        <p className="text-xs text-muted-foreground uppercase">Avg Ticket</p>
        <p className="text-3xl font-bold mt-1">₹{metrics.avgTicket.toLocaleString()}</p>
      </Card>
      <Card className="p-4">
        <p className="text-xs text-muted-foreground uppercase">Revenue / Patient</p>
        <p className="text-3xl font-bold mt-1">₹{metrics.uniquePatients ? Math.round(metrics.revenue / metrics.uniquePatients).toLocaleString() : 0}</p>
      </Card>
    </div>
  );
};
