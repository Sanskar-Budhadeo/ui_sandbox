import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Layers,
  Loader2,
  Phone,
  RefreshCw,
  ScanLine,
  Search,
  Stethoscope,
  UserRound,
  X,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { searchPatients as sharedPatientSearch } from '@/shared/hooks/usePatientSearch';
import { useStaffAuth } from '@/staff/hooks/useStaffAuth';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface SearchPatient {
  id: string;
  full_name: string | null;
  phone: string | null;
  email?: string | null;
  patient_code?: string | null;
}

interface RecentCaseSheet {
  id: string;
  patient_id: string;
  case_sheet_number: string | null;
  chief_complaint: string | null;
  primary_diagnosis: string | null;
  status: string | null;
  updated_at: string;
  patient_name: string;
}

const getInitials = (name?: string | null) =>
  (name || 'P')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'P';

export default function StaffDermaSheetLauncher() {
  const navigate = useNavigate();
  const { staffProfile } = useStaffAuth();
  const clinicId = staffProfile?.clinic_id ?? null;

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [patients, setPatients] = useState<SearchPatient[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const {
    data: recentSheets = [],
    isLoading: loadingRecent,
    refetch: refetchRecent,
  } = useQuery({
    queryKey: ['staff-dermasheet-launcher-recent', clinicId],
    enabled: !!clinicId,
    queryFn: async (): Promise<RecentCaseSheet[]> => {
      if (!clinicId) return [];
      const { data: sheets, error } = await supabase
        .from('derma_case_sheets')
        .select('id, patient_id, case_sheet_number, chief_complaint, primary_diagnosis, status, updated_at')
        .eq('clinic_id', clinicId)
        .order('updated_at', { ascending: false })
        .limit(12);
      if (error) throw error;

      const pids = [...new Set((sheets || []).map((s: any) => s.patient_id).filter(Boolean))];
      const names = new Map<string, string>();
      if (pids.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', pids);
        (profiles || []).forEach((p: any) => names.set(p.id, p.full_name || 'Patient'));
      }

      return (sheets || []).map((s: any) => ({
        id: s.id,
        patient_id: s.patient_id,
        case_sheet_number: s.case_sheet_number || null,
        chief_complaint: s.chief_complaint || null,
        primary_diagnosis: s.primary_diagnosis || null,
        status: s.status || 'draft',
        updated_at: s.updated_at,
        patient_name: names.get(s.patient_id) || 'Unknown Patient',
      }));
    },
  });

  // Live debounced patient lookup once 2+ characters are entered
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      if (!trimmed) {
        setPatients([]);
        setHasSearched(false);
      }
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setHasSearched(true);
      try {
        const results = await sharedPatientSearch(trimmed, {
          withEmail: true,
          clinicId,
          limit: 15,
        });
        if (!cancelled) setPatients(results || []);
      } catch (err: any) {
        if (!cancelled) toast.error(err?.message || 'Error searching patients');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, clinicId]);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      toast.info('Enter at least 2 characters to search');
      return;
    }
    setLoading(true);
    setHasSearched(true);
    try {
      const results = await sharedPatientSearch(trimmed, {
        withEmail: true,
        clinicId,
        limit: 15,
      });
      setPatients(results || []);
    } catch (err: any) {
      toast.error(err?.message || 'Error searching patients');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenPatientSheet = (patientId: string, caseSheetId?: string) => {
    const qs = caseSheetId ? `?caseSheetId=${caseSheetId}` : '';
    navigate(`/staff/dermasheet/${patientId}${qs}`);
  };

  return (
    <div className="max-w-6xl mx-auto p-3 sm:p-5 space-y-5 pb-10">
      {/* Emerald Noir Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] border border-emerald-500/20 p-5 sm:p-6 shadow-xl">
        <div className="pointer-events-none absolute -top-14 -right-12 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-emerald-400">
                Patient Onboarding &amp; Clinical EHR
              </p>
            </div>
            <h1 className="sr-only">DermaSheet Clinical Launcher</h1>
            <h2 className="text-xl sm:text-2xl font-semibold text-white flex items-center gap-2.5">
              <Layers className="h-6 w-6 text-emerald-400 shrink-0" />
              <span>DermaSheet Clinical Launcher</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/65 max-w-2xl">
              Search clinic patients by name, mobile, or UHID to launch their active DermaSheet or review recent consultations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/staff/case-sheets')}
              className="min-h-[48px] px-4 rounded-xl border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 hover:text-emerald-200 text-xs sm:text-sm font-medium"
            >
              <ClipboardList className="h-4 w-4 mr-2" />
              Read-Only Case Sheets
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/staff/casesheet-scan')}
              className="min-h-[48px] px-4 rounded-xl border-white/15 bg-white/5 text-white/90 hover:bg-white/10 hover:text-white text-xs sm:text-sm font-medium"
            >
              <ScanLine className="h-4 w-4 mr-2 text-emerald-400" />
              Scan Case Sheet
            </Button>
          </div>
        </div>
      </section>

      {/* Search Card (>= 48px Touch Targets) */}
      <Card className="rounded-2xl border-border/80 bg-card shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Search className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Find Patient to Open DermaSheet
          </CardTitle>
          <CardDescription className="text-xs">
            Enter at least 2 characters — search by patient name, phone number, or clinic ID.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type patient name, phone, or UHID..."
                className="pl-10 pr-10 min-h-[48px] rounded-xl text-sm bg-background border-border/80 focus-visible:ring-emerald-500/30"
                autoFocus
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setPatients([]);
                    setHasSearched(false);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Button
              type="submit"
              disabled={loading || query.trim().length < 2}
              className="min-h-[48px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shrink-0"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Search className="h-4 w-4 mr-2" />
              )}
              Search
            </Button>
          </form>

          {/* Search Results */}
          {loading && (
            <div className="py-10 text-center text-muted-foreground flex items-center justify-center gap-2 text-sm">
              <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
              <span>Searching clinic patients...</span>
            </div>
          )}

          {!loading && hasSearched && patients.length === 0 && (
            <div className="py-10 px-4 text-center text-muted-foreground border border-dashed rounded-2xl bg-muted/20">
              <UserRound className="h-9 w-9 mx-auto mb-2 text-muted-foreground/60" />
              <p className="text-sm font-medium text-foreground">
                No patients found matching &ldquo;{query}&rdquo;
              </p>
              <p className="text-xs mt-1">Check spelling or search by 10-digit mobile number.</p>
            </div>
          )}

          {!loading && patients.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {patients.map((patient) => (
                <div
                  key={patient.id}
                  onClick={() => handleOpenPatientSheet(patient.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenPatientSheet(patient.id);
                    }
                  }}
                  className="group flex flex-col justify-between gap-3 p-4 rounded-2xl border border-border/80 bg-background hover:border-emerald-500/50 hover:bg-emerald-500/5 cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 rounded-xl bg-[#0a0a0a] border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-bold text-sm shrink-0">
                      {getInitials(patient.full_name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm text-foreground flex items-center gap-2 flex-wrap">
                        <span className="truncate">{patient.full_name || 'Patient'}</span>
                        {patient.patient_code && (
                          <span className="text-[11px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 px-2 py-0.5 rounded-md font-mono">
                            {patient.patient_code}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-3 mt-1 flex-wrap">
                        {patient.phone && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Phone className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                            {patient.phone}
                          </span>
                        )}
                        {patient.email && <span className="truncate">{patient.email}</span>}
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-2 pt-2 border-t border-border/50"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      onClick={() => handleOpenPatientSheet(patient.id)}
                      className="flex-1 min-h-[48px] bg-[#0a0a0a] hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl"
                    >
                      Open DermaSheet
                      <ArrowRight className="h-4 w-4 ml-1.5 text-emerald-400" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => navigate(`/staff/patient-profile/${patient.id}`)}
                      className="min-h-[48px] px-3.5 text-xs rounded-xl border-border/80"
                    >
                      View
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Clinic DermaSheets (Quick Touch Launch) */}
      <Card className="rounded-2xl border-border/80 bg-card shadow-xs">
        <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Recent Clinic Case Sheets
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Quickly open or update recent consultations for your branch.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void refetchRecent()}
            className="min-h-[48px] lg:min-h-[38px] px-3.5 rounded-xl text-xs gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {loadingRecent ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-36 rounded-2xl bg-muted animate-pulse" />
              ))}
            </div>
          ) : recentSheets.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-2xl">
              <FileText className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
              No recent case sheets recorded yet. Search a patient above to start one.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {recentSheets.map((sheet) => {
                const isSigned = sheet.status === 'signed' || sheet.status === 'completed';
                return (
                  <div
                    key={sheet.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-background p-4 hover:border-emerald-500/45 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-foreground truncate">
                            {sheet.patient_name}
                          </p>
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5 tabular-nums">
                            <Calendar className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                            {format(new Date(sheet.updated_at), 'dd MMM yyyy, h:mm a')}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[10px] shrink-0 gap-1',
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
                          {isSigned ? 'Signed' : String(sheet.status || 'Draft').replace(/_/g, ' ')}
                        </Badge>
                      </div>

                      <p className="text-xs text-foreground/85 line-clamp-2">
                        {sheet.primary_diagnosis || sheet.chief_complaint || 'Consultation record'}
                      </p>
                    </div>

                    <Button
                      type="button"
                      onClick={() => handleOpenPatientSheet(sheet.patient_id, sheet.id)}
                      className="w-full min-h-[48px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl"
                    >
                      Open Case Sheet
                      <ArrowRight className="h-4 w-4 ml-1.5" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
