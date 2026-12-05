import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { Database, Users, FileText, Image, Activity, HardDrive } from 'lucide-react';

interface Props {
  clinicId: string;
}

export const DataStorageOverview: React.FC<Props> = ({ clinicId }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['data-storage-overview', clinicId],
    queryFn: async () => {
      // Single clinic-scoped RPC: avoids six unfiltered exact counts that each
      // had to walk the full RLS policy stack.
      const { data: rows, error } = await (supabase as any).rpc('get_clinic_storage_overview', {
        p_clinic_id: clinicId,
      });
      if (error) throw error;

      const row = (Array.isArray(rows) ? rows[0] : rows) || {};
      const patients = Number(row.patients) || 0;
      const scans = Number(row.scans) || 0;
      const invoices = Number(row.invoices) || 0;
      const analyses = Number(row.analyses) || 0;
      const appointments = Number(row.appointments) || 0;


      // Rough storage estimate (avg image ~500KB, avg record ~2KB)
      const imageStorageMB = Math.round((scans * 0.5) + (analyses * 1.5));
      const dataStorageMB = Math.round(((patients + invoices + appointments) * 0.002));
      const totalMB = imageStorageMB + dataStorageMB;

      return {
        patients,
        scans,
        invoices,
        analyses,
        appointments,
        imageStorageMB,
        dataStorageMB,
        totalMB,
      };
    },
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 flex items-center justify-center">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const storageCapGB = 8; // Supabase default storage cap
  const usagePct = Math.min((data.totalMB / (storageCapGB * 1024)) * 100, 100);

  const metrics = [
    { icon: Users, label: 'Active Patients', value: data.patients.toLocaleString(), color: 'text-primary', bg: 'bg-primary/10' },
    { icon: Image, label: 'Total Scans', value: data.scans.toLocaleString(), color: 'text-category-cosmetic', bg: 'bg-category-cosmetic/10' },
    { icon: Activity, label: 'AI Analyses', value: data.analyses.toLocaleString(), color: 'text-scoring-excellent', bg: 'bg-scoring-excellent/10' },
    { icon: FileText, label: 'Invoices', value: data.invoices.toLocaleString(), color: 'text-scoring-average', bg: 'bg-scoring-average/10' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Database className="w-5 h-5 text-primary" />
          Data & Storage
        </CardTitle>
        <CardDescription>Overview of your clinic's data volume and estimated storage usage</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Record Counts */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {metrics.map(m => (
            <div key={m.label} className="flex items-center gap-3 p-3 rounded-lg border border-border/50">
              <div className={cn('p-2 rounded-md', m.bg)}>
                <m.icon className={cn('w-4 h-4', m.color)} />
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">{m.label}</p>
                <p className={cn('text-lg font-semibold tabular-nums', m.color)}>{m.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Storage Estimate */}
        <div className="p-4 rounded-lg border border-border/50 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">Estimated Storage Usage</span>
            </div>
            <Badge variant="outline" className="text-xs tabular-nums">
              ~{data.totalMB >= 1024 ? `${(data.totalMB / 1024).toFixed(1)} GB` : `${data.totalMB} MB`} / {storageCapGB} GB
            </Badge>
          </div>
          <Progress value={usagePct} className="h-2" />
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span>Images & Scans: ~{data.imageStorageMB >= 1024 ? `${(data.imageStorageMB / 1024).toFixed(1)} GB` : `${data.imageStorageMB} MB`}</span>
            <span>Records: ~{data.dataStorageMB} MB</span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Storage estimates are approximate. Contact support if you need additional capacity.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
