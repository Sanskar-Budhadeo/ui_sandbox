import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { patientCaseSheetBase } from '@/lib/patientProfilePath';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { format } from 'date-fns';
import {
  ChevronRight,
  ChevronDown,
  FileText,
  Plus,
  Upload,
  Loader2,
  ClipboardCheck,
  Stethoscope,
  Calendar,
  History,
  CheckCircle2,
  Clock,
  Pill,
  Syringe,
  FlaskConical,
  Search,
  ArrowUpRight,
} from 'lucide-react';
import { useClinic } from '@/hooks/useClinic';
import HistoricalImportUploadDialog from '@/components/patient-profile/HistoricalImportUploadDialog';
import HistoricalImportReviewDialog from '@/components/patient-profile/HistoricalImportReviewDialog';
import CaseSheetHistoryDialog from '@/components/patient-profile/CaseSheetHistoryDialog';
import { fetchPatientCaseSheetEvents, type CaseSheetEventRow } from '@/doctor/lib/caseSheetEvents';

interface Props {
  patientId: string;
  appointmentId?: string | null;
}

const DermaSheetsTab: React.FC<Props> = ({ patientId, appointmentId }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const caseSheetBase = patientCaseSheetBase(pathname);
  const { clinic } = useClinic();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [reviewJobId, setReviewJobId] = useState<string | null>(null);
  const [importsOpen, setImportsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'historical' | 'consultation'>('all');
  const [historySheet, setHistorySheet] = useState<{ id: string; label: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['patient-dermasheets', patientId, clinic?.id],
    enabled: !!clinic?.id,
    queryFn: async () => {
      if (!clinic?.id) return [];
      const { data, error } = await supabase
        .from('derma_case_sheets')
        .select(`
          id,
          created_at,
          visit_date,
          visit_type,
          status,
          case_sheet_number,
          source,
          chief_complaint,
          primary_diagnosis,
          differential_diagnoses,
          history_of_present_illness,
          skin_examination,
          severity_assessment,
          treatment_plan,
          procedures_planned,
          medications_prescribed,
          investigations_ordered,
          token_id,
          signed_at,
          updated_at
        `)
        .eq('patient_id', patientId)
        .eq('clinic_id', clinic.id)
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Error loading dermasheets:', error);
        return [];
      }
      return data || [];
    },
  });

  const { data: jobs = [], refetch: refetchJobs } = useQuery({
    queryKey: ['historical-import-jobs', patientId, clinic?.id],
    enabled: !!clinic?.id,
    refetchInterval: 20_000,
    queryFn: async () => {
      if (!clinic?.id) return [];
      const { data } = await supabase
        .from('historical_import_jobs')
        .select('id, status, total_documents, processed_documents, sheets_extracted, error_message, created_at')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinic.id)
        .order('created_at', { ascending: false })
        .limit(5);
      return data || [];
    },
  });

  const { data: events = [] } = useQuery({
    queryKey: ['patient-case-sheet-events', patientId, clinic?.id],
    enabled: !!clinic?.id,
    queryFn: () => fetchPatientCaseSheetEvents(patientId, clinic?.id),
  });

  const activityBySheet = useMemo(() => {
    const map = new Map<string, { lastSaved?: string; lastSigned?: string; lastViewed?: string; count: number }>();
    (events as CaseSheetEventRow[]).forEach((ev) => {
      const entry = map.get(ev.case_sheet_id) || { count: 0 };
      entry.count += 1;
      if ((ev.event_type === 'saved' || ev.event_type === 'created') && !entry.lastSaved) entry.lastSaved = ev.created_at;
      if (ev.event_type === 'signed' && !entry.lastSigned) entry.lastSigned = ev.created_at;
      if (ev.event_type === 'viewed' && !entry.lastViewed) entry.lastViewed = ev.created_at;
      map.set(ev.case_sheet_id, entry);
    });
    return map;
  }, [events]);

  const openSheet = (sheetId: string) => {
    navigate(
      `${caseSheetBase}/${patientId}?caseSheetId=${sheetId}&sheetId=${sheetId}${
        appointmentId ? `&appointmentId=${appointmentId}` : ''
      }`,
    );
  };

  const openNewSheet = () => {
    navigate(`${caseSheetBase}/${patientId}${appointmentId ? `?appointmentId=${appointmentId}` : ''}`);
  };

  const sheets = useMemo(() => data || [], [data]);
  const pendingReview = jobs.filter((j: any) => j.status === 'ready_for_review').length;

  const filteredSheets = useMemo(() => {
    return sheets.filter((sheet: any) => {
      if (sourceFilter === 'historical' && sheet.source !== 'historical_import') return false;
      if (sourceFilter === 'consultation' && sheet.source === 'historical_import') return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        sheet.chief_complaint?.toLowerCase().includes(q) ||
        sheet.primary_diagnosis?.toLowerCase().includes(q) ||
        sheet.history_of_present_illness?.toLowerCase().includes(q) ||
        sheet.skin_examination?.toLowerCase().includes(q) ||
        sheet.treatment_plan?.toLowerCase().includes(q)
      );
    });
  }, [sheets, searchQuery, sourceFilter]);

  return (
    <div className="w-full max-w-full space-y-5">
      {/* Emerald Noir Header */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] border border-emerald-500/20 p-4 sm:p-5 text-white shadow-lg">
        <div className="pointer-events-none absolute -top-12 -right-10 h-40 w-40 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg font-semibold tracking-tight text-white">
                DermaSheets &amp; Consultations
              </h2>
              <Badge
                variant="outline"
                className="font-semibold text-xs bg-emerald-500/15 text-emerald-300 border-emerald-500/35 tabular-nums"
              >
                {sheets.length}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-white/65">
              Clinical SOAP case sheets, examination records, and historical paper imports.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap shrink-0">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setUploadOpen(true)}
              className="min-h-[48px] lg:min-h-[38px] px-4 gap-2 text-xs font-medium border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white rounded-xl"
            >
              <Upload className="h-3.5 w-3.5 text-emerald-400" />
              <span>Import Historical</span>
            </Button>
            <Button
              size="sm"
              onClick={openNewSheet}
              className="min-h-[48px] lg:min-h-[38px] px-4 gap-2 text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#0a0a0a] rounded-xl shadow-xs"
            >
              <Plus className="h-4 w-4" />
              <span>New DermaSheet</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Latest Consultation Highlight */}
      {sheets[0] && (() => {
        const s: any = sheets[0];
        const when = s.visit_date || s.created_at;
        return (
          <div className="rounded-2xl border border-emerald-500/30 border-l-4 border-l-emerald-500 bg-card p-4 sm:p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Latest Consultation
                  </span>
                  {when && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      · {format(new Date(when), 'dd MMM yyyy')}
                    </span>
                  )}
                  {s.status && (
                    <Badge
                      variant="outline"
                      className="text-[10px] capitalize font-medium border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                    >
                      {String(s.status).replace(/_/g, ' ')}
                    </Badge>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 text-sm">
                  <p className="text-foreground truncate">
                    <span className="text-muted-foreground">Complaint: </span>
                    <span className="font-medium">{s.chief_complaint || '—'}</span>
                  </p>
                  <p className="text-foreground truncate">
                    <span className="text-muted-foreground">Diagnosis: </span>
                    <span className="font-medium">{s.primary_diagnosis || '—'}</span>
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => openSheet(s.id)}
                className="shrink-0 min-h-[48px] lg:min-h-[36px] px-4 text-xs font-semibold bg-[#0a0a0a] hover:bg-emerald-700 text-white rounded-xl"
              >
                Open Case Sheet
                <ArrowUpRight className="h-3.5 w-3.5 ml-1.5 text-emerald-400" />
              </Button>
            </div>
          </div>
        );
      })()}

      {/* Filter & Search Bar */}
      {sheets.length > 1 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search diagnosis, complaint, plan..."
              className="pl-9 min-h-[44px] lg:min-h-[38px] text-xs bg-card border-border/80 rounded-xl"
            />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {([
              { key: 'all', label: `All (${sheets.length})` },
              {
                key: 'consultation',
                label: `Consultations (${sheets.filter((s: any) => s.source !== 'historical_import').length})`,
              },
              {
                key: 'historical',
                label: `Historical (${sheets.filter((s: any) => s.source === 'historical_import').length})`,
              },
            ] as const).map((item) => {
              const active = sourceFilter === item.key;
              return (
                <Button
                  key={item.key}
                  size="sm"
                  variant={active ? 'secondary' : 'ghost'}
                  className={
                    active
                      ? 'min-h-[44px] lg:min-h-[34px] text-xs px-3.5 font-semibold bg-[#0a0a0a] text-emerald-400 border border-emerald-500/35 rounded-xl'
                      : 'min-h-[44px] lg:min-h-[34px] text-xs px-3.5 text-muted-foreground hover:text-foreground rounded-xl'
                  }
                  onClick={() => setSourceFilter(item.key)}
                >
                  {item.label}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {/* Historical Imports Strip */}
      {jobs.length > 0 && (
        <Collapsible open={importsOpen} onOpenChange={setImportsOpen}>
          <Card className="overflow-hidden border border-border/80 rounded-xl shadow-none">
            <CollapsibleTrigger className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/40 transition-colors">
              <div className="flex items-center gap-2 min-w-0">
                <Upload className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm font-medium text-foreground">Historical import processing</span>
                <Badge variant="secondary" className="font-normal text-xs">
                  {jobs.length}
                </Badge>
                {pendingReview > 0 && (
                  <Badge className="font-medium text-xs bg-amber-500 text-white">
                    {pendingReview} to review
                  </Badge>
                )}
              </div>
              {importsOpen ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              )}
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="divide-y divide-border border-t border-border">
                {jobs.map((job: any) => (
                  <div
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-muted/20"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground flex items-center gap-2 flex-wrap">
                        {format(new Date(job.created_at), 'dd MMM yyyy, HH:mm')}
                        <Badge variant="outline" className="text-[11px] font-normal capitalize">
                          {String(job.status).replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 break-words">
                        {job.status === 'ready_for_review'
                          ? `${job.sheets_extracted ?? 0} case sheet(s) extracted and awaiting review`
                          : job.status === 'failed' || job.status === 'paused'
                            ? job.error_message || 'Extraction stopped'
                            : `${job.processed_documents ?? 0}/${job.total_documents ?? 0} documents processed`}
                      </p>
                    </div>
                    {job.status === 'ready_for_review' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setReviewJobId(job.id)}
                        className="h-8 text-xs"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5 mr-1.5" /> Review &amp; Import
                      </Button>
                    ) : ['queued', 'running'].includes(job.status) ? (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setReviewJobId(job.id)}
                        className="h-8 text-xs"
                      >
                        View Details
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      <HistoricalImportUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        patientId={patientId}
        clinicId={clinic?.id ?? null}
        onSubmitted={() => refetchJobs()}
      />
      <HistoricalImportReviewDialog
        open={!!reviewJobId}
        onOpenChange={(o) => !o && setReviewJobId(null)}
        jobId={reviewJobId}
        patientId={patientId}
      />

      {/* Sheets List or Empty State */}
      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-16 justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-700" /> Loading DermaSheets...
        </div>
      ) : filteredSheets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/90 bg-card px-6 py-14 text-center">
          <div className="mx-auto mb-4 h-12 w-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-center">
            <Stethoscope className="h-6 w-6 text-emerald-700 dark:text-emerald-400" />
          </div>
          <h3 className="text-base font-semibold text-foreground">
            {searchQuery ? 'No matching case sheets' : 'No DermaSheets recorded yet'}
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto mt-1.5 mb-6">
            {searchQuery
              ? 'Try adjusting your search terms or switching the source filter.'
              : 'Start a structured clinical SOAP case sheet for this patient, or import scanned paper records.'}
          </p>
          {!searchQuery && (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button
                size="sm"
                onClick={openNewSheet}
                className="min-h-[48px] lg:min-h-[38px] px-4 gap-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
              >
                <Plus className="h-3.5 w-3.5" />
                New DermaSheet
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setUploadOpen(true)}
                className="min-h-[48px] lg:min-h-[38px] px-4 gap-2 text-xs font-medium border-border/80 rounded-xl"
              >
                <Upload className="h-3.5 w-3.5 text-muted-foreground" />
                Import Historical
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-3 w-full">
          {filteredSheets.map((sheet: any) => {
            const isHistorical = sheet.source === 'historical_import';
            const isSigned = sheet.status === 'signed';
            const medsCount = Array.isArray(sheet.medications_prescribed)
              ? sheet.medications_prescribed.length
              : 0;
            const procsCount = Array.isArray(sheet.procedures_planned)
              ? sheet.procedures_planned.length
              : 0;
            const labsCount = Array.isArray(sheet.investigations_ordered)
              ? sheet.investigations_ordered.length
              : 0;
            const diffDx: string[] = Array.isArray(sheet.differential_diagnoses)
              ? sheet.differential_diagnoses
              : [];
            const activity = activityBySheet.get(sheet.id);

            return (
              <Card
                key={sheet.id}
                role="button"
                tabIndex={0}
                onClick={() => openSheet(sheet.id)}
                onKeyDown={(e) => e.key === 'Enter' && openSheet(sheet.id)}
                className="group flex flex-col justify-between border border-border/80 bg-card hover:border-emerald-600/50 hover:shadow-sm transition-all duration-150 cursor-pointer rounded-xl p-5"
              >
                <div>
                  {/* Card Top Bar */}
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/60">
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground text-sm tabular-nums">
                        <Calendar className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                        {format(new Date(sheet.visit_date || sheet.created_at), 'dd MMM yyyy')}
                      </span>
                      {sheet.token_id && (
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                          Visit linked
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isHistorical ? (
                        <Badge
                          variant="outline"
                          className="bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 text-[11px] font-medium gap-1"
                        >
                          <History className="h-3 w-3" /> Historical
                        </Badge>
                      ) : isSigned ? (
                        <Badge
                          variant="outline"
                          className="bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 text-[11px] font-medium gap-1"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Signed
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="bg-muted/50 text-muted-foreground border-border/80 text-[11px] font-medium gap-1 capitalize"
                        >
                          <Clock className="h-3 w-3" />
                          {sheet.status ? String(sheet.status).replace(/_/g, ' ') : 'Draft'}
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Chief Complaint & Diagnosis */}
                  <div className="pt-3.5 space-y-2.5">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground block mb-0.5">
                        Chief Complaint
                      </span>
                      <p className="text-sm font-semibold text-foreground leading-snug line-clamp-2">
                        {sheet.chief_complaint || 'General Dermatological Consultation'}
                      </p>
                    </div>

                    {sheet.primary_diagnosis && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-900 border border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60">
                          <Stethoscope className="h-3 w-3 shrink-0 text-emerald-700 dark:text-emerald-400" />
                          <span className="truncate max-w-[220px]">{sheet.primary_diagnosis}</span>
                        </span>
                        {diffDx.slice(0, 2).map((dx, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center px-2 py-0.5 rounded text-[11px] bg-muted text-muted-foreground"
                          >
                            {dx}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Clinical Findings Preview */}
                  {(sheet.history_of_present_illness ||
                    sheet.skin_examination ||
                    sheet.severity_assessment ||
                    sheet.treatment_plan) && (
                    <div className="mt-3.5 pt-3 border-t border-border/60 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {sheet.history_of_present_illness && (
                        <div>
                          <span className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground block">
                            History
                          </span>
                          <p className="text-foreground/85 line-clamp-2 mt-0.5">
                            {sheet.history_of_present_illness}
                          </p>
                        </div>
                      )}
                      {sheet.skin_examination && (
                        <div>
                          <span className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground block">
                            Examination
                          </span>
                          <p className="text-foreground/85 line-clamp-2 mt-0.5">
                            {sheet.skin_examination}
                          </p>
                        </div>
                      )}
                      {sheet.severity_assessment && (
                        <div>
                          <span className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground block">
                            Severity
                          </span>
                          <p className="text-foreground font-medium capitalize mt-0.5">
                            {sheet.severity_assessment}
                          </p>
                        </div>
                      )}
                      {sheet.treatment_plan && (
                        <div>
                          <span className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground block">
                            Treatment Plan
                          </span>
                          <p className="text-foreground/85 line-clamp-2 mt-0.5">
                            {sheet.treatment_plan}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Strip */}
                <div className="mt-4 pt-3 border-t border-border/60 space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-2 flex-wrap">
                      {medsCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground bg-muted/70 px-2 py-0.5 rounded">
                          <Pill className="h-3 w-3 text-emerald-700" /> {medsCount}{' '}
                          {medsCount === 1 ? 'Med' : 'Meds'}
                        </span>
                      )}
                      {procsCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground bg-muted/70 px-2 py-0.5 rounded">
                          <Syringe className="h-3 w-3 text-muted-foreground" /> {procsCount}{' '}
                          {procsCount === 1 ? 'Proc' : 'Procs'}
                        </span>
                      )}
                      {labsCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground bg-muted/70 px-2 py-0.5 rounded">
                          <FlaskConical className="h-3 w-3 text-muted-foreground" /> {labsCount}{' '}
                          {labsCount === 1 ? 'Lab' : 'Labs'}
                        </span>
                      )}
                      {!medsCount && !procsCount && !labsCount && (
                        <span className="text-[11px] text-muted-foreground">View SOAP notes</span>
                      )}
                    </div>
                    <span className="text-emerald-700 dark:text-emerald-400 font-medium text-xs inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      Open <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>

                  {/* Activity Trail */}
                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground pt-1">
                    <span className="truncate">
                      {(activity?.lastSaved || sheet.updated_at) &&
                        `Saved ${format(new Date(activity?.lastSaved || sheet.updated_at), 'dd MMM, HH:mm')}`}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-[11px] gap-1 shrink-0 text-muted-foreground hover:text-foreground"
                      onClick={(e) => {
                        e.stopPropagation();
                        setHistorySheet({
                          id: sheet.id,
                          label:
                            sheet.case_sheet_number ||
                            format(new Date(sheet.visit_date || sheet.created_at), 'dd MMM yyyy'),
                        });
                      }}
                    >
                      <History className="h-3 w-3" />
                      History{activity?.count ? ` (${activity.count})` : ''}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <CaseSheetHistoryDialog
        open={!!historySheet}
        onOpenChange={(o) => !o && setHistorySheet(null)}
        caseSheetId={historySheet?.id ?? null}
        sheetLabel={historySheet?.label}
      />
    </div>
  );
};

export default DermaSheetsTab;
