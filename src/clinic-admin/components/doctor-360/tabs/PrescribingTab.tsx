import React from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const PrescribingTab: React.FC<{ rx: any }> = ({ rx }) => {
  if (!rx) return <p className="text-sm text-muted-foreground">No prescriptions yet.</p>;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Card className="p-4 md:col-span-2">
        <div className="flex gap-6">
          <div><p className="text-xs text-muted-foreground uppercase">Total Rx</p><p className="text-2xl font-bold">{rx.totalRx}</p></div>
          <div><p className="text-xs text-muted-foreground uppercase">Avg meds / Rx</p><p className="text-2xl font-bold">{rx.avgPerRx}</p></div>
        </div>
      </Card>
      <Card className="p-4">
        <h3 className="font-semibold mb-3">Top Medicines</h3>
        <div className="space-y-2">
          {rx.topMeds.length ? rx.topMeds.map((m: any) => (
            <div key={m.name} className="flex justify-between items-center text-sm">
              <span className="truncate">{m.name}</span>
              <Badge variant="secondary">{m.count}</Badge>
            </div>
          )) : <p className="text-sm text-muted-foreground">No data</p>}
        </div>
      </Card>
      <Card className="p-4">
        <h3 className="font-semibold mb-3">Top Diagnoses</h3>
        <div className="space-y-2">
          {rx.topDx.length ? rx.topDx.map((m: any) => (
            <div key={m.name} className="flex justify-between items-center text-sm">
              <span className="truncate">{m.name}</span>
              <Badge variant="secondary">{m.count}</Badge>
            </div>
          )) : <p className="text-sm text-muted-foreground">No data</p>}
        </div>
      </Card>
    </div>
  );
};
