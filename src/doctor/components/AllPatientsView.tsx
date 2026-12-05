import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Search,
  Stethoscope,
  Pill,
  Phone,
  User,
  Loader2,
  Users,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Package,
} from 'lucide-react';
import { toast } from 'sonner';
import { format, differenceInDays } from 'date-fns';
import { cn } from '@/lib/utils';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface PatientRecord {
  id: string;
  patient_id: string;
  full_name: string;
  email: string;
  phone?: string;
  gender?: string;
  created_at: string;
  lastVisitDate?: string;
  sessionsCount?: number;
  activePackage?: { sessions_used: number; total_sessions: number } | null;
}

type SegmentKey = 'all' | 'recent' | 'lost' | 'never' | 'male' | 'female' | 'with_package';

interface AllPatientsViewProps {
  doctorId: string;
}

export const AllPatientsView: React.FC<AllPatientsViewProps> = ({ doctorId }) => {
  const navigate = useNavigate();
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [archivingPatientId, setArchivingPatientId] = useState<string | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [segment, setSegment] = useState<SegmentKey>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [total, setTotal] = useState(0);
  const [segmentCounts, setSegmentCounts] = useState({ all: 0, recent: 0, lost: 0, never: 0, male: 0, female: 0, with_package: 0 });
  const [reloadKey, setReloadKey] = useState(0);
  const fetchPatients = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds(new Set());
  }, [debouncedSearch, segment]);

  // Server-side page: search, segment filters, counts and visit/package badges come from the database.
  useEffect(() => {
    let cancelled = false;
    (supabase.rpc as any)('get_doctor_direct_patients_page', {
      p_search: debouncedSearch.trim() || null,
      p_segment: segment,
      p_limit: pageSize,
      p_offset: (currentPage - 1) * pageSize,
    }).then(({ data, error }: any) => {
      if (cancelled) return;
      if (error) { console.error('Error fetching patients:', error); toast.error('Could not load patients'); }
      const res = data || {};
      setPatients((res.rows || []) as PatientRecord[]);
      setTotal(Number(res.total || 0));
      if (res.counts) setSegmentCounts({ ...res.counts });
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [doctorId, debouncedSearch, segment, currentPage, pageSize, reloadKey]);

  // Archive only within the doctor's own clinics, never other clinics' records.
  const archiveClinicLinks = async (patientIds: string[], now: string) => {
    const { data: dp } = await supabase.from('doctor_profiles').select('clinic_id').eq('user_id', doctorId);
    const clinicIds = (dp || []).map((r: any) => r.clinic_id).filter(Boolean);
    if (!clinicIds.length) return;
    await supabase.from('clinic_patient_relationships').update({ deleted_at: now })
      .in('clinic_id', clinicIds).in('patient_id', patientIds);
  };

  const handleArchivePatient = async () => {
    if (!archivingPatientId) return;
    try {
      const now = new Date().toISOString();
      await archiveClinicLinks([archivingPatientId], now);
      toast.success('Patient archived successfully');
      setArchiveConfirmOpen(false);
      setArchivingPatientId(null);
      fetchPatients();
    } catch (err: any) {
      console.error('Error archiving patient:', err);
      toast.error('Failed to archive patient');
    }
  };

  const handleBulkArchive = async () => {
    if (selectedIds.size === 0) return;
    try {
      const now = new Date().toISOString();
      const ids = Array.from(selectedIds);
      await archiveClinicLinks(ids, now);
      toast.success(`${ids.length} patient(s) archived`);
      setBulkDeleteOpen(false);
      setConfirmText('');
      setSelectedIds(new Set());
      fetchPatients();
    } catch (err: any) {
      console.error('Bulk archive error:', err);
      toast.error('Failed to archive selected patients');
    }
  };

  const filteredPatients = { length: total };
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const paginatedPatients = patients;

  const allSelectedOnPage = paginatedPatients.length > 0 && paginatedPatients.every(p => selectedIds.has(p.patient_id));
  const toggleSelectAllPage = () => {
    const next = new Set(selectedIds);
    if (allSelectedOnPage) {
      paginatedPatients.forEach(p => next.delete(p.patient_id));
    } else {
      paginatedPatients.forEach(p => next.add(p.patient_id));
    }
    setSelectedIds(next);
  };
  const toggleOne = (id: string) => {
    const next = new Set(selectedIds);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelectedIds(next);
  };

  const SEGMENTS: { key: SegmentKey; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: segmentCounts.all },
    { key: 'recent', label: 'Recent (30d)', count: segmentCounts.recent },
    { key: 'lost', label: 'Lost (90d+)', count: segmentCounts.lost },
    { key: 'never', label: 'Never visited', count: segmentCounts.never },
    { key: 'with_package', label: 'With package', count: segmentCounts.with_package },
    { key: 'male', label: 'Male', count: segmentCounts.male },
    { key: 'female', label: 'Female', count: segmentCounts.female },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Search & Count */}
      <div className="flex items-center gap-4 p-4 border-b bg-card">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="h-4 w-4" />
          <span>{filteredPatients.length} patients</span>
        </div>
      </div>

      {/* Segment chips */}
      <div className="flex items-center gap-2 px-4 py-2 border-b bg-card overflow-x-auto">
        {SEGMENTS.map(s => (
          <button
            key={s.key}
            onClick={() => setSegment(s.key)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs whitespace-nowrap transition-colors',
              segment === s.key
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background text-muted-foreground hover:bg-muted'
            )}
          >
            <span>{s.label}</span>
            <span className={cn(
              'rounded-full px-1.5 text-[10px] font-semibold',
              segment === s.key ? 'bg-primary-foreground/20' : 'bg-muted'
            )}>{s.count}</span>
          </button>
        ))}
      </div>

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center justify-between px-4 py-2 border-b bg-destructive/5">
          <span className="text-sm font-medium">{selectedIds.size} selected</span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>Clear</Button>
            <Button variant="destructive" size="sm" onClick={() => setBulkDeleteOpen(true)} className="gap-1">
              <Trash2 size={14} /> Archive selected
            </Button>
          </div>
        </div>
      )}

      {/* Patient List */}
      <ScrollArea className="flex-1 min-h-0 p-4">
        {filteredPatients.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
            <User className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm">
              {searchTerm ? 'No patients match your search' : 'No patients found'}
            </p>
          </div>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="py-3 px-3 w-8">
                      <Checkbox
                        checked={allSelectedOnPage}
                        onCheckedChange={toggleSelectAllPage}
                        aria-label="Select all on page"
                      />
                    </th>
                    <th className="text-left font-semibold text-foreground py-3 px-4">Patient</th>
                    <th className="text-left font-semibold text-foreground py-3 px-4 hidden sm:table-cell">Gender</th>
                    <th className="text-left font-semibold text-foreground py-3 px-4 hidden sm:table-cell">Phone</th>
                    <th className="text-left font-semibold text-foreground py-3 px-4 hidden md:table-cell">Last Visit</th>
                    <th className="text-left font-semibold text-foreground py-3 px-4 hidden md:table-cell">Visits</th>
                    <th className="text-left font-semibold text-foreground py-3 px-4 hidden lg:table-cell">Package</th>
                    <th className="text-right font-semibold text-foreground py-3 px-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedPatients.map((patient) => (
                    <tr
                      key={patient.id}
                      className="border-b last:border-b-0 hover:bg-muted/20 transition-colors cursor-pointer"
                      onClick={() => navigate(`/doctor/patient/${patient.patient_id}`)}
                    >
                      <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedIds.has(patient.patient_id)}
                          onCheckedChange={() => toggleOne(patient.patient_id)}
                          aria-label={`Select ${patient.full_name}`}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8 bg-primary/10">
                            <AvatarFallback className="text-xs font-semibold text-primary">
                              {patient.full_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate">{patient.full_name}</p>
                            <p className="text-xs text-muted-foreground truncate">{patientContactEmail(patient.email)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 hidden sm:table-cell">
                        {patient.gender ? (
                          <Badge variant="outline" className="text-xs capitalize">{patient.gender}</Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 hidden sm:table-cell">
                        {patient.phone ? (
                          <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Phone size={12} />
                            <span>{patient.phone}</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell text-muted-foreground">
                        {patient.lastVisitDate
                          ? format(new Date(patient.lastVisitDate), 'dd MMM yyyy')
                          : '—'}
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell text-muted-foreground">
                        {patient.sessionsCount ?? '—'}
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell text-muted-foreground">
                        {patient.activePackage ? (
                          <div className="flex items-center gap-1">
                            <Package size={12} className="text-primary" />
                            <span>{patient.activePackage.sessions_used}/{patient.activePackage.total_sessions}</span>
                          </div>
                        ) : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            className="gap-1 h-7 text-xs"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/doctor/case-sheet/${patient.patient_id}`);
                            }}
                          >
                            <Stethoscope size={12} />
                            <span className="hidden lg:inline">DermaSheet</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 h-7 text-xs"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/doctor/case-sheet/${patient.patient_id}?tab=prescriptions`);
                            }}
                          >
                            <Pill size={12} />
                            Rx
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              setArchivingPatientId(patient.patient_id);
                              setArchiveConfirmOpen(true);
                            }}
                          >
                            <Trash2 size={12} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </ScrollArea>

      {/* Pagination Controls */}
      {filteredPatients.length > 0 && (
        <div className="flex items-center justify-between px-4 py-3 border-t bg-card">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Show</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => {
                setPageSize(Number(val));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-8 w-[70px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="12">12</SelectItem>
                <SelectItem value="24">24</SelectItem>
                <SelectItem value="48">48</SelectItem>
                <SelectItem value="96">96</SelectItem>
              </SelectContent>
            </Select>
            <span>per page</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredPatients.length)} of {filteredPatients.length}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(p => p - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(p => p + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Archive Confirmation Dialog */}
      <AlertDialog open={archiveConfirmOpen} onOpenChange={setArchiveConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Patient</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to archive this patient? They will be removed from your active list but their records will be preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setArchivingPatientId(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleArchivePatient} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk Archive Dialog with type-to-confirm */}
      <AlertDialog open={bulkDeleteOpen} onOpenChange={(open) => { setBulkDeleteOpen(open); if (!open) setConfirmText(''); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive {selectedIds.size} patients?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the selected patients from your active list. Their records are preserved and can be restored.
              Type <span className="font-mono font-semibold text-foreground">delete</span> to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="Type delete to confirm"
            className="my-2"
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkArchive}
              disabled={confirmText.trim().toLowerCase() !== 'delete'}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
            >
              Archive {selectedIds.size}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
