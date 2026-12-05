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
import { Pin as PinIcon } from 'lucide-react';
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
  Activity,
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

  // Save / sign / view activity across all of this patient's case sheets.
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
    navigate(`${caseSheetBase}/${patientId}?caseSheetId=${sheetId}&sheetId=${sheetId}${appointmentId ? `&appointmentId=${appointmentId}` : ''}`);
  };

  const sheets = data || [];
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
    <div className="w-full space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border border-border/70 rounded-xl p-4 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-foreground">
                DermaSheets & Consultations
              </h3>
              <Badge variant="secondary" className="font-medium text-xs">
                {sheets.length}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Clinical SOAP case sheets, historical paper imports, and examination records
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          <Button size="sm" variant="outline" onClick={() => setUploadOpen(true)} className="gap-1.5 h-9">
            <Upload className="h-4 w-4" />
            <span>Import historical</span>
          </Button>
          <Button
            size="sm"
            onClick={() => navigate(`${caseSheetBase}/${patientId}${appointmentId ? `?appointmentId=${appointmentId}` : ''}`)}
            className="gap-1.5 h-9"
          >
            <Plus className="h-4 w-4" />
            <span>New DermaSheet</span>
          </Button>
        </div>
      </div>

      {/* Pinned latest consultation */}
      {sheets[0] && (() => {
        const s: any = sheets[0];
        const when = s.visit_date || s.created_at;
        return (
          <Card className="p-4 border-primary/40 bg-accent/40">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <PinIcon className="h-4 w-4 text-primary" />
                  <span className="text-xs font-semibold uppercase tracking-wide text-primary">Latest consultation</span>
                  <span className="text-xs text-muted-foreground">{when ? format(new Date(when), 'dd MMM yyyy') : ''}</span>
                  {s.status && <Badge variant="outline" className="text-[10px] capitalize">{String(s.status).replace(/_/g, ' ')}</Badge>}
                </div>
                <p className="text-sm text-foreground">
                  <span className="text-muted-foreground">Complaint: </span>{s.chief_complaint || '—'}
                </p>
                <p className="text-sm text-foreground">
                  <span className="text-muted-foreground">Diagnosis: </span>{s.primary_diagnosis || '—'}
                </p>
              </div>
              <Button size="sm" onClick={() => openSheet(s.id)} className="shrink-0">Open full case sheet</Button>
            </div>
          </Card>
        );
      })()}

      {/* Filter and Search Bar (when multiple sheets exist) */}
      {sheets.length > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search diagnosis, complaint, plan..."
              className="pl-8 h-8 text-xs bg-background"
            />
          </div>
          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <Button
              size="sm"
              variant={sourceFilter === 'all' ? 'secondary' : 'ghost'}
              className="h-7 text-xs px-2.5"
              onClick={() => setSourceFilter('all')}
            >
              All ({sheets.length})
            </Button>
            <Button
              size="sm"
              variant={sourceFilter === 'historical' ? 'secondary' : 'ghost'}
              className="h-7 text-xs px-2.5"
              onClick={() => setSourceFilter('historical')}
            >
              Historical ({sheets.filter((s: any) => s.source === 'historical_import').length})
            </Button>
            <Button
              size="sm"
              variant={sourceFilter === 'consultation' ? 'secondary' : 'ghost'}
              className="h-7 text-xs px-2.5"
              onClick={() => setSourceFilter('consultation')}
            >
              Consultations ({sheets.filter((s: any) => s.source !== 'historical_import').length})
            </Button>
          </div>
        </div>
      )}

      {/* Historical imports strip */}
      {jobs.length > 0 && (
        <Collapsible open={importsOpen} onOpenChange={setImportsOpen}>
          <Card className="overflow-hidden border border-border/80">
            <CollapsibleTrigger className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-muted/50 transition-colors">
              <div className="flex items-center gap-2 min-w-0">
                <Upload className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm font-medium text-foreground">Historical import processing</span>
                <Badge variant="secondary" className="font-normal text-xs">{jobs.length}</Badge>
                {pendingReview > 0 && (
                  <Badge className="font-medium text-xs bg-amber-500 text-white">{pendingReview} to review</Badge>
                )}
              </div>
              {importsOpen
                ? <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                : <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />}
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="divide-y divide-border border-t border-border">
                {jobs.map((job: any) => (
                  <div key={job.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-muted/20">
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
                      <Button size="sm" variant="outline" onClick={() => setReviewJobId(job.id)} className="h-8 text-xs">
                        <ClipboardCheck className="h-3.5 w-3.5 mr-1.5" /> Review & Import
                      </Button>
                    ) : ['queued', 'running'].includes(job.status) ? (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setReviewJobId(job.id)} className="h-8 text-xs">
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

      {/* Sheets List */}
      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-16 justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-primary" /> Loading DermaSheets...
        </div>
      ) : filteredSheets.length === 0 ? (
        <Card className="p-12 text-center border-dashed">
          <FileText className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-40" />
          <p className="text-sm font-medium text-foreground mb-1">
            {searchQuery ? 'No case sheets match your search' : 'No case sheets recorded yet'}
          </p>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            {searchQuery ? 'Try clearing your search query or switching filters.' : 'Create a new consultation DermaSheet or import paper records.'}
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-2 2xl:grid-cols-3 w-full">
          {filteredSheets.map((sheet: any) => {
            const isHistorical = sheet.source === 'historical_import';
            const isSigned = sheet.status === 'signed';
            const medsCount = Array.isArray(sheet.medications_prescribed) ? sheet.medications_prescribed.length : 0;
            const procsCount = Array.isArray(sheet.procedures_planned) ? sheet.procedures_planned.length : 0;
            const labsCount = Array.isArray(sheet.investigations_ordered) ? sheet.investigations_ordered.length : 0;
            const diffDx: string[] = Array.isArray(sheet.differential_diagnoses) ? sheet.differential_diagnoses : [];
            const activity = activityBySheet.get(sheet.id);

            return (
              <Card
                key={sheet.id}
                role="button"
                tabIndex={0}
                onClick={() => openSheet(sheet.id)}
                onKeyDown={(e) => e.key === 'Enter' && openSheet(sheet.id)}
                className="group relative flex flex-col justify-between overflow-hidden border border-border/80 bg-card hover:border-primary/50 hover:shadow-md transition-all duration-200 cursor-pointer rounded-xl p-5"
              >
                <div>
                  {/* Top Bar: Date, Token, Status/Source */}
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/60">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground text-sm tabular-nums">
                        <Calendar className="h-3.5 w-3.5 text-primary" />
                        {format(new Date(sheet.visit_date || sheet.created_at), 'dd MMM yyyy')}
                      </span>
                      {sheet.token_id && (
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                          Linked to visit
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isHistorical ? (
                        <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-[11px] font-medium gap-1 py-0.5">
                          <History className="h-3 w-3" /> Historical
                        </Badge>
                      ) : isSigned ? (
                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[11px] font-medium gap-1 py-0.5">
                          <CheckCircle2 className="h-3 w-3" /> Signed
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-[11px] font-medium gap-1 py-0.5">
                          <Clock className="h-3 w-3" /> {sheet.status ? String(sheet.status).replace(/_/g, ' ') : 'Consultation'}
                        </Badge>
                      )}
                      <div className="h-6 w-6 rounded-full bg-muted/60 flex items-center justify-center text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition-colors ml-1">
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </div>
                    </div>
                  </div>

                  {/* Chief Complaint & Diagnosis */}
                  <div className="pt-3 space-y-2">
                    <div className="flex items-start gap-2">
                      <Activity className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground block mb-0.5">Chief Complaint</span>
                        <p className="text-sm font-semibold text-foreground leading-snug line-clamp-2">
                          {sheet.chief_complaint || 'General Dermatological Consultation'}
                        </p>
                      </div>
                    </div>

                    {sheet.primary_diagnosis && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                          <Stethoscope className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate max-w-[260px]">{sheet.primary_diagnosis}</span>
                        </span>
                        {diffDx.slice(0, 2).map((dx, i) => (
                          <span key={i} className="inline-flex items-center px-2 py-0.5 rounded text-[11px] bg-muted text-muted-foreground">
                            {dx}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Structured Clinical Findings Grid */}
                  {(sheet.history_of_present_illness || sheet.skin_examination || sheet.severity_assessment || sheet.treatment_plan) && (
                    <div className="mt-3.5 pt-3.5 border-t border-border/60 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {sheet.history_of_present_illness && (
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border/40">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground block mb-1">
                            History (HPI)
                          </span>
                          <p className="text-xs text-foreground/90 line-clamp-2 leading-relaxed">
                            {sheet.history_of_present_illness}
                          </p>
                        </div>
                      )}
                      {sheet.skin_examination && (
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border/40">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground block mb-1">
                            Examination
                          </span>
                          <p className="text-xs text-foreground/90 line-clamp-2 leading-relaxed">
                            {sheet.skin_examination}
                          </p>
                        </div>
                      )}
                      {sheet.severity_assessment && (
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border/40">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground block mb-1">
                            Severity
                          </span>
                          <span className="inline-block text-xs font-medium capitalize px-2 py-0.5 rounded bg-background border border-border text-foreground">
                            {sheet.severity_assessment}
                          </span>
                        </div>
                      )}
                      {sheet.treatment_plan && (
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border/40">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground block mb-1">
                            Treatment Plan
                          </span>
                          <p className="text-xs text-foreground/90 line-clamp-2 leading-relaxed">
                            {sheet.treatment_plan}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Strip */}
                <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
                  <div className="flex items-center gap-2 flex-wrap">
                    {medsCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground bg-muted px-2 py-0.5 rounded">
                        <Pill className="h-3 w-3 text-primary" /> {medsCount} {medsCount === 1 ? 'Med' : 'Meds'}
                      </span>
                    )}
                    {procsCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground bg-muted px-2 py-0.5 rounded">
                        <Syringe className="h-3 w-3 text-indigo-500" /> {procsCount} {procsCount === 1 ? 'Proc' : 'Procs'}
                      </span>
                    )}
                    {labsCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground bg-muted px-2 py-0.5 rounded">
                        <FlaskConical className="h-3 w-3 text-amber-500" /> {labsCount} {labsCount === 1 ? 'Lab' : 'Labs'}
                      </span>
                    )}
                    {!medsCount && !procsCount && !labsCount && (
                      <span className="text-[11px] text-muted-foreground">Click to view SOAP notes</span>
                    )}
                  </div>
                  <span className="text-primary font-medium text-xs flex items-center gap-0.5 group-hover:underline">
                    Open Case Sheet →
                  </span>
                </div>

                {/* Activity trail */}
                <div className="mt-2.5 pt-2.5 border-t border-dashed border-border/60 flex items-end justify-between gap-2">
                  <div className="text-[11px] text-muted-foreground space-y-0.5 min-w-0">
                    {(activity?.lastSaved || sheet.updated_at) && (
                      <div>
                        Last saved {format(new Date(activity?.lastSaved || sheet.updated_at), 'dd MMM yyyy, HH:mm')}
                      </div>
                    )}
                    {(activity?.lastSigned || sheet.signed_at) && (
                      <div className="text-emerald-600">
                        Signed {format(new Date(activity?.lastSigned || sheet.signed_at), 'dd MMM yyyy, HH:mm')}
                      </div>
                    )}
                    {activity?.lastViewed && (
                      <div>Last viewed {format(new Date(activity.lastViewed), 'dd MMM yyyy, HH:mm')}</div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[11px] gap-1 shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      setHistorySheet({
                        id: sheet.id,
                        label: sheet.case_sheet_number || format(new Date(sheet.visit_date || sheet.created_at), 'dd MMM yyyy'),
                      });
                    }}
                  >
                    <History className="h-3 w-3" />
                    History{activity?.count ? ` (${activity.count})` : ''}
                  </Button>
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

