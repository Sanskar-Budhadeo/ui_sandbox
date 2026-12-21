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
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  Loader2,
  Lock,
  Printer,
  RefreshCw,
  Search,
  Stethoscope,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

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
    <div className="rounded-xl border border-border/70 bg-muted/20 p-3.5 space-y-1">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
        {label}
      </p>
      <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{value}</p>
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

  const { data: sheets = [], isLoading, refetch, isFetching } = useQuery({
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
    return sheets.filter(
      (s) =>
        (s.patient?.full_name || '').toLowerCase().includes(q) ||
        (s.primary_diagnosis || '').toLowerCase().includes(q) ||
        (s.chief_complaint || '').toLowerCase().includes(q),
    );
  }, [sheets, search]);

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10">
      {/* Emerald Noir Header */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] border border-emerald-500/20 p-5 sm:p-6 shadow-xl">
        <div className="pointer-events-none absolute -top-12 -right-10 h-44 w-44 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              <Lock className="h-3 w-3" />
              Read-Only Clinical Support View
            </div>
            <h1 className="sr-only">Case Sheets Directory</h1>
            <h2 className="text-xl sm:text-2xl font-semibold text-white flex items-center gap-2.5">
              <ClipboardList className="h-6 w-6 text-emerald-400 shrink-0" />
              <span>Case Sheets Directory</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/65 max-w-2xl">
              Review doctor consultation notes, treatment plans, and room preparation instructions — locked against editing.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="min-h-[48px] lg:min-h-[38px] px-4 rounded-xl border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 hover:text-emerald-200 text-xs sm:text-sm shrink-0"
          >
            <RefreshCw className={cn('h-4 w-4 mr-2', isFetching && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </section>

      <Card className="rounded-2xl border-border/80 bg-card shadow-xs">
        <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-border/60 pb-4">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Stethoscope className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              {filtered.length} case sheet{filtered.length === 1 ? '' : 's'}
            </span>
          </CardTitle>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <Tabs value={range} onValueChange={(v) => setRange(v as typeof range)}>
              <TabsList className="grid grid-cols-3 w-full sm:w-auto min-h-[48px] lg:min-h-[40px] p-1">
                <TabsTrigger value="today" className="min-h-[40px] lg:min-h-[32px] px-3.5 text-xs">
                  Today
                </TabsTrigger>
                <TabsTrigger value="week" className="min-h-[40px] lg:min-h-[32px] px-3.5 text-xs">
                  7 days
                </TabsTrigger>
                <TabsTrigger value="all" className="min-h-[40px] lg:min-h-[32px] px-3.5 text-xs">
                  All
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="relative flex-1 sm:w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Patient, complaint or diagnosis..."
                className="min-h-[48px] lg:min-h-[40px] pl-9 pr-9 rounded-xl text-sm bg-background"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-14 text-muted-foreground text-sm">
              <Loader2 className="h-5 w-5 animate-spin mr-2 text-emerald-600" />
              Loading case sheets…
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-14 text-center text-muted-foreground border border-dashed rounded-2xl">
              <ClipboardList className="h-9 w-9 mx-auto mb-2 text-muted-foreground/50" />
              <p className="text-sm font-medium text-foreground">No case sheets for this period</p>
              <p className="text-xs mt-1">Try switching to 7 days or All, or clearing your search.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((s) => {
                const isSigned = s.status === 'signed' || s.status === 'completed';
                return (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-background p-4 hover:border-emerald-500/45 transition-colors"
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-foreground truncate">
                            {s.patient?.full_name || 'Unknown patient'}
                          </p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5 tabular-nums">
                            <Calendar className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="truncate">
                              {format(new Date(s.visit_date || s.created_at), 'd MMM yyyy, h:mm a')}
                              {s.doctor?.full_name ? ` · Dr. ${s.doctor.full_name}` : ''}
                            </span>
                          </p>
                        </div>
                        {s.status && (
                          <Badge
                            variant="outline"
                            className={cn(
                              'capitalize text-[11px] shrink-0 gap-1',
                              isSigned
                                ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:text-emerald-300'
                                : 'bg-amber-500/10 text-amber-700 border-amber-500/30 dark:text-amber-300',
                            )}
                          >
                            {isSigned ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <Clock className="h-3 w-3" />
                            )}
                            {s.status.replace(/_/g, ' ')}
                          </Badge>
                        )}
                      </div>

                      <div className="rounded-xl bg-muted/30 px-3 py-2 text-xs text-foreground/85 line-clamp-2">
                        {s.primary_diagnosis || s.chief_complaint || 'No diagnosis recorded'}
                      </div>
                    </div>

                    <Button
                      type="button"
                      onClick={() => setOpen(s)}
                      className="w-full min-h-[48px] bg-[#0a0a0a] hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl"
                    >
                      <Eye className="h-4 w-4 mr-2 text-emerald-400" />
                      View Clinical Notes
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-2xl max-h-[88vh] flex flex-col p-0 overflow-hidden">
          <DialogHeader className="px-5 py-4 bg-[#0a0a0a] text-white border-b border-emerald-500/20 shrink-0">
            <DialogTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
              <span>{open?.patient?.full_name || 'Case sheet'}</span>
              <span className="text-xs font-normal text-emerald-400 tabular-nums">
                {open && format(new Date(open.visit_date || open.created_at), 'd MMM yyyy')}
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            <Field label="Chief complaint" value={open?.chief_complaint} />
            <Field label="History of present illness" value={open?.history_of_present_illness} />
            <Field label="Examination" value={open?.skin_examination} />
            <Field label="Severity" value={open?.severity_assessment} />
            <Field label="Diagnosis" value={open?.primary_diagnosis} />
            <Field label="Treatment plan" value={open?.treatment_plan} />
            <Field label="Follow-up" value={open?.follow_up_instructions} />
          </div>

          <div className="px-5 py-3 border-t border-border bg-muted/30 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-emerald-600" />
              Read-only copy for clinical support staff.
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => window.print()}
                className="min-h-[48px] lg:min-h-[38px] px-4 rounded-xl text-xs"
              >
                <Printer className="h-4 w-4 mr-1.5" />
                Print
              </Button>
              <Button
                type="button"
                onClick={() => setOpen(null)}
                className="min-h-[48px] lg:min-h-[38px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
              >
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CaseSheetViewer;
