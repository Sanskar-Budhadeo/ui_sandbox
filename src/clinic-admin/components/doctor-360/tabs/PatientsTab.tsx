import React from 'react';
import { Card } from '@/components/ui/card';

export const PatientsTab: React.FC<{ metrics: any; doctorId: string }> = ({ metrics }) => {
  if (!metrics) return null;
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <Card className="p-4">
        <p className="text-xs text-muted-foreground uppercase">Unique Patients</p>
        <p className="text-3xl font-bold mt-1">{metrics.uniquePatients}</p>
      </Card>
      <Card className="p-4">
        <p className="text-xs text-muted-foreground uppercase">New Visits</p>
        <p className="text-3xl font-bold mt-1 text-scoring-good">{metrics.newCount}</p>
      </Card>
      <Card className="p-4">
        <p className="text-xs text-muted-foreground uppercase">Follow-ups</p>
        <p className="text-3xl font-bold mt-1 text-category-medicine">{metrics.followup}</p>
      </Card>
      <Card className="p-4 md:col-span-3">
        <h3 className="font-semibold mb-3">Retention</h3>
        <p className="text-sm text-muted-foreground">
          {metrics.uniquePatients ? Math.round((metrics.followup / metrics.uniquePatients) * 100) : 0}% of patients returned within the period.
        </p>
      </Card>
    </div>
  );
};
