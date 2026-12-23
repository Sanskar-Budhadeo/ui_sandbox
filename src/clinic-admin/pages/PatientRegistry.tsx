import { useLocation, useNavigate } from 'react-router-dom';
import { patientProfileBase } from '@/lib/patientProfilePath';
import React, { useState, useMemo, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { fetchClinicPatientRegistryPage, fetchAllRegistryMatches, fetchClinicPatientRegistryStats, type RegistryPatient, type RegistryStats } from '@/lib/patients/fetchClinicPatientRegistryPage';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Search, Users, UserPlus, Phone, Mail, Calendar, Download,
  MapPin, Briefcase, Tag, CheckCircle, AlertCircle, ChevronRight,
  ExternalLink, MessageCircle, FileText, ScanLine, Ban, RotateCcw
} from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { DataPagination } from '@/components/ui/data-pagination';
import { PatientSegmentChips } from '@/clinic-admin/components/PatientSegmentChips';
import { PatientImportWizard } from '@/clinic-admin/components/PatientImportWizard';
import CasesheetScanDialog from '@/shared/components/casesheets/CasesheetScanDialog';
import type { SegmentKey } from '@/hooks/useClinicPatientSegments';
import { toast } from 'sonner';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';


export default function PatientRegistry() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const profileBase = patientProfileBase(pathname);
  const { clinic, loading: clinicLoading } = useClinic() as any;
  const clinicId: string | undefined = clinic?.id;
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [temporaryOnly, setTemporaryOnly] = useState(false);
  const [segment, setSegment] = useState<SegmentKey>('total');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [paginatedData, setPaginatedData] = useState<RegistryPatient[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [stats, setStats] = useState<RegistryStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageLoading, setPageLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [casesheetScanOpen, setCasesheetScanOpen] = useState(false);
  const [scanTargetPatient, setScanTargetPatient] = useState<{ id: string; name: string } | null>(null);
  const [suspending, setSuspending] = useState<string | null>(null);
  const refetch = async () => setReloadKey((k) => k + 1);

  useEffect(() => {
    if (!clinicId) return;
    const refresh = () => { if (document.visibilityState === 'visible') setReloadKey(k => k + 1); };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [clinicId]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => { setCurrentPage(1); }, [debouncedSearch, segment, temporaryOnly, pageSize]);

  // Stat cards: one server-side count query.
  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    fetchClinicPatientRegistryStats(clinicId)
      .then((s) => { if (!cancelled) setStats(s); })
      .catch(() => { if (!cancelled) toast.error('Could not load patient counts'); });
    return () => { cancelled = true; };
  }, [clinicId, reloadKey]);

  // Current page only (server filters, sorts and pages).
  useEffect(() => {
    if (!clinicId) { if (!clinicLoading) setLoading(false); return; }
    let cancelled = false;
    setPageLoading(true);
    fetchClinicPatientRegistryPage({
      clinicId, search: debouncedSearch, segment, temporaryOnly,
      limit: pageSize, offset: (currentPage - 1) * pageSize,
    })
      .then(({ total, rows }) => {
        if (cancelled) return;
        setPaginatedData(rows); setTotalItems(total); setError(null);
      })
      .catch((e: any) => { if (!cancelled) setError(e?.message || 'Could not load patients'); })
      .finally(() => { if (!cancelled) { setPageLoading(false); setLoading(false); } });
    return () => { cancelled = true; };
  }, [clinicId, clinicLoading, debouncedSearch, segment, temporaryOnly, currentPage, pageSize, reloadKey]);

  const handleSuspendToggle = async (patient: { patient_id: string; full_name: string; relationship_status?: string }) => {
    if (!clinicId) return;
    const isCurrentlyActive = !patient.relationship_status || patient.relationship_status === 'active';
    const newStatus = isCurrentlyActive ? 'suspended' : 'active';
    setSuspending(patient.patient_id);
    try {
      let q: any = supabase
        .from('clinic_patient_relationships' as any)
        .update({ relationship_status: newStatus })
        .eq('patient_id', patient.patient_id);
      q = q.eq('clinic_id', clinicId);
      const { error } = await q;

      if (error) throw error;
      toast.success(isCurrentlyActive ? `${patient.full_name} has been suspended` : `${patient.full_name} has been reactivated`);
      await refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update patient status');
    } finally {
      setSuspending(null);
    }
  };

  const handleExportCSV = async () => {
    if (!clinicId || !totalItems) {
      toast.info('No patient records to export');
      return;
    }
    setExporting(true);
    let filteredPatients: RegistryPatient[] = [];
    try {
      filteredPatients = await fetchAllRegistryMatches({ clinicId, search: debouncedSearch, segment, temporaryOnly });
    } catch (e: any) {
      toast.error(e?.message || 'Export failed');
      setExporting(false);
      return;
    }
    setExporting(false);

    const headers = [
      'Patient ID',
      'Patient Code',
      'Full Name',
      'Gender',
      'Age',
      'Birth Date',
      'Phone',
      'Email',
      'Address',
      'City',
      'State',
      'Postal Code',
      'Occupation',
      'Reference Source',
      'Blood Group',
      'Allergies',
      'Medical Conditions',
      'Uploaded Files Count',
      'PDF Count',
      'Has Historical Docs',
      'Registered By Doctor',
      'Consent Status',
      'Relationship Status',
      'Registered Date'
    ];

    const escapeCsv = (val: any) => {
      if (val === null || val === undefined) return '""';
      const str = Array.isArray(val) ? val.join('; ') : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows = filteredPatients.map(p => [
      escapeCsv(p.clinic_patient_id || p.patient_code || p.patient_id),
      escapeCsv(p.patient_code),
      escapeCsv(p.full_name),
      escapeCsv(p.gender),
      escapeCsv(p.age),
      escapeCsv(p.birth_date),
      escapeCsv(p.phone),
      escapeCsv(patientContactEmail(p.email)),
      escapeCsv(p.address_line1),
      escapeCsv(p.city),
      escapeCsv(p.state),
      escapeCsv(p.postal_code),
      escapeCsv(p.occupation),
      escapeCsv(p.reference),
      escapeCsv(p.blood_group),
      escapeCsv(p.allergies),
      escapeCsv(p.medical_conditions),
      escapeCsv(p.document_count || 0),
      escapeCsv(p.pdf_count || 0),
      escapeCsv(p.has_historical_doc ? 'Yes' : 'No'),
      escapeCsv(p.registered_by_doctor_name),
      escapeCsv(p.consent_given ? 'Consented' : 'Pending'),
      escapeCsv(p.relationship_status),
      escapeCsv(p.created_at ? format(new Date(p.created_at), 'yyyy-MM-dd') : '')
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `patients-registry-${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${filteredPatients.length} patient records to CSV`);
  };

  useEffect(() => {
    if (selectedPatientId) navigate(`${profileBase}/${selectedPatientId}`);
  }, [selectedPatientId, profileBase, navigate]);


  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Compact Unified KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-stone-200 rounded-xl border border-stone-200 bg-[#FCFCFB] overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-3 py-1.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 truncate">Total Registered</p>
            <p className="text-sm font-bold text-slate-900 tabular-nums leading-tight">{(stats?.total ?? 0).toLocaleString()}</p>
          </div>
          <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Users className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 px-3 py-1.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 truncate">New This Month</p>
            <p className="text-sm font-bold text-emerald-700 tabular-nums leading-tight">
              {(stats?.new_this_month ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-700 flex items-center justify-center shrink-0">
            <UserPlus className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 px-3 py-1.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 truncate">Consented</p>
            <p className="text-sm font-bold text-slate-900 tabular-nums leading-tight">
              {(stats?.consented ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="w-7 h-7 rounded-lg bg-stone-100 border border-stone-200 text-stone-700 flex items-center justify-center shrink-0">
            <CheckCircle className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 px-3 py-1.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 truncate">With Address</p>
            <p className="text-sm font-bold text-slate-900 tabular-nums leading-tight">
              {(stats?.with_address ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200/70 text-teal-700 flex items-center justify-center shrink-0">
            <MapPin className="h-3.5 w-3.5" />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 px-3 py-1.5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 truncate">With PDFs / Docs</p>
            <p className="text-sm font-bold text-slate-900 tabular-nums leading-tight">
              {(stats?.with_docs ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-700 flex items-center justify-center shrink-0">
            <FileText className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>

      {/* Segment chips + Auto-generated IDs aligned in one compact row */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-[#FCFCFB] px-2.5 py-1.5">
        <PatientSegmentChips active={segment} onChange={setSegment} />
        <Button
          variant={temporaryOnly ? 'default' : 'outline'}
          size="sm"
          aria-pressed={temporaryOnly}
          onClick={() => setTemporaryOnly((v) => !v)}
          className="h-7 px-2.5 text-xs shrink-0"
        >
          Auto-generated IDs ({stats?.temporary ?? 0})
        </Button>
      </div>

      {/* Search + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[260px] max-w-md">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search by name, ID, phone, email, address, occupation, reference, PDF..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-8 pl-8 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setScanTargetPatient(null);
              setCasesheetScanOpen(true);
            }}
            className="h-8 px-2.5 gap-1.5 text-xs border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
          >
            <ScanLine className="h-3.5 w-3.5 text-amber-600" />
            Upload Scanned Case Sheet (AI OCR)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            disabled={exporting}
            className="h-8 px-2.5 gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? 'Exporting…' : `Export CSV (${totalItems.toLocaleString()})`}
          </Button>
          <PatientImportWizard onDone={refetch} />
        </div>
      </div>

      {error && (
        <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">{error}</div>
      )}

      {/* Patient List */}
      <Card className="border-stone-200 rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-[#FCFCFB] text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                  <th className="text-left px-3.5 py-2 whitespace-nowrap">Patient ID</th>
                  <th className="text-left px-3.5 py-2">Patient</th>
                  <th className="text-left px-3.5 py-2">Contact &amp; Location</th>
                  <th className="text-left px-3.5 py-2">Doctor &amp; Info</th>
                  <th className="text-left px-3.5 py-2">Status &amp; Docs</th>
                  <th className="text-left px-3.5 py-2 whitespace-nowrap">Registered</th>
                  <th className="text-right px-3.5 py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {paginatedData.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-stone-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Users className="h-8 w-8 text-stone-300" />
                        <p className="font-medium text-sm text-slate-700">
                          {searchTerm ? 'No patients match your search criteria' : 'No patients found for this clinic'}
                        </p>
                        {searchTerm && (
                          <Button variant="ghost" size="sm" onClick={() => setSearchTerm('')}>
                            Clear search
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((patient) => {
                    const displayId = patient.clinic_patient_id || patient.patient_code || 'Not assigned';
                    const cleanPhone = patient.phone ? patient.phone.replace(/[^0-9]/g, '').slice(-10) : '';
                    const initials = (patient.full_name || 'P')
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    const locationText = [patient.city, patient.state, patient.postal_code].filter(Boolean).join(', ');
                    const email = patientContactEmail(patient.email);

                    return (
                      <tr
                        key={patient.id}
                        className="hover:bg-emerald-50/30 transition-colors group cursor-pointer"
                        onClick={() => setSelectedPatientId(patient.patient_id)}
                      >
                        {/* Dedicated Patient ID Column */}
                        <td className="px-3.5 py-2 align-middle whitespace-nowrap">
                          <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-stone-100 text-slate-800 border border-stone-200 inline-block whitespace-nowrap">
                            #{displayId}
                          </span>
                          {patient.is_temporary_id && (
                            <Badge variant="secondary" className="mt-1 block w-fit text-[10px] px-1.5 py-0">
                              Auto ID
                            </Badge>
                          )}
                        </td>

                        {/* Patient: Avatar + Name + Demographics */}
                        <td className="px-3.5 py-2 align-middle">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-8 w-8 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center text-xs font-semibold shrink-0">
                              {initials}
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <div className="font-semibold text-slate-900 group-hover:text-emerald-700 transition-colors truncate">
                                {patient.full_name}
                              </div>
                              <div className="flex items-center gap-1.5 flex-wrap text-xs text-stone-500">
                                {patient.age !== null && patient.age !== undefined && (
                                  <span className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-700 text-[11px] font-medium">
                                    {patient.age}y
                                  </span>
                                )}
                                {patient.gender && (
                                  <span className="capitalize">{patient.gender}</span>
                                )}
                                {patient.blood_group && (
                                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200/70 font-medium">
                                    {patient.blood_group}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Contact & Location */}
                        <td className="px-4 py-3 align-middle">
                          <div className="space-y-1 text-xs">
                            {patient.phone ? (
                              <div className="flex items-center gap-1.5 text-slate-800">
                                <Phone className="h-3 w-3 text-stone-400 shrink-0" />
                                <span className="font-mono whitespace-nowrap">{patient.phone}</span>
                                {cleanPhone && (
                                  <a
                                    href={`https://wa.me/91${cleanPhone}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-emerald-600 hover:text-emerald-700 p-0.5"
                                    title="Open WhatsApp chat"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                  </a>
                                )}
                              </div>
                            ) : null}
                            {email && (
                              <div className="flex items-center gap-1.5 text-stone-500 truncate max-w-[210px]" title={email}>
                                <Mail className="h-3 w-3 text-stone-400 shrink-0" />
                                <span className="truncate">{email}</span>
                              </div>
                            )}
                            {(locationText || patient.address_line1) && (
                              <div className="flex items-center gap-1.5 text-stone-500 truncate max-w-[210px]" title={patient.address_line1 || locationText}>
                                <MapPin className="h-3 w-3 text-teal-600 shrink-0" />
                                <span className="truncate">{locationText || patient.address_line1}</span>
                              </div>
                            )}
                            {!patient.phone && !email && !locationText && !patient.address_line1 && (
                              <span className="text-stone-400">—</span>
                            )}
                          </div>
                        </td>

                        {/* Doctor & Info */}
                        <td className="px-4 py-3 align-middle">
                          <div className="space-y-1 text-xs">
                            {patient.registered_by_doctor_name ? (
                              <span className="font-medium text-slate-800 block truncate max-w-[160px]">
                                {patient.registered_by_doctor_name}
                              </span>
                            ) : (
                              <span className="text-stone-400 block">Direct Clinic</span>
                            )}
                            {patient.occupation && (
                              <div className="flex items-center gap-1 text-stone-500 truncate max-w-[160px]" title={patient.occupation}>
                                <Briefcase className="h-3 w-3 shrink-0" />
                                <span className="truncate">{patient.occupation}</span>
                              </div>
                            )}
                            {patient.reference && (
                              <div className="flex items-center gap-1 text-stone-500 truncate max-w-[160px]" title={`Ref: ${patient.reference}`}>
                                <Tag className="h-3 w-3 shrink-0" />
                                <span className="truncate">{patient.reference}</span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Status & Docs */}
                        <td className="px-4 py-3 align-middle">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                  patient.relationship_status === 'suspended'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                }`}
                              >
                                {patient.relationship_status || 'active'}
                              </span>
                              {(patient.document_count ?? 0) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="gap-1 text-[10px] border-amber-300/70 text-amber-800 bg-amber-50 hover:bg-amber-100 cursor-pointer"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedPatientId(patient.patient_id);
                                  }}
                                  title={`${patient.document_count} total file(s), ${patient.pdf_count || 0} PDF(s). Click to view files.`}
                                >
                                  <FileText className="h-3 w-3 text-amber-600" />
                                  {patient.pdf_count ? `${patient.pdf_count} PDF` : `${patient.document_count} Doc`}
                                </Badge>
                              )}
                            </div>
                            {patient.consent_given ? (
                              <div className="flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                                <CheckCircle className="h-3 w-3" /> Consented
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 text-[11px] text-amber-600 font-medium">
                                <AlertCircle className="h-3 w-3" /> Pending consent
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Registered Date */}
                        <td className="px-4 py-3 align-middle text-xs text-stone-600 whitespace-nowrap">
                          {patient.created_at ? format(new Date(patient.created_at), 'dd MMM yyyy') : '—'}
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3 align-middle text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-stone-500 hover:text-amber-700 hover:bg-amber-50"
                              title="Upload Scanned Case Sheet (AI OCR)"
                              onClick={() => {
                                setScanTargetPatient({ id: patient.patient_id, name: patient.full_name });
                                setCasesheetScanOpen(true);
                              }}
                            >
                              <ScanLine className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={suspending === patient.patient_id}
                              className={`h-7 w-7 p-0 ${
                                patient.relationship_status === 'suspended'
                                  ? 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50'
                                  : 'text-stone-500 hover:text-rose-600 hover:bg-rose-50'
                              }`}
                              title={patient.relationship_status === 'suspended' ? 'Reactivate patient' : 'Suspend patient'}
                              onClick={() => handleSuspendToggle(patient)}
                            >
                              {patient.relationship_status === 'suspended'
                                ? <RotateCcw className="h-3.5 w-3.5" />
                                : <Ban className="h-3.5 w-3.5" />}
                            </Button>
                            <Button
                              size="sm"
                              className="h-7 px-2.5 text-xs gap-1 bg-slate-900 text-white hover:bg-slate-800 rounded-lg"
                              onClick={() => setSelectedPatientId(patient.patient_id)}
                            >
                              View
                              <ChevronRight className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <DataPagination
            currentPage={currentPage}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </CardContent>
      </Card>

      <CasesheetScanDialog
        open={casesheetScanOpen}
        onOpenChange={setCasesheetScanOpen}
        initialPatientId={scanTargetPatient?.id}
        initialPatientName={scanTargetPatient?.name}
        onSaved={() => refetch()}
      />
    </div>
  );
}
