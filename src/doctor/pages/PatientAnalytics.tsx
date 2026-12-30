import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import React, { useState, useEffect, useCallback } from 'react';
import { formatPhoneDisplay } from '@/lib/phone';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  Download, 
  Search, 
  Users, 
  Activity, 
  FileSpreadsheet,
  Calendar,
  Stethoscope,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useDoctorAuth } from '../hooks/useDoctorAuth';
import { useDoctorHeaderActions } from '@/doctor/components/layout/DoctorLayout';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import * as XLSX from 'xlsx';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface PatientData {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  gender: string | null;
  birth_date: string | null;
  created_at: string;
  latestFacialSession?: {
    date: string;
    diagnosis: string;
    score: number | null;
    branch: string | null;
  };
  latestHairSession?: {
    date: string;
    diagnosis: string;
    score: number | null;
    branch: string | null;
  };
  latestSkinSession?: {
    date: string;
    diagnosis: string;
    score: number | null;
    branch: string | null;
  };
  totalSessions: number;
  lastVisitDate: string | null;
  lastVisitBranch: string | null;
}

const ITEMS_PER_PAGE = 20;

export default function PatientAnalytics() {
  const { user } = useDoctorAuth();
  const { setActions, clearActions } = useDoctorHeaderActions();
  const navigate = useNavigate();
  const [patients, setPatients] = useState<PatientData[]>([]);
  const [filteredPatients, setFilteredPatients] = useState<PatientData[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const loadPatientData = useCallback(async () => {
    if (!user?.id) return;

    setLoading(true);
    try {
      const clinicId = await doctorClinicId(user.id);
      // ── 1. Fetch ALL relationship rows in 1,000-row pages ─────────────────
      // Supabase / PostgREST default limit is 1,000 rows per request.
      // Without explicit pagination the query silently caps at 1,000, causing
      // the "Total Patients" card to show 1,000 instead of the real count.
      const PAGE_SIZE = 1000;
      let allRelationships: any[] = [];
      let from = 0;
      let keepFetching = true;

      while (keepFetching) {
        const { data: page, error: relError } = await supabase
          .from('clinic_patient_relationships')
          .select(`
            patient_id,
            created_at,
            patient:profiles!clinic_patient_relationships_patient_id_fkey(
              id, full_name, email, phone, gender, birth_date
            )
          `)
          .eq('clinic_id', clinicId)
          .eq('relationship_status', 'active')
          .range(from, from + PAGE_SIZE - 1);

        if (relError) throw relError;
        if (!page || page.length === 0) break;
        allRelationships = allRelationships.concat(page);
        if (page.length < PAGE_SIZE) keepFetching = false;
        else from += PAGE_SIZE;
      }

      const patientIds = allRelationships.map(r => r.patient_id);

      if (patientIds.length === 0) {
        setPatients([]);
        setLoading(false);
        return;
      }

      // ── 2. Batch secondary .in() queries in chunks of 500 ─────────────────
      // PostgREST encodes filter values in the URL; large .in() lists exceed
      // the URL length limit. Chunk at 500 to stay safely under the limit.
      const CHUNK = 500;
      const chunkIds = <T extends string>(ids: T[]): T[][] => {
        const chunks: T[][] = [];
        for (let i = 0; i < ids.length; i += CHUNK) chunks.push(ids.slice(i, i + CHUNK));
        return chunks;
      };

      const fetchInChunks = async <T,>(
        table: string,
        selectStr: string,
        extraFilters: (q: any) => any,
        ids: string[]
      ): Promise<T[]> => {
        const results: T[] = [];
        for (const chunk of chunkIds(ids)) {
          const { data } = await extraFilters(
            (supabase as any).from(table).select(selectStr).in('patient_id', chunk)
          );
          if (data) results.push(...data);
        }
        return results;
      };

      // Sessions
      const sessions = await fetchInChunks<any>(
        'patient_scan_sessions',
        'id, patient_id, session_date, session_status, required_analyses, branch_id, branch:clinic_branches(branch_name)',
        (q) => q.eq('doctor_id', user.id).eq('clinic_id', clinicId).order('session_date', { ascending: false }),
        patientIds
      );

      const sessionIds = sessions.map((session: any) => session.id);
      const scopedAnalysis = (q: any) => q.in('session_id', sessionIds.length ? sessionIds : [NO_CLINIC_ID]);
      // Facial analyses
      const facialAnalyses = await fetchInChunks<any>(
        'comprehensive_facial_analysis',
        'id, patient_id, session_id, created_at, primary_diagnosis, overall_analysis, triage_level, clinical_assessment, severity_scores, skin_metrics, unified_analysis_data',
        (q) => scopedAnalysis(q).eq('is_active', true).order('created_at', { ascending: false }),
        patientIds
      );

      // Hair analyses
      const hairAnalyses = await fetchInChunks<any>(
        'comprehensive_hair_analysis',
        'id, patient_id, session_id, created_at, overall_analysis, overall_health_score',
        (q) => scopedAnalysis(q).eq('is_active', true).order('created_at', { ascending: false }),
        patientIds
      );

      // Skin analyses
      const skinAnalyses = await fetchInChunks<any>(
        'targeted_skin_analysis',
        'id, patient_id, session_id, created_at, diagnosis_name, confidence_score, severity',
        (q) => scopedAnalysis(q).order('created_at', { ascending: false }),
        patientIds
      );

      // Create session lookup for branch info
      const sessionMap = new Map((sessions || []).map(s => [s.id, s]));

      // Build patient data with latest sessions
      const patientData: PatientData[] = allRelationships.map(rel => {
        const patient = rel.patient;
        
        // Get sessions for this patient
        const patientSessions = (sessions || []).filter(s => s.patient_id === patient.id);
        const latestSession = patientSessions[0];
        
        // Get latest facial analysis
        const latestFacial = (facialAnalyses || []).find(a => a.patient_id === patient.id);
        const facialOverall = latestFacial?.overall_analysis as any;
        const facialClinical = latestFacial?.clinical_assessment as any;
        const facialSession = latestFacial?.session_id ? sessionMap.get(latestFacial.session_id) : null;
        
        // Get latest hair analysis
        const latestHair = (hairAnalyses || []).find(a => a.patient_id === patient.id);
        const hairOverall = latestHair?.overall_analysis as any;
        const hairSession = latestHair?.session_id ? sessionMap.get(latestHair.session_id) : null;
        
        // Get latest skin analysis
        const latestSkin = (skinAnalyses || []).find(a => a.patient_id === patient.id);
        const skinSession = latestSkin?.session_id ? sessionMap.get(latestSkin.session_id) : null;

        // Helper to extract string from potentially nested diagnosis
        const extractDiagnosis = (val: any): string => {
          if (!val) return 'N/A';
          if (typeof val === 'string') return val;
          if (typeof val === 'object') {
            return val.name || val.condition || val.primary_condition || val.diagnosis || 'N/A';
          }
          return 'N/A';
        };

        // Extract branch name from session
        const getBranchName = (session: any): string | null => {
          if (!session) return null;
          const branch = session.branch as any;
          return branch?.branch_name || null;
        };

        return {
          id: patient.id,
          full_name: patient.full_name || 'Unknown',
          email: patientContactEmail(patient.email),
          phone: patient.phone,
          gender: patient.gender,
          birth_date: patient.birth_date,
          created_at: rel.created_at,
          totalSessions: patientSessions.length,
          lastVisitDate: latestSession?.session_date || null,
          lastVisitBranch: getBranchName(latestSession),
          latestFacialSession: latestFacial ? {
            date: latestFacial.created_at,
            diagnosis: (() => {
              const unifiedData = (latestFacial as any).unified_analysis_data;
              const primaryDiagName = unifiedData?.executive_summary?.primary_diagnosis?.name 
                || unifiedData?.executive_summary?.primary_concerns?.[0];
              if (primaryDiagName) return primaryDiagName;
              return extractDiagnosis(latestFacial.primary_diagnosis) ||
                     extractDiagnosis(facialClinical?.primary_concern) || 
                     extractDiagnosis(facialOverall?.skin_type) ||
                     latestFacial.triage_level || 
                     'Facial Scan';
            })(),
            score: facialOverall?.overall_health_score || facialOverall?.overall_score || null,
            branch: getBranchName(facialSession)
          } : undefined,
          latestHairSession: latestHair ? {
            date: latestHair.created_at,
            diagnosis: extractDiagnosis(hairOverall?.primary_diagnosis || hairOverall?.diagnosis),
            score: latestHair.overall_health_score,
            branch: getBranchName(hairSession)
          } : undefined,
          latestSkinSession: latestSkin ? {
            date: latestSkin.created_at,
            diagnosis: latestSkin.diagnosis_name || 'Skin Scan',
            score: latestSkin.confidence_score,
            branch: getBranchName(skinSession)
          } : undefined
        };
      });

      setPatients(patientData);
    } catch (error) {
      console.error('Error loading patient analytics:', error);
      toast.error('Failed to load patient data');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadPatientData();
  }, [loadPatientData]);

  useEffect(() => {
    const filtered = patients.filter(p =>
      p.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone?.includes(searchTerm)
    );
    setFilteredPatients(filtered);
    setCurrentPage(1); // Reset to first page on search
  }, [patients, searchTerm]);

  // Pagination
  const totalPages = Math.ceil(filteredPatients.length / ITEMS_PER_PAGE);
  const paginatedPatients = filteredPatients.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Page-level search and export controls are rendered in the Patient Analytics header.

  const handleExportExcel = async () => {
    if (patients.length === 0) {
      toast.error('No patient data to export');
      return;
    }

    setExporting(true);
    try {
      // Prepare data for Excel
      const exportData = patients.map(p => ({
        'Patient Name': p.full_name,
        'Email': p.email || 'N/A',
        'Phone': p.phone || 'N/A',
        'Gender': p.gender || 'N/A',
        'Date of Birth': p.birth_date ? format(new Date(p.birth_date), 'dd/MM/yyyy') : 'N/A',
        'Registration Date': format(new Date(p.created_at), 'dd/MM/yyyy'),
        'Total Sessions': p.totalSessions,
        'Last Visit Date': p.lastVisitDate ? format(new Date(p.lastVisitDate), 'dd/MM/yyyy') : 'N/A',
        'Last Visit Branch': p.lastVisitBranch || 'N/A',
        // Facial Analysis
        'Facial Date': p.latestFacialSession?.date 
          ? format(new Date(p.latestFacialSession.date), 'dd/MM/yyyy') 
          : 'No scan',
        'Facial Branch': p.latestFacialSession?.branch || 'N/A',
        'Facial Diagnosis': p.latestFacialSession?.diagnosis || 'N/A',
        'Facial Score': p.latestFacialSession?.score ?? 'N/A',
        // Hair Analysis
        'Hair Date': p.latestHairSession?.date 
          ? format(new Date(p.latestHairSession.date), 'dd/MM/yyyy') 
          : 'No scan',
        'Hair Branch': p.latestHairSession?.branch || 'N/A',
        'Hair Diagnosis': p.latestHairSession?.diagnosis || 'N/A',
        'Hair Score': p.latestHairSession?.score ?? 'N/A',
        // Skin Analysis
        'Skin Date': p.latestSkinSession?.date 
          ? format(new Date(p.latestSkinSession.date), 'dd/MM/yyyy') 
          : 'No scan',
        'Skin Branch': p.latestSkinSession?.branch || 'N/A',
        'Skin Diagnosis': p.latestSkinSession?.diagnosis || 'N/A',
        'Skin Score': p.latestSkinSession?.score ?? 'N/A',
      }));

      // Create workbook and worksheet
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportData);

      // Set column widths
      ws['!cols'] = [
        { wch: 25 }, // Patient Name
        { wch: 25 }, // Email
        { wch: 15 }, // Phone
        { wch: 10 }, // Gender
        { wch: 12 }, // DOB
        { wch: 12 }, // Registration
        { wch: 12 }, // Total Sessions
        { wch: 12 }, // Last Visit Date
        { wch: 15 }, // Last Visit Branch
        { wch: 12 }, // Facial Date
        { wch: 15 }, // Facial Branch
        { wch: 25 }, // Facial Diagnosis
        { wch: 10 }, // Facial Score
        { wch: 12 }, // Hair Date
        { wch: 15 }, // Hair Branch
        { wch: 25 }, // Hair Diagnosis
        { wch: 10 }, // Hair Score
        { wch: 12 }, // Skin Date
        { wch: 15 }, // Skin Branch
        { wch: 25 }, // Skin Diagnosis
        { wch: 10 }, // Skin Score
      ];

      XLSX.utils.book_append_sheet(wb, ws, 'Patient Analytics');

      // Generate filename with date
      const filename = `Patient_Analytics_${format(new Date(), 'yyyy-MM-dd')}.xlsx`;

      // Download file
      XLSX.writeFile(wb, filename);

      toast.success(`Exported ${patients.length} patients to Excel`);
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export data');
    } finally {
      setExporting(false);
    }
  };

  // Summary stats
  const totalPatients = patients.length;
  const patientsWithFacial = patients.filter(p => p.latestFacialSession).length;
  const patientsWithHair = patients.filter(p => p.latestHairSession).length;
  const patientsWithSkin = patients.filter(p => p.latestSkinSession).length;
  const totalSessions = patients.reduce((acc, p) => acc + p.totalSessions, 0);

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 bg-muted rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="h-96 bg-muted rounded-lg animate-pulse" />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-white p-4 sm:p-6 space-y-6">
      {/* Page Header & Search/Export Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-neutral-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Patient Analytics</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Monitor clinic patient activity, scan coverage, and open individual clinical records
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <div className="relative sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
            <Input
              placeholder="Search patients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 rounded-lg border-neutral-200 bg-[#FAF8F4]/70 focus:bg-white focus-visible:ring-neutral-950 text-sm"
            />
          </div>
          <Button
            size="sm"
            onClick={handleExportExcel}
            disabled={exporting || filteredPatients.length === 0}
            className="h-9 px-4 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150 text-xs sm:text-sm font-medium shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4 mr-1.5" />
            {exporting ? 'Exporting...' : 'Export Excel'}
          </Button>
        </div>
      </div>

      {/* Distinct KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <Card className="rounded-xl border border-neutral-200 border-l-[3px] border-l-neutral-950 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-neutral-500">Total Patients</p>
              <p className="text-2xl font-bold text-neutral-950 mt-1 tabular-nums">{totalPatients}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-neutral-100 border border-neutral-200 flex items-center justify-center shrink-0">
              <Users className="h-5 w-5 text-neutral-800" />
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl border border-neutral-200 border-l-[3px] border-l-sky-600 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-neutral-500">Total Sessions</p>
              <p className="text-2xl font-bold text-neutral-950 mt-1 tabular-nums">{totalSessions}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-sky-50 border border-sky-200/80 flex items-center justify-center shrink-0">
              <Activity className="h-5 w-5 text-sky-700" />
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl border border-neutral-200 border-l-[3px] border-l-emerald-600 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-neutral-500">Facial Scans</p>
              <p className="text-2xl font-bold text-neutral-950 mt-1 tabular-nums">{patientsWithFacial}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0">
              <Stethoscope className="h-5 w-5 text-emerald-700" />
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl border border-neutral-200 border-l-[3px] border-l-amber-500 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-neutral-500">Hair Scans</p>
              <p className="text-2xl font-bold text-neutral-950 mt-1 tabular-nums">{patientsWithHair}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0">
              <Stethoscope className="h-5 w-5 text-amber-700" />
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl border border-neutral-200 border-l-[3px] border-l-teal-600 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] col-span-2 sm:col-span-1">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-neutral-500">Skin Scans</p>
              <p className="text-2xl font-bold text-neutral-950 mt-1 tabular-nums">{patientsWithSkin}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center shrink-0">
              <Stethoscope className="h-5 w-5 text-teal-700" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Patient Data Overview */}
      <Card className="rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <CardHeader className="px-4 py-3 border-b border-neutral-100 flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm font-semibold text-neutral-950">Patient Data Overview</CardTitle>
          <span className="text-xs text-neutral-500 tabular-nums">{filteredPatients.length} patients</span>
        </CardHeader>
        <CardContent className="p-0">
          {filteredPatients.length === 0 ? (
            <div className="p-8 text-center text-neutral-500">
              <Users className="h-10 w-10 mx-auto mb-2 text-neutral-300" />
              <p className="text-sm font-medium text-neutral-900">No patients found</p>
            </div>
          ) : (
            <>
              {/* Desktop & Tablet Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#FAF8F4] border-b border-neutral-200">
                    <tr>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-600">Patient</th>
                      <th className="text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-600">Contact</th>
                      <th className="text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-600">Last Visit Date</th>
                      <th className="text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-600">Branch</th>
                      <th className="text-center px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-600">Sessions</th>
                      <th className="text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-600">Latest Facial</th>
                      <th className="text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-600">Latest Hair</th>
                      <th className="text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-600">Latest Skin</th>
                      <th className="px-3 py-2.5" aria-label="Open" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {paginatedPatients.map((patient) => {
                      const goTo = (tab?: string) => {
                        const qs = tab ? `?tab=${tab}` : '';
                        navigate(`/doctor/patient/${patient.id}${qs}`);
                      };
                      return (
                      <tr
                        key={patient.id}
                        className="hover:bg-[#FAF8F4]/70 cursor-pointer transition-colors"
                        onClick={() => goTo()}
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); goTo(); }}
                            className="text-left"
                          >
                            <p className="font-semibold text-neutral-950 hover:underline">
                              {patient.full_name}
                            </p>
                            <p className="text-xs text-neutral-500 mt-0.5">
                              {patient.gender || 'N/A'} · {patient.birth_date 
                                ? format(new Date(patient.birth_date), 'dd MMM yyyy') 
                                : 'DOB N/A'}
                            </p>
                          </button>
                        </td>
                        <td className="px-3 py-3">
                          <p className="text-xs text-neutral-800 tabular-nums">{patient.phone ? formatPhoneDisplay(patient.phone) : 'No phone'}</p>
                          <p className="text-xs text-neutral-500">{patient.email || 'No email'}</p>
                        </td>
                        <td className="px-3 py-3">
                          {patient.lastVisitDate ? (
                            <span className="text-xs font-medium text-neutral-800 tabular-nums">
                              {format(new Date(patient.lastVisitDate), 'dd MMM yyyy')}
                            </span>
                          ) : (
                            <span className="text-xs text-neutral-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <span className="text-xs text-neutral-700">{patient.lastVisitBranch || '—'}</span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); goTo('overview'); }}
                            className="cursor-pointer"
                            title="View session history"
                          >
                            <Badge variant="outline" className="bg-[#FAF8F4] text-neutral-800 border-neutral-200 hover:bg-neutral-950 hover:text-white transition-colors tabular-nums">
                              {patient.totalSessions}
                            </Badge>
                          </button>
                        </td>
                        <td className="px-3 py-3">
                          {patient.latestFacialSession ? (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); goTo('facial'); }}
                              className="text-left group"
                            >
                              <p className="text-xs font-medium truncate max-w-[150px] group-hover:underline text-emerald-700">
                                {patient.latestFacialSession.diagnosis}
                              </p>
                              <p className="text-xs text-neutral-500 tabular-nums">
                                {format(new Date(patient.latestFacialSession.date), 'dd MMM')}
                                {patient.latestFacialSession.score && ` · ${patient.latestFacialSession.score}%`}
                              </p>
                            </button>
                          ) : (
                            <span className="text-xs text-neutral-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {patient.latestHairSession ? (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); goTo('hair'); }}
                              className="text-left group"
                            >
                              <p className="text-xs font-medium truncate max-w-[150px] group-hover:underline text-emerald-700">
                                {patient.latestHairSession.diagnosis}
                              </p>
                              <p className="text-xs text-neutral-500 tabular-nums">
                                {format(new Date(patient.latestHairSession.date), 'dd MMM')}
                                {patient.latestHairSession.score && ` · ${patient.latestHairSession.score}%`}
                              </p>
                            </button>
                          ) : (
                            <span className="text-xs text-neutral-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {patient.latestSkinSession ? (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); goTo('targeted'); }}
                              className="text-left group"
                            >
                              <p className="text-xs font-medium truncate max-w-[150px] group-hover:underline text-emerald-700">
                                {patient.latestSkinSession.diagnosis}
                              </p>
                              <p className="text-xs text-neutral-500 tabular-nums">
                                {format(new Date(patient.latestSkinSession.date), 'dd MMM')}
                                {patient.latestSkinSession.score && ` · ${patient.latestSkinSession.score}%`}
                              </p>
                            </button>
                          ) : (
                            <span className="text-xs text-neutral-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <ChevronRight className="h-4 w-4 text-neutral-400 inline-block" />
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="md:hidden divide-y divide-neutral-100">
                {paginatedPatients.map((patient) => {
                  const goTo = (tab?: string) => {
                    const qs = tab ? `?tab=${tab}` : '';
                    navigate(`/doctor/patient/${patient.id}${qs}`);
                  };
                  return (
                    <div
                      key={patient.id}
                      onClick={() => goTo()}
                      className="p-3.5 space-y-2 bg-white active:bg-[#FAF8F4] cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-neutral-950 truncate">{patient.full_name}</p>
                          <p className="text-xs text-neutral-500">
                            {patient.gender || 'N/A'} · {patient.birth_date ? format(new Date(patient.birth_date), 'dd MMM yyyy') : 'DOB N/A'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Badge variant="outline" className="bg-[#FAF8F4] text-neutral-800 border-neutral-200 text-xs tabular-nums">
                            {patient.totalSessions} sessions
                          </Badge>
                          <ChevronRight className="h-4 w-4 text-neutral-400" />
                        </div>
                      </div>
                      <div className="text-xs text-neutral-600 tabular-nums">
                        {patient.phone ? formatPhoneDisplay(patient.phone) : 'No phone'} · {patient.email || 'No email'}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                        <span>Last Visit: {patient.lastVisitDate ? format(new Date(patient.lastVisitDate), 'dd MMM yyyy') : '—'}</span>
                        <span>Branch: {patient.lastVisitBranch || '—'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              
              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between p-3 border-t">
                  <p className="text-xs text-muted-foreground">
                    Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1}-{Math.min(currentPage * ITEMS_PER_PAGE, filteredPatients.length)} of {filteredPatients.length}
                  </p>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-sm px-2">
                      {currentPage} / {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
