import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';
import { ClipboardList, Search, Loader2, Eye, Lock } from 'lucide-react';

/**
 * Read-only case sheet viewer for clinical support staff.
 *
 * Nurses, therapists, paramedics and technicians need the doctor's notes to
 * prepare a room or a machine, but must never edit them — this screen is view
 * only, with no save path anywhere in it.
 */

interface Sheet {
  id: string;
  patient_id: string;
  doctor_id: string | null;
  visit_date: string | null;
  created_at: string;
  status: string | null;
  chief_complaint: string | null;
  primary_diagnosis: string | null;
  history_of_present_illness: string | null;
  skin_examination: string | null;
  severity_assessment: string | null;
  treatment_plan: string | null;
  follow_up_instructions: string | null;
  patient?: { full_name: string | null; phone: string | null } | null;
  doctor?: { full_name: string | null } | null;
}

const Field: React.FC<{ label: string; value?: string | null }> = ({ label, value }) => {
  if (!value) return null;
  return (
    <div className="space-y-1">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-sm whitespace-pre-wrap">{value}</p>
    </div>
  );
};

export const CaseSheetViewer: React.FC = () => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [search, setSearch] = useState('');
  const [range, setRange] = useState<'today' | 'week' | 'all'>('today');
  const [open, setOpen] = useState<Sheet | null>(null);

  const since = useMemo(() => {
    const d = new Date();
    if (range === 'today') d.setHours(0, 0, 0, 0);
    else if (range === 'week') d.setDate(d.getDate() - 7);
    else return null;
    return d.toISOString();
  }, [range]);

  const { data: sheets = [], isLoading } = useQuery({
    queryKey: ['staff-case-sheets', clinicId, since],
    enabled: !!clinicId,
    queryFn: async () => {
      let q = supabase
        .from('derma_case_sheets')
        .select(`
          id, patient_id, doctor_id, visit_date, created_at, status,
          chief_complaint, primary_diagnosis, history_of_present_illness,
          skin_examination, severity_assessment, treatment_plan,
          follow_up_instructions,
          patient:profiles!patient_id (full_name, phone),
          doctor:profiles!doctor_id (full_name)
        `)
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false })
        .limit(200);
      if (since) q = q.gte('created_at', since);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as Sheet[];
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sheets;
    return sheets.filter((s) =>
      (s.patient?.full_name || '').toLowerCase().includes(q) ||
      (s.primary_diagnosis || '').toLowerCase().includes(q) ||
      (s.chief_complaint || '').toLowerCase().includes(q)
    );
  }, [sheets, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">
          <ClipboardList className="h-6 w-6 text-primary" /> Case Sheets
        </h1>
        <p className="text-sm text-muted-foreground flex items-center gap-1">
          <Lock className="h-3.5 w-3.5" /> View only — the doctor's notes cannot be edited here.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">{filtered.length} case sheet{filtered.length === 1 ? '' : 's'}</CardTitle>
          <div className="flex flex-wrap items-center gap-3">
            <Tabs value={range} onValueChange={(v) => setRange(v as typeof range)}>
              <TabsList>
                <TabsTrigger value="today">Today</TabsTrigger>
                <TabsTrigger value="week">7 days</TabsTrigger>
                <TabsTrigger value="all">All</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Patient, complaint or diagnosis"
                className="h-10 pl-8 w-64"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading case sheets…
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">No case sheets for this period.</div>
          ) : (
            filtered.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium truncate">{s.patient?.full_name || 'Unknown patient'}</p>
                    {s.status && <Badge variant="outline" className="capitalize">{s.status}</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(s.visit_date || s.created_at), 'd MMM yyyy, h:mm a')}
                    {s.doctor?.full_name ? ` · Dr. ${s.doctor.full_name}` : ''}
                  </p>
                  <p className="text-sm text-muted-foreground line-clamp-1">
                    {s.primary_diagnosis || s.chief_complaint || 'No diagnosis recorded'}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setOpen(s)}>
                  <Eye className="h-4 w-4 mr-2" /> View
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {open?.patient?.full_name || 'Case sheet'}
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                {open && format(new Date(open.visit_date || open.created_at), 'd MMM yyyy')}
              </span>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Field label="Chief complaint" value={open?.chief_complaint} />
            <Field label="History of present illness" value={open?.history_of_present_illness} />
            <Field label="Examination" value={open?.skin_examination} />
            <Field label="Severity" value={open?.severity_assessment} />
            <Field label="Diagnosis" value={open?.primary_diagnosis} />
            <Field label="Treatment plan" value={open?.treatment_plan} />
            <Field label="Follow-up" value={open?.follow_up_instructions} />
            <p className="text-xs text-muted-foreground flex items-center gap-1 border-t border-border pt-3">
              <Lock className="h-3 w-3" /> Read-only copy for clinical support staff.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CaseSheetViewer;
