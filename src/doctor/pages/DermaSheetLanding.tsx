import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  LayoutGrid,
  LayoutList,
  MapPin,
  Mic,
  Phone,
  Pill,
  Plus,
  RefreshCw,
  ScanFace,
  Search,
  Sparkles,
  Stethoscope,
  User,
  Users,
  X,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useBranchContext } from '@/contexts/BranchContext';
import { useDoctorHeaderActions } from '@/doctor/components/layout/DoctorLayout';
import { DermaSheetHeaderActions } from '@/doctor/components/DermaSheetHeaderActions';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';
import { cn } from '@/lib/utils';

interface CaseSheet {
  id: string;
  patient_id: string;
  patient_name: string;
  clinic_patient_id?: string | null;
  case_sheet_number?: string | null;
  chief_complaint: string | null;
  primary_diagnosis: string | null;
  severity_assessment?: string | null;
  visit_date?: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

interface Patient {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  clinic_patient_id?: string | null;
}

type StatusFilter = 'all' | 'draft' | 'in_progress' | 'completed';
type ViewMode = 'cards' | 'table';

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('') || 'P';

export default function DermaSheetLanding() {
  const navigate = useNavigate();
  const { user } = useDoctorAuth();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const { selectedBranchId } = useBranchContext();
  const scopeKey = `${clinicId || ''}:${selectedBranchId || 'all'}:${user?.id || ''}`;
  const activeScope = React.useRef(scopeKey);
  const loadVersion = React.useRef(0);
  activeScope.current = scopeKey;
  const { setActions, clearActions } = useDoctorHeaderActions();

  const [caseSheets, setCaseSheets] = useState<CaseSheet[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'recent' | 'patients'>('recent');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [page, setPage] = useState(1);
  const [patientPage, setPatientPage] = useState(1);
  const [quickLaunchOpen, setQuickLaunchOpen] = useState(false);
  const [quickLaunchTarget, setQuickLaunchTarget] = useState<{
    tab?: string;
    title: string;
    subtitle: string;
  }>({
    title: 'Start DermaSheet Consultation',
    subtitle: 'Pick a patient to launch their clinical workspace.',
  });
  const [quickLaunchSearch, setQuickLaunchSearch] = useState('');

  const pageSize = 24;
  const patientPageSize = 18;

  useEffect(() => {
    setActions(
      <DermaSheetHeaderActions
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />,
    );
    return () => clearActions();
  }, [searchTerm, activeTab, setActions, clearActions]);

  const loadData = React.useCallback(async () => {
    const version = ++loadVersion.current;
    const isCurrent = () => activeScope.current === scopeKey && loadVersion.current === version;
    setCaseSheets([]);
    setPatients([]);
    setLoadError(null);
    if (!user || !clinicId) {
      setLoading(false);
      return;
    }
    const scope = scopeKey;
    activeScope.current = scope;
    setLoading(true);
    try {
      let patientsQuery = supabase
        .from('clinic_patient_relationships')
        .select(
          'patient_id, clinic_patient_id, patient_code, patient:profiles!clinic_patient_relationships_patient_id_fkey(id, full_name, phone, email)',
        )
        .eq('clinic_id', clinicId)
        .eq('relationship_status', 'active')
        .is('deleted_at', null)
        .limit(100);
      if (selectedBranchId && selectedBranchId !== 'all') {
        patientsQuery = patientsQuery.eq('branch_id', selectedBranchId);
      }
      const { data: clinicPatients, error: patientError } = await patientsQuery;
      if (patientError) throw patientError;
      if (!isCurrent()) return;

      const mappedPatients: Patient[] = (clinicPatients || []).map((rel: any) => ({
        id: rel.patient?.id || rel.patient_id,
        full_name: rel.patient?.full_name || 'Unknown',
        phone: rel.patient?.phone || null,
        email: patientContactEmail(rel.patient?.email) || null,
        clinic_patient_id: rel.clinic_patient_id || rel.patient_code || null,
      }));
      setPatients(mappedPatients);

      const patientClinicIdMap = new Map<string, string>();
      mappedPatients.forEach((p) => {
        if (p.clinic_patient_id) patientClinicIdMap.set(p.id, p.clinic_patient_id);
      });

      // Case sheets have no branch column; selected-branch membership owns the patient list.
      if (selectedBranchId && selectedBranchId !== 'all' && !mappedPatients.length) return;

      let sheetsQuery = supabase
        .from('derma_case_sheets')
        .select(
          'id, patient_id, case_sheet_number, chief_complaint, primary_diagnosis, severity_assessment, visit_date, status, created_at, updated_at',
        )
        .eq('clinic_id', clinicId)
        .order('updated_at', { ascending: false })
        .limit(500);
      if (selectedBranchId && selectedBranchId !== 'all') {
        sheetsQuery = sheetsQuery.in(
          'patient_id',
          mappedPatients.map((p) => p.id),
        );
      }

      const sheetsResponse = await sheetsQuery;
      if (sheetsResponse.error) throw sheetsResponse.error;

      const patientIds = [...new Set((sheetsResponse.data || []).map((s: any) => s.patient_id))];
      const patientNamesMap = new Map<string, string>();

      if (patientIds.length > 0) {
        const { data: patientNames } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', patientIds);

        (patientNames || []).forEach((p: any) => {
          patientNamesMap.set(p.id, p.full_name);
        });
      }

      const mappedSheets: CaseSheet[] = (sheetsResponse.data || []).map((sheet: any) => ({
        id: sheet.id,
        patient_id: sheet.patient_id,
        patient_name: patientNamesMap.get(sheet.patient_id) || 'Unknown Patient',
        clinic_patient_id: patientClinicIdMap.get(sheet.patient_id) || null,
        case_sheet_number: sheet.case_sheet_number || null,
        chief_complaint: sheet.chief_complaint,
        primary_diagnosis: sheet.primary_diagnosis,
        severity_assessment: sheet.severity_assessment || null,
        visit_date: sheet.visit_date || null,
        status: sheet.status || 'draft',
        created_at: sheet.created_at,
        updated_at: sheet.updated_at,
      }));
      if (!isCurrent()) return;
      setCaseSheets(mappedSheets);
    } catch (error: any) {
      console.error('Error loading data:', error);
      if (isCurrent()) {
        setLoadError(error?.message || 'Unable to load DermaSheet records.');
      }
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [user, selectedBranchId, clinicId, scopeKey]);

  useEffect(() => {
    void loadData();
    return () => {
      activeScope.current = '';
      loadVersion.current += 1;
    };
  }, [loadData]);

  const matchesStatus = (status: string, filter: StatusFilter) => {
    if (filter === 'all') return true;
    if (filter === 'completed') return status === 'completed' || status === 'signed';
    if (filter === 'in_progress') return status === 'in_progress' || status === 'active';
    return status === 'draft';
  };

  const normalizedQuery = searchTerm.trim().toLowerCase();

  const filteredCaseSheets = useMemo(
    () =>
      caseSheets.filter(
        (sheet) =>
          matchesStatus(sheet.status, statusFilter) &&
          (!normalizedQuery ||
            sheet.patient_name.toLowerCase().includes(normalizedQuery) ||
            sheet.chief_complaint?.toLowerCase().includes(normalizedQuery) ||
            sheet.primary_diagnosis?.toLowerCase().includes(normalizedQuery) ||
            sheet.case_sheet_number?.toLowerCase().includes(normalizedQuery) ||
            sheet.clinic_patient_id?.toLowerCase().includes(normalizedQuery)),
      ),
    [caseSheets, statusFilter, normalizedQuery],
  );

  const statusCounts = useMemo(
    () => ({
      all: caseSheets.length,
      draft: caseSheets.filter((s) => s.status === 'draft').length,
      in_progress: caseSheets.filter((s) => s.status === 'in_progress' || s.status === 'active').length,
      completed: caseSheets.filter((s) => s.status === 'completed' || s.status === 'signed').length,
    }),
    [caseSheets],
  );

  const totalPages = Math.max(1, Math.ceil(filteredCaseSheets.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedCaseSheets = filteredCaseSheets.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const filteredPatients = useMemo(
    () =>
      patients.filter(
        (patient) =>
          !normalizedQuery ||
          patient.full_name.toLowerCase().includes(normalizedQuery) ||
          patient.phone?.includes(searchTerm.trim()) ||
          patient.email?.toLowerCase().includes(normalizedQuery) ||
          patient.clinic_patient_id?.toLowerCase().includes(normalizedQuery),
      ),
    [patients, normalizedQuery, searchTerm],
  );

  const patientTotalPages = Math.max(1, Math.ceil(filteredPatients.length / patientPageSize));
  const currentPatientPage = Math.min(patientPage, patientTotalPages);
  const pagedPatients = filteredPatients.slice(
    (currentPatientPage - 1) * patientPageSize,
    currentPatientPage * patientPageSize,
  );

  const quickLaunchPatients = useMemo(() => {
    const q = quickLaunchSearch.trim().toLowerCase();
    return patients
      .filter(
        (p) =>
          !q ||
          p.full_name.toLowerCase().includes(q) ||
          p.phone?.includes(quickLaunchSearch.trim()) ||
          p.clinic_patient_id?.toLowerCase().includes(q),
      )
      .slice(0, 20);
  }, [patients, quickLaunchSearch]);

  const handleOpenCaseSheet = (patientId: string, caseSheetId?: string, tab?: string) => {
    const params = new URLSearchParams();
    if (caseSheetId) params.set('caseSheetId', caseSheetId);
    if (tab) params.set('tab', tab);
    const qs = params.toString();
    navigate(`/doctor/case-sheet/${patientId}${qs ? `?${qs}` : ''}`);
  };

  const openQuickLauncher = (title: string, subtitle: string, tab?: string) => {
    setQuickLaunchTarget({ title, subtitle, tab });
    setQuickLaunchSearch('');
    setQuickLaunchOpen(true);
  };

  const getStatusBadge = (status: string) => {
    const config: Record<string, { label: string; className: string; icon: React.ReactNode }> = {
      draft: {
        label: 'Draft',
        className: 'bg-muted/70 text-muted-foreground border-border/80',
        icon: <FileText className="h-3 w-3" />,
      },
      active: {
        label: 'In Progress',
        className:
          'bg-amber-500/10 text-amber-700 border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300',
        icon: <Clock className="h-3 w-3" />,
      },
      in_progress: {
        label: 'In Progress',
        className:
          'bg-amber-500/10 text-amber-700 border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300',
        icon: <Clock className="h-3 w-3" />,
      },
      completed: {
        label: 'Signed',
        className:
          'bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300',
        icon: <CheckCircle2 className="h-3 w-3" />,
      },
      signed: {
        label: 'Signed',
        className:
          'bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300',
        icon: <CheckCircle2 className="h-3 w-3" />,
      },
    };
    const { label, className, icon } = config[status] || config.draft;
    return (
      <Badge variant="outline" className={cn('text-[11px] font-medium gap-1 shrink-0', className)}>
        {icon}
        {label}
      </Badge>
    );
  };

  const heroStats = [
    { key: 'all' as const, label: 'Total Sheets', value: statusCounts.all, icon: FileText },
    { key: 'in_progress' as const, label: 'In Progress', value: statusCounts.in_progress, icon: Clock },
    { key: 'draft' as const, label: 'Drafts', value: statusCounts.draft, icon: Sparkles },
    { key: 'completed' as const, label: 'Signed', value: statusCounts.completed, icon: CheckCircle2 },
  ];

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto space-y-5 py-2 animate-pulse">
        <div className="h-44 rounded-2xl bg-[#0a0a0a]/90 border border-emerald-500/20" />
        <div className="h-12 rounded-xl bg-muted" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-44 rounded-2xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-24 md:pb-8">
      {/* Emerald Noir Hero Command Banner */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] border border-emerald-500/20 p-5 sm:p-6 shadow-xl"
      >
        <div className="pointer-events-none absolute -top-16 -right-12 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl animate-pulse" />
        <div className="pointer-events-none absolute -bottom-20 left-1/4 h-40 w-40 rounded-full bg-emerald-500/10 blur-2xl" />

        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-emerald-400">
                DermaSheet Clinical EHR &amp; Scribe
              </p>
            </div>
            <h1 className="sr-only">DermaSheet Clinical EHR &amp; Scribe</h1>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
              Consultation <span className="text-emerald-400">Case Sheets</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/65 max-w-2xl">
              Launch SOAP documentation, Voice Scribe, Digital Twin lesion mapping, and instant Rx prescribing across desktop, iPad, and mobile.
            </p>
          </div>

          {/* Primary Actions — >=44px touch targets on tablet/mobile */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              onClick={() => setActiveTab('patients')}
              className="min-h-[44px] lg:min-h-[38px] px-4 bg-emerald-500 hover:bg-emerald-400 text-[#0a0a0a] font-semibold text-xs sm:text-sm rounded-xl shadow-sm"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              New Case Sheet
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                openQuickLauncher(
                  'Launch Voice Scribe & SOAP',
                  'Select a patient to open DermaSheet Clinical Notes & Voice Scribe.',
                  'notes',
                )
              }
              className="min-h-[44px] lg:min-h-[38px] px-3.5 border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 hover:text-emerald-200 text-xs sm:text-sm rounded-xl"
            >
              <Mic className="h-4 w-4 mr-1.5" />
              Voice Scribe
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                openQuickLauncher(
                  'Open Lesion Map / Digital Twin',
                  'Select a patient to open anatomical lesion mapping.',
                  'bodymap',
                )
              }
              className="min-h-[44px] lg:min-h-[38px] px-3.5 border-white/15 bg-white/5 text-white/85 hover:bg-white/10 hover:text-white text-xs sm:text-sm rounded-xl"
            >
              <MapPin className="h-4 w-4 mr-1.5 text-emerald-400" />
              Lesion Map
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/doctor/scan')}
              className="min-h-[44px] lg:min-h-[38px] px-3.5 border-white/15 bg-white/5 text-white/85 hover:bg-white/10 hover:text-white text-xs sm:text-sm rounded-xl"
            >
              <ScanFace className="h-4 w-4 mr-1.5 text-emerald-400" />
              Capture Scan
            </Button>
          </div>
        </div>

        {/* Interactive Emerald Noir KPI Strip */}
        <div className="relative mt-5 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {heroStats.map((stat) => {
            const Icon = stat.icon;
            const isSelected = activeTab === 'recent' && statusFilter === stat.key;
            return (
              <button
                key={stat.key}
                type="button"
                onClick={() => {
                  setActiveTab('recent');
                  setStatusFilter(stat.key);
                  setPage(1);
                }}
                className={cn(
                  'text-left rounded-xl border px-3.5 py-3 transition-all flex items-center gap-3 min-h-[56px]',
                  isSelected
                    ? 'bg-emerald-500/20 border-emerald-400/60 ring-1 ring-emerald-400/40'
                    : 'bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500/15 hover:border-emerald-500/35',
                )}
              >
                <div className="h-9 w-9 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <div className="text-xl font-bold leading-none text-white tabular-nums">
                    {stat.value}
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-white/65 truncate">
                    {stat.label}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </motion.section>

      {/* Toolbar: Mode Switcher, Inline Search, Status Filter & Desktop View Toggle */}
      <div className="rounded-2xl border border-border/70 bg-card p-3 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Primary Segment Tabs */}
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-muted/70 border border-border/60">
            <button
              type="button"
              onClick={() => setActiveTab('recent')}
              className={cn(
                'min-h-[40px] lg:min-h-[34px] px-3.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5',
                activeTab === 'recent'
                  ? 'bg-[#0a0a0a] text-emerald-400 shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>Recent Sheets ({caseSheets.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('patients')}
              className={cn(
                'min-h-[40px] lg:min-h-[34px] px-3.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5',
                activeTab === 'patients'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Select Patient ({patients.length})</span>
            </button>
          </div>

          {/* Search + Desktop View Toggle + Refresh */}
          <div className="flex items-center gap-2 flex-1 md:max-w-md lg:max-w-lg justify-end">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                  setPatientPage(1);
                }}
                placeholder={
                  activeTab === 'recent'
                    ? 'Search patient, complaint, diagnosis, sheet #...'
                    : 'Search patient name, phone, or clinic ID...'
                }
                className="pl-9 pr-8 h-11 lg:h-9 text-sm bg-background border-border/80 rounded-xl focus-visible:ring-emerald-500/30"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {activeTab === 'recent' && (
              <div className="hidden lg:flex items-center bg-muted/70 rounded-xl p-1 border border-border/60 shrink-0">
                <button
                  type="button"
                  title="Card View"
                  aria-label="Card View"
                  onClick={() => setViewMode('cards')}
                  className={cn(
                    'p-1.5 rounded-lg transition-colors',
                    viewMode === 'cards'
                      ? 'bg-[#0a0a0a] text-emerald-400 shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Table View"
                  aria-label="Table View"
                  onClick={() => setViewMode('table')}
                  className={cn(
                    'p-1.5 rounded-lg transition-colors',
                    viewMode === 'table'
                      ? 'bg-[#0a0a0a] text-emerald-400 shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <LayoutList className="h-4 w-4" />
                </button>
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => void loadData()}
              aria-label="Refresh case sheets"
              title="Refresh"
              className="h-11 w-11 lg:h-9 lg:w-9 rounded-xl border-border/80 shrink-0"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Status Filter Pills (Recent Case Sheets) */}
        {activeTab === 'recent' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/50">
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'in_progress', label: 'In Progress' },
                { key: 'draft', label: 'Draft' },
                { key: 'completed', label: 'Signed' },
              ] as const
            ).map(({ key, label }) => {
              const active = statusFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(key);
                    setPage(1);
                  }}
                  className={cn(
                    'min-h-[38px] lg:min-h-[30px] px-3 rounded-full text-xs font-medium transition-colors inline-flex items-center gap-1.5 border',
                    active
                      ? 'bg-emerald-500/15 text-emerald-800 border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700'
                      : 'bg-background text-muted-foreground border-border/70 hover:text-foreground hover:bg-muted/60',
                  )}
                >
                  <span>{label}</span>
                  <span className="text-[11px] opacity-75 tabular-nums">{statusCounts[key]}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Error Banner */}
      {loadError && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="text-sm text-destructive font-medium">{loadError}</div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            className="min-h-[40px] border-destructive/30 text-destructive hover:bg-destructive/10 shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            Retry
          </Button>
        </div>
      )}

      {/* Main Content Area */}
      {activeTab === 'recent' ? (
        filteredCaseSheets.length === 0 ? (
          <Card className="rounded-2xl border-dashed border-border/80 bg-card">
            <CardContent className="py-14 px-6 text-center space-y-4">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-[#0a0a0a] border border-emerald-500/30 flex items-center justify-center shadow-md">
                <Stethoscope className="h-6 w-6 text-emerald-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-foreground">
                  {searchTerm || statusFilter !== 'all'
                    ? 'No matching case sheets found'
                    : 'No case sheets yet'}
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                  {searchTerm || statusFilter !== 'all'
                    ? 'Try clearing filters or start a new clinical consultation for any active patient.'
                    : 'Select a patient to open a structured Emerald Noir DermaSheet with Voice Scribe and Lesion Mapping.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <Button
                  type="button"
                  onClick={() => setActiveTab('patients')}
                  className="min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-4 text-xs sm:text-sm"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  Create Case Sheet
                </Button>
                {(searchTerm || statusFilter !== 'all') && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setSearchTerm('');
                      setStatusFilter('all');
                    }}
                    className="min-h-[44px] rounded-xl px-4 text-xs sm:text-sm"
                  >
                    Reset Filters
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Desktop Table (ONLY on lg+ when table view selected — never breaks on mobile/tablet) */}
            {viewMode === 'table' && (
              <div className="hidden lg:block rounded-2xl border border-border/80 bg-card overflow-hidden shadow-xs">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#0a0a0a] hover:bg-[#0a0a0a] border-b border-emerald-500/20">
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                        Patient
                      </TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
                        Chief Complaint
                      </TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
                        Diagnosis
                      </TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
                        Status
                      </TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
                        Updated
                      </TableHead>
                      <TableHead className="text-right text-[11px] font-semibold uppercase tracking-wider text-white/75">
                        Quick Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pagedCaseSheets.map((sheet) => (
                      <TableRow
                        key={sheet.id}
                        className="cursor-pointer hover:bg-emerald-500/5 transition-colors"
                        onClick={() => handleOpenCaseSheet(sheet.patient_id, sheet.id)}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-8 w-8 rounded-full bg-[#0a0a0a] text-emerald-400 border border-emerald-500/30 flex items-center justify-center text-xs font-semibold shrink-0">
                              {getInitials(sheet.patient_name)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-foreground truncate max-w-[180px]">
                                {sheet.patient_name}
                              </div>
                              {(sheet.clinic_patient_id || sheet.case_sheet_number) && (
                                <div className="text-[11px] text-muted-foreground font-mono truncate">
                                  {sheet.case_sheet_number || sheet.clinic_patient_id}
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="max-w-[220px]">
                          <span className="line-clamp-1 text-sm text-foreground/90">
                            {sheet.chief_complaint || '—'}
                          </span>
                        </TableCell>
                        <TableCell className="max-w-[200px]">
                          {sheet.primary_diagnosis ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25 truncate max-w-[190px]">
                              {sheet.primary_diagnosis}
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </TableCell>
                        <TableCell>{getStatusBadge(sheet.status)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap tabular-nums">
                          {format(new Date(sheet.updated_at), 'dd MMM yyyy')}
                        </TableCell>
                        <TableCell
                          className="text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              title="Open Rx Prescriptions"
                              onClick={() => handleOpenCaseSheet(sheet.patient_id, sheet.id, 'rx')}
                              className="h-8 px-2.5 text-xs border-border/80 hover:border-emerald-500/40"
                            >
                              <Pill className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                              Rx
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleOpenCaseSheet(sheet.patient_id, sheet.id)}
                              className="h-8 px-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              Open
                              <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Responsive Emerald Noir Card Grid (Default on Mobile/Tablet, optional on Desktop) */}
            <div
              className={cn(
                'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5',
                viewMode === 'table' && 'lg:hidden',
              )}
            >
              {pagedCaseSheets.map((sheet) => (
                <Card
                  key={sheet.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenCaseSheet(sheet.patient_id, sheet.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenCaseSheet(sheet.patient_id, sheet.id);
                    }
                  }}
                  className="group flex flex-col justify-between rounded-2xl border border-border/80 bg-card hover:border-emerald-500/50 hover:shadow-md transition-all cursor-pointer p-4 sm:p-5"
                >
                  <div className="space-y-3">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-border/60">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-10 w-10 rounded-xl bg-[#0a0a0a] border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-xs font-bold shrink-0">
                          {getInitials(sheet.patient_name)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-foreground truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                            {sheet.patient_name}
                          </h3>
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Calendar className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              {format(new Date(sheet.visit_date || sheet.updated_at), 'dd MMM yyyy')}
                            </span>
                            {(sheet.case_sheet_number || sheet.clinic_patient_id) && (
                              <span className="font-mono truncate max-w-[110px]">
                                · {sheet.case_sheet_number || sheet.clinic_patient_id}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {getStatusBadge(sheet.status)}
                    </div>

                    {/* Complaint & Diagnosis */}
                    <div className="space-y-2">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                          Chief Complaint
                        </span>
                        <p className="text-sm font-medium text-foreground line-clamp-2 mt-0.5">
                          {sheet.chief_complaint || 'General Dermatological Consultation'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {sheet.primary_diagnosis ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-800 border border-emerald-500/25 dark:bg-emerald-950/50 dark:text-emerald-300 max-w-full">
                            <Stethoscope className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span className="truncate">{sheet.primary_diagnosis}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Diagnosis pending documentation
                          </span>
                        )}
                        {sheet.severity_assessment && (
                          <Badge variant="secondary" className="text-[10px] capitalize">
                            {sheet.severity_assessment}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Touch-Friendly Footer Actions (>=44px tap targets on tablet & mobile) */}
                  <div
                    className="mt-4 pt-3 border-t border-border/60 flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleOpenCaseSheet(sheet.patient_id, sheet.id)}
                      className="flex-1 min-h-[44px] lg:min-h-[36px] bg-[#0a0a0a] hover:bg-emerald-700 text-white text-xs font-medium rounded-xl transition-colors"
                    >
                      Open Sheet
                      <ArrowUpRight className="h-3.5 w-3.5 ml-1.5 text-emerald-400 group-hover:text-white" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      title="Open Clinical Notes / Scribe"
                      onClick={() => handleOpenCaseSheet(sheet.patient_id, sheet.id, 'notes')}
                      className="min-h-[44px] min-w-[44px] lg:min-h-[36px] lg:min-w-[36px] px-2.5 rounded-xl border-border/80 hover:border-emerald-500/40"
                    >
                      <Mic className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      title="Open Rx"
                      onClick={() => handleOpenCaseSheet(sheet.patient_id, sheet.id, 'rx')}
                      className="min-h-[44px] min-w-[44px] lg:min-h-[36px] lg:min-w-[36px] px-2.5 rounded-xl border-border/80 hover:border-emerald-500/40"
                    >
                      <Pill className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>

            {/* Pagination */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3 text-xs text-muted-foreground">
              <span className="tabular-nums">
                Showing {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, filteredCaseSheets.length)} of{' '}
                {filteredCaseSheets.length} case sheets
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                  className="min-h-[40px] lg:min-h-[32px] px-3 rounded-lg"
                >
                  Previous
                </Button>
                <span className="tabular-nums font-medium text-foreground">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage(currentPage + 1)}
                  className="min-h-[40px] lg:min-h-[32px] px-3 rounded-lg"
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )
      ) : (
        /* Select Patient for New Case Sheet */
        <div className="space-y-4">
          {filteredPatients.length === 0 ? (
            <Card className="rounded-2xl border-dashed border-border/80 bg-card">
              <CardContent className="py-14 px-6 text-center space-y-3">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-[#0a0a0a] border border-emerald-500/30 flex items-center justify-center">
                  <User className="h-6 w-6 text-emerald-400" />
                </div>
                <h3 className="text-base font-semibold text-foreground">No patients found</h3>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                  Try a different name, phone number, or clinic patient ID, or switch branch scope in the header.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {pagedPatients.map((patient) => (
                  <Card
                    key={patient.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenCaseSheet(patient.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenCaseSheet(patient.id);
                      }
                    }}
                    className="group flex flex-col justify-between rounded-2xl border border-border/80 bg-card hover:border-emerald-500/50 hover:shadow-md transition-all cursor-pointer p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-11 w-11 rounded-xl bg-[#0a0a0a] border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-sm font-bold shrink-0">
                          {getInitials(patient.full_name)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-foreground truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                            {patient.full_name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-0.5">
                            {patient.clinic_patient_id && (
                              <span className="font-mono text-[11px] bg-muted px-1.5 py-0.5 rounded">
                                {patient.clinic_patient_id}
                              </span>
                            )}
                            {patient.phone && (
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Phone className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                {patient.phone}
                              </span>
                            )}
                          </div>
                          {patient.email && (
                            <p className="text-[11px] text-muted-foreground truncate mt-1">
                              {patient.email}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="mt-4 pt-3 border-t border-border/60 flex items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleOpenCaseSheet(patient.id)}
                        className="flex-1 min-h-[44px] lg:min-h-[36px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-xl"
                      >
                        <FileText className="w-3.5 h-3.5 mr-1.5" />
                        Start DermaSheet
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        title="Open with Body Map"
                        onClick={() => handleOpenCaseSheet(patient.id, undefined, 'bodymap')}
                        className="min-h-[44px] min-w-[44px] lg:min-h-[36px] lg:min-w-[36px] px-2.5 rounded-xl border-border/80 hover:border-emerald-500/40"
                      >
                        <MapPin className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>

              {filteredPatients.length > patientPageSize && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3 text-xs text-muted-foreground">
                  <span className="tabular-nums">
                    Showing {(currentPatientPage - 1) * patientPageSize + 1}–
                    {Math.min(currentPatientPage * patientPageSize, filteredPatients.length)} of{' '}
                    {filteredPatients.length} patients
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={currentPatientPage <= 1}
                      onClick={() => setPatientPage(currentPatientPage - 1)}
                      className="min-h-[40px] lg:min-h-[32px] px-3 rounded-lg"
                    >
                      Previous
                    </Button>
                    <span className="tabular-nums font-medium text-foreground">
                      Page {currentPatientPage} of {patientTotalPages}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={currentPatientPage >= patientTotalPages}
                      onClick={() => setPatientPage(currentPatientPage + 1)}
                      className="min-h-[40px] lg:min-h-[32px] px-3 rounded-lg"
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Mobile Sticky Bottom Step Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0a0a0a]/95 backdrop-blur border-t border-emerald-500/25 px-3 py-2 flex items-center gap-2">
        <Button
          type="button"
          onClick={() => setActiveTab('patients')}
          className="flex-1 min-h-[44px] bg-emerald-500 hover:bg-emerald-400 text-[#0a0a0a] font-semibold text-xs rounded-xl"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          New Case Sheet
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            openQuickLauncher(
              'Voice Scribe & SOAP',
              'Choose a patient to open clinical notes.',
              'notes',
            )
          }
          className="min-h-[44px] px-3.5 border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 text-xs rounded-xl"
        >
          <Mic className="h-4 w-4 mr-1" />
          Scribe
        </Button>
      </div>

      {/* Bottom-Sheet / Drawer Quick Patient Launcher */}
      <Sheet open={quickLaunchOpen} onOpenChange={setQuickLaunchOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl max-h-[82vh] flex flex-col border-t border-emerald-500/25 p-4 sm:p-6"
        >
          <SheetHeader className="text-left pb-3 border-b border-border/60">
            <SheetTitle className="flex items-center gap-2 text-base font-semibold">
              <span className="h-7 w-7 rounded-lg bg-[#0a0a0a] border border-emerald-500/30 flex items-center justify-center">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              </span>
              {quickLaunchTarget.title}
            </SheetTitle>
            <SheetDescription className="text-xs">
              {quickLaunchTarget.subtitle}
            </SheetDescription>
          </SheetHeader>

          <div className="pt-3 space-y-3 flex-1 min-h-0 flex flex-col">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={quickLaunchSearch}
                onChange={(e) => setQuickLaunchSearch(e.target.value)}
                placeholder="Search patient by name, phone, or ID..."
                className="pl-9 h-11 rounded-xl"
                autoFocus
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {quickLaunchPatients.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  No matching active patients in this branch.
                </div>
              ) : (
                quickLaunchPatients.map((patient) => (
                  <button
                    key={patient.id}
                    type="button"
                    onClick={() => {
                      setQuickLaunchOpen(false);
                      handleOpenCaseSheet(patient.id, undefined, quickLaunchTarget.tab);
                    }}
                    className="w-full min-h-[52px] flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card hover:border-emerald-500/50 hover:bg-emerald-500/5 px-3.5 py-2.5 text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-lg bg-[#0a0a0a] text-emerald-400 border border-emerald-500/25 flex items-center justify-center text-xs font-bold shrink-0">
                        {getInitials(patient.full_name)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {patient.full_name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {[patient.clinic_patient_id, patient.phone].filter(Boolean).join(' · ') ||
                            'Active clinic patient'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-emerald-600 shrink-0" />
                  </button>
                ))
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
