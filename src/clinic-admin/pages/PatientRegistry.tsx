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
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Card>
          <CardContent className="flex items-center gap-3 p-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Users className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xl font-bold">{(stats?.total ?? 0).toLocaleString()}</p>
              <p className="text-[11px] text-muted-foreground">Total Registered</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-3">
            <div className="p-2 rounded-lg bg-scoring-excellent/10">
              <UserPlus className="h-4 w-4 text-scoring-excellent" />
            </div>
            <div>
              <p className="text-xl font-bold">
                {(stats?.new_this_month ?? 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-muted-foreground">New This Month</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-3">
            <div className="p-2 rounded-lg bg-scoring-average/10">
              <CheckCircle className="h-4 w-4 text-scoring-average" />
            </div>
            <div>
              <p className="text-xl font-bold">
                {(stats?.consented ?? 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-muted-foreground">Consented</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-3">
            <div className="p-2 rounded-lg bg-blue-500/10">
              <MapPin className="h-4 w-4 text-blue-500" />
            </div>
            <div>
              <p className="text-xl font-bold">
                {(stats?.with_address ?? 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-muted-foreground">With Address</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-3">
            <div className="p-2 rounded-lg bg-red-500/10">
              <FileText className="h-4 w-4 text-red-500" />
            </div>
            <div>
              <p className="text-xl font-bold">
                {(stats?.with_docs ?? 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-muted-foreground">With PDFs / Docs</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Segment chips */}
      <PatientSegmentChips active={segment} onChange={setSegment} />
      <Button variant={temporaryOnly ? 'default' : 'outline'} size="sm" aria-pressed={temporaryOnly} onClick={() => setTemporaryOnly((v) => !v)}>
        Auto-generated IDs ({stats?.temporary ?? 0})
      </Button>

      {/* Search + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[280px] max-w-lg">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, ID, phone, email, address, occupation, reference, PDF..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setScanTargetPatient(null);
              setCasesheetScanOpen(true);
            }}
            className="gap-1.5 text-xs border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
          >
            <ScanLine className="h-3.5 w-3.5 text-amber-600" />
            Upload Scanned Case Sheet (AI OCR)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            disabled={exporting}
            className="gap-1.5 text-xs"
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
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">
            Patient Registry ({totalItems.toLocaleString()}){pageLoading ? ' · loading…' : ''}
          </CardTitle>
          <span className="text-xs text-muted-foreground">
            Showing {paginatedData.length ? `${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, totalItems)} of ${totalItems}` : '0'}
          </span>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="text-left px-3 py-3 w-[110px]">Patient ID</th>
                  <th className="text-left px-3 py-3 min-w-[180px]">Patient Name & Demographics</th>
                  <th className="text-left px-3 py-3 min-w-[160px]">Contact Info</th>
                  <th className="text-left px-3 py-3 min-w-[180px]">Address</th>
                  <th className="text-left px-3 py-3 min-w-[130px]">Occupation & Ref</th>
                  <th className="text-left px-3 py-3 min-w-[120px]">Doctor</th>
                  <th className="text-left px-3 py-3 min-w-[130px]">Documents / PDF</th>
                  <th className="text-left px-3 py-3 w-[100px]">Status</th>
                  <th className="text-left px-3 py-3 w-[100px]">Registered</th>
                  <th className="text-center px-3 py-3 w-[80px]">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {paginatedData.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center py-12 text-muted-foreground">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Users className="h-8 w-8 text-muted-foreground/50" />
                        <p className="font-medium text-sm">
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

                    return (
                      <tr
                        key={patient.id}
                        className="hover:bg-muted/30 transition-colors group cursor-pointer"
                        onClick={() => setSelectedPatientId(patient.patient_id)}
                      >
                        {/* Patient ID */}
                        <td className="px-3 py-3 align-top">
                          <span className="font-mono text-xs font-semibold px-2 py-1 rounded bg-muted text-foreground border border-border/60 inline-block">
                            #{displayId}
                          </span>
                          {patient.is_temporary_id && <Badge variant="secondary" className="mt-1 text-xs">Auto-generated</Badge>}
                        </td>

                        {/* Name & Demographics */}
                        <td className="px-3 py-3 align-top">
                          <div className="space-y-1">
                            <p className="font-medium text-foreground group-hover:text-primary transition-colors">
                              {patient.full_name}
                            </p>
                            <div className="flex items-center gap-1.5 flex-wrap text-xs text-muted-foreground">
                              {patient.age !== null && patient.age !== undefined && (
                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 font-normal">
                                  {patient.age}y
                                </Badge>
                              )}
                              {patient.gender && (
                                <span className="capitalize text-xs">
                                  {patient.gender}
                                </span>
                              )}
                              {patient.blood_group && (
                                <span className="font-mono text-[10px] px-1 py-0 rounded bg-red-500/10 text-red-600 font-medium">
                                  {patient.blood_group}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Contact Info */}
                        <td className="px-3 py-3 align-top">
                          <div className="space-y-1 text-xs">
                            {patient.phone ? (
                              <div className="flex items-center gap-1.5">
                                <Phone className="h-3 w-3 text-muted-foreground shrink-0" />
                                <span className="font-mono">{patient.phone}</span>
                                {cleanPhone && (
                                  <a
                                    href={`https://wa.me/91${cleanPhone}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-scoring-excellent hover:opacity-80 p-0.5"
                                    title="Open WhatsApp chat"
                                  >
                                    <MessageCircle className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground/60">—</span>
                            )}
                            {patientContactEmail(patient.email) && (
                              <div className="flex items-center gap-1.5 text-muted-foreground truncate max-w-[190px]" title={patientContactEmail(patient.email)}>
                                <Mail className="h-3 w-3 shrink-0" />
                                <span className="truncate">{patientContactEmail(patient.email)}</span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Address */}
                        <td className="px-3 py-3 align-top">
                          {patient.address_line1 || patient.city ? (
                            <div className="flex items-start gap-1.5 text-xs text-muted-foreground max-w-[240px]">
                              <MapPin className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                              <div className="leading-snug">
                                {patient.address_line1 && <p className="text-foreground line-clamp-2">{patient.address_line1}</p>}
                                <p className="text-[11px] text-muted-foreground">
                                  {[patient.city, patient.state, patient.postal_code].filter(Boolean).join(', ')}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground/50">Not recorded</span>
                          )}
                        </td>

                        {/* Occupation & Reference */}
                        <td className="px-3 py-3 align-top">
                          <div className="space-y-1 text-xs">
                            {patient.occupation ? (
                              <div className="flex items-center gap-1.5 text-foreground truncate max-w-[140px]" title={patient.occupation}>
                                <Briefcase className="h-3 w-3 text-muted-foreground shrink-0" />
                                <span className="truncate">{patient.occupation}</span>
                              </div>
                            ) : null}
                            {patient.reference ? (
                              <div className="flex items-center gap-1.5 text-muted-foreground truncate max-w-[140px]" title={`Ref: ${patient.reference}`}>
                                <Tag className="h-3 w-3 shrink-0" />
                                <span className="truncate">{patient.reference}</span>
                              </div>
                            ) : null}
                            {!patient.occupation && !patient.reference && (
                              <span className="text-xs text-muted-foreground/50">—</span>
                            )}
                          </div>
                        </td>

                        {/* Registered Doctor */}
                        <td className="px-3 py-3 align-top text-xs text-muted-foreground">
                          {patient.registered_by_doctor_name ? (
                            <span className="font-medium text-foreground">
                              {patient.registered_by_doctor_name}
                            </span>
                          ) : (
                            <span className="text-muted-foreground/50">Direct Clinic</span>
                          )}
                        </td>

                        {/* Documents / PDF */}
                        <td className="px-3 py-3 align-top">
                          {(patient.document_count ?? 0) > 0 ? (
                            <div className="space-y-1">
                              <Badge
                                variant="outline"
                                className="gap-1 text-xs border-red-500/30 text-red-600 bg-red-500/5 hover:bg-red-500/15 cursor-pointer transition-colors"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedPatientId(patient.patient_id);
                                }}
                                title={`${patient.document_count} total file(s), ${patient.pdf_count || 0} PDF(s). Click to view files.`}
                              >
                                <FileText className="h-3 w-3 text-red-500" />
                                {patient.pdf_count ? `${patient.pdf_count} PDF` : `${patient.document_count} Doc`}
                                {patient.has_historical_doc && (
                                  <span className="text-[9px] px-1 py-0 rounded bg-amber-500/20 text-amber-800 font-semibold ml-0.5">
                                    History
                                  </span>
                                )}
                              </Badge>
                              <p className="text-[10px] text-muted-foreground whitespace-nowrap">
                                {patient.document_count} file{(patient.document_count ?? 0) > 1 ? 's' : ''} tied
                              </p>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground/40">—</span>
                          )}
                        </td>

                        {/* Status & Consent */}
                        <td className="px-3 py-3 align-top">
                          <div className="space-y-1">
                            <Badge
                              variant={patient.relationship_status === 'suspended' ? 'destructive' : patient.relationship_status === 'active' ? 'default' : 'secondary'}
                              className="text-[10px] uppercase tracking-wider px-1.5 py-0 font-normal"
                            >
                              {patient.relationship_status || 'active'}
                            </Badge>
                            {patient.consent_given ? (
                              <div className="flex items-center gap-1 text-[10px] text-scoring-excellent font-medium">
                                <CheckCircle className="h-2.5 w-2.5" /> Consented
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 text-[10px] text-scoring-average font-medium">
                                <AlertCircle className="h-2.5 w-2.5" /> Pending
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Registered Date */}
                        <td className="px-3 py-3 align-top text-xs text-muted-foreground whitespace-nowrap">
                          {patient.created_at ? format(new Date(patient.created_at), 'dd MMM yyyy') : '—'}
                        </td>

                        {/* Action */}
                        <td className="px-3 py-3 align-top text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/20"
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
                                  ? 'text-scoring-excellent hover:text-scoring-excellent hover:bg-scoring-excellent/10'
                                  : 'text-muted-foreground hover:text-destructive hover:bg-destructive/10'
                              }`}
                              title={patient.relationship_status === 'suspended' ? 'Reactivate patient' : 'Suspend patient'}
                              onClick={() => handleSuspendToggle(patient)}
                            >
                              {patient.relationship_status === 'suspended'
                                ? <RotateCcw className="h-3.5 w-3.5" />
                                : <Ban className="h-3.5 w-3.5" />}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs font-medium hover:text-primary gap-1"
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
