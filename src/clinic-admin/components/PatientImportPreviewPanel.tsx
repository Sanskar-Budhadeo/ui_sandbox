/**
 * Preview panel shown alongside the Patient Import wizard: total clinic
 * patient count, how many were added/linked in the latest import session,
 * and a short table of the most recently added patients.
 */
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface Props {
  clinicId: string | null | undefined;
  /** Bumped after a completed import so the preview refetches. */
  refreshKey?: number;
  /** Number of patients added/linked in the most recently completed import (client-side). */
  lastImportCount?: number;
}

interface RecentPatientRow {
  clinicPatientId: string | null;
  name: string;
  phone: string | null;
  createdAt: string | null;
}

export function PatientImportPreviewPanel({ clinicId, refreshKey, lastImportCount }: Props) {
  const { data, isLoading } = useQuery({
    queryKey: ['patient-import-preview', clinicId, refreshKey],
    queryFn: async () => {
      const { count, error: countError } = await supabase
        .from('clinic_patient_relationships')
        .select('id', { count: 'exact', head: true })
        .eq('clinic_id', clinicId!)
        .is('deleted_at', null);
      if (countError) throw countError;

      const { data: recentRows, error: recentError } = await supabase
        .from('clinic_patient_relationships')
        .select('clinic_patient_id, created_at, patient:profiles!clinic_patient_relationships_patient_id_fkey(full_name, phone)')
        .eq('clinic_id', clinicId!)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(5);
      if (recentError) throw recentError;

      const recent: RecentPatientRow[] = (recentRows || []).map((r: any) => ({
        clinicPatientId: r.clinic_patient_id,
        name: r.patient?.full_name || 'Unnamed',
        phone: r.patient?.phone || null,
        createdAt: r.created_at,
      }));

      return { total: count || 0, recent };
    },
    enabled: !!clinicId,
  });

  if (!clinicId) return null;

  return (
    <Card className="card-minimal">
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-heading-sm flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Patients in this portal
            </CardTitle>
            <CardDescription>Live totals and the most recently added patients.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge className="bg-primary text-primary-foreground">
              {isLoading ? '…' : data?.total ?? 0} total patients
            </Badge>
            {typeof lastImportCount === 'number' && (
              <Badge variant="secondary">{lastImportCount} added in last import</Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Clinic Patient ID</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Added</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={4} className="text-body-sm text-muted-foreground text-center py-6">
                    Loading…
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && (data?.recent?.length ?? 0) === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-body-sm text-muted-foreground text-center py-6">
                    No patients added yet.
                  </TableCell>
                </TableRow>
              )}
              {data?.recent?.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="text-body-sm font-medium">{r.name}</TableCell>
                  <TableCell className="text-body-xs font-mono">
                    {r.clinicPatientId || <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="text-body-xs">{r.phone || '—'}</TableCell>
                  <TableCell className="text-body-xs text-muted-foreground">
                    {r.createdAt ? format(new Date(r.createdAt), 'dd MMM yyyy') : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <Link
          to="/clinic-admin/patients"
          className="inline-flex items-center gap-1 text-body-sm text-primary hover:underline"
        >
          View full patients list <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </CardContent>
    </Card>
  );
}

export default PatientImportPreviewPanel;
