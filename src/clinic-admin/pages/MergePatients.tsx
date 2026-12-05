import { useState, useCallback, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Search, GitMerge, CheckCircle2, User, Calendar, Phone, Mail, Zap } from 'lucide-react';
import { format } from 'date-fns';
import { PhoneConflictQueueCard } from '@/clinic-admin/components/PhoneConflictQueueCard';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface DuplicateProfile {
  group_key: string;
  match_type: string;
  profile_id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  birth_date: string | null;
  created_at: string;
  appointment_count: number;
  scan_count: number;
  invoice_count: number;
}

type DuplicateGroup = {
  groupKey: string;
  matchType: string;
  profiles: DuplicateProfile[];
};

export default function MergePatients() {
  const { clinicId, user } = useClinicAdminAuth();
  const [loading, setLoading] = useState(false);
  const [merging, setMerging] = useState(false);
  const [bulkMerging, setBulkMerging] = useState(false);
  const [groups, setGroups] = useState<DuplicateGroup[]>([]);
  const [scanned, setScanned] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<DuplicateGroup | null>(null);
  const [keeperId, setKeeperId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [mergeResult, setMergeResult] = useState<Record<string, any> | null>(null);

  const scanForDuplicates = useCallback(async () => {
    if (!clinicId) return;
    setLoading(true);
    setSelectedGroup(null);
    setMergeResult(null);
    try {
      const { data, error } = await supabase.rpc('find_duplicate_patients', { p_clinic_id: clinicId });
      if (error) throw error;

      const grouped = (data as DuplicateProfile[]).reduce<Record<string, DuplicateGroup>>((acc, row) => {
        if (!acc[row.group_key]) {
          acc[row.group_key] = { groupKey: row.group_key, matchType: row.match_type, profiles: [] };
        }
        acc[row.group_key].profiles.push(row);
        return acc;
      }, {});

      setGroups(Object.values(grouped).filter(g => g.profiles.length > 1));
      setScanned(true);
    } catch (err: any) {
      toast.error('Failed to scan: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [clinicId]);

  const selectGroup = (group: DuplicateGroup) => {
    setSelectedGroup(group);
    setMergeResult(null);
    const best = [...group.profiles].sort((a, b) => {
      const scoreA = a.appointment_count + a.scan_count + a.invoice_count;
      const scoreB = b.appointment_count + b.scan_count + b.invoice_count;
      return scoreB - scoreA;
    })[0];
    setKeeperId(best.profile_id);
  };

  const totalRecords = (p: DuplicateProfile) => p.appointment_count + p.scan_count + p.invoice_count;

  // Merge all non-keeper profiles in the selected group sequentially
  const handleMerge = async () => {
    if (!selectedGroup || !keeperId || !user?.id) return;
    const duplicates = selectedGroup.profiles.filter(p => p.profile_id !== keeperId);
    if (duplicates.length === 0) return;

    setMerging(true);
    setConfirmOpen(false);
    let totalUpdated = 0;
    try {
      for (const dup of duplicates) {
        const { data, error } = await supabase.rpc('merge_patient_records', {
          p_keeper_id: keeperId,
          p_duplicate_id: dup.profile_id,
          p_merged_by: user.id,
        });
        if (error) throw error;
        const result = data as Record<string, any>;
        totalUpdated += (result?.total_rows_updated || 0);
      }
      setMergeResult({ total_rows_updated: totalUpdated, duplicates_merged: duplicates.length });
      toast.success(`Merged ${duplicates.length} duplicate(s) successfully`);
      setGroups(prev => prev.filter(g => g.groupKey !== selectedGroup.groupKey));
      setSelectedGroup(null);
    } catch (err: any) {
      toast.error('Merge failed: ' + err.message);
    } finally {
      setMerging(false);
    }
  };

  // Identify groups where all non-keeper profiles have zero activity
  const emptyGroups = useMemo(() => {
    return groups.filter(group => {
      const sorted = [...group.profiles].sort((a, b) => totalRecords(b) - totalRecords(a));
      const nonKeepers = sorted.slice(1);
      return nonKeepers.every(p => totalRecords(p) === 0);
    });
  }, [groups]);

  const handleBulkMergeEmpty = async () => {
    if (!user?.id || emptyGroups.length === 0) return;
    setBulkMerging(true);
    setBulkConfirmOpen(false);
    let mergedCount = 0;
    let failedCount = 0;
    const failedReasons: string[] = [];
    try {
      for (const group of emptyGroups) {
        const sorted = [...group.profiles].sort((a, b) => totalRecords(b) - totalRecords(a));
        const keeper = sorted[0];
        const duplicates = sorted.slice(1);
        try {
          for (const dup of duplicates) {
            const { error } = await supabase.rpc('merge_patient_records', {
              p_keeper_id: keeper.profile_id,
              p_duplicate_id: dup.profile_id,
              p_merged_by: user.id,
            });
            if (error) throw error;
          }
          mergedCount++;
        } catch (mergeErr: any) {
          failedCount++;
          const msg = mergeErr?.message || String(mergeErr);
          failedReasons.push(`${group.profiles[0]?.full_name || group.groupKey}: ${msg}`);
          console.error(`Merge failed for group ${group.groupKey}:`, msg);
        }
      }
      setGroups(prev => prev.filter(g => !emptyGroups.some(eg => eg.groupKey === g.groupKey) || failedCount > 0));
      // Re-scan to get fresh data
      await scanForDuplicates();
      if (failedCount > 0 && failedReasons.length > 0) {
        toast.error(`${failedCount} group(s) failed`, {
          description: failedReasons.slice(0, 3).join('\n'),
          duration: 10000,
        });
      }
      if (mergedCount > 0) {
        toast.success(`Bulk merged ${mergedCount} group(s)`);
      }
    } catch (err: any) {
      toast.error('Bulk merge failed: ' + err.message);
    } finally {
      setBulkMerging(false);
    }
  };

  const formatDate = (d: string | null) => {
    if (!d) return '—';
    try { return format(new Date(d), 'dd MMM yyyy'); } catch { return d; }
  };

  // ──── No group selected: show scan + group list ────
  if (!selectedGroup) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Merge Duplicate Patients</h2>
            <p className="text-sm text-muted-foreground">
              Find and merge patient records that were accidentally registered twice.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {emptyGroups.length > 0 && (
              <Button
                variant="outline"
                onClick={() => setBulkConfirmOpen(true)}
                disabled={bulkMerging}
              >
                <Zap className="mr-2 h-4 w-4" />
                {bulkMerging ? 'Merging…' : `Merge All Empty (${emptyGroups.length})`}
              </Button>
            )}
            <Button onClick={scanForDuplicates} disabled={loading}>
              <Search className="mr-2 h-4 w-4" />
              {loading ? 'Scanning…' : 'Scan for Duplicates'}
            </Button>
          </div>
        </div>

        <PhoneConflictQueueCard clinicId={clinicId} />

        {mergeResult && (
          <Card className="border-scoring-excellent/30 bg-scoring-excellent/5">
            <CardContent className="flex items-center gap-3 py-4">
              <CheckCircle2 className="h-5 w-5 text-scoring-excellent" />
              <span className="text-sm font-medium">
                Merge completed — {mergeResult.total_rows_updated} records re-pointed across {mergeResult.duplicates_merged} duplicate(s).
              </span>
            </CardContent>
          </Card>
        )}

        {scanned && groups.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <CheckCircle2 className="h-10 w-10 text-scoring-excellent mb-3" />
              <p className="font-medium text-foreground">No duplicates found</p>
              <p className="text-sm text-muted-foreground mt-1">All patient records appear to be unique.</p>
            </CardContent>
          </Card>
        )}

        {groups.length > 0 && (
          <div className="space-y-3">
            <p className="text-sm font-medium text-muted-foreground">
              {groups.length} potential duplicate group{groups.length !== 1 && 's'} found
            </p>
            {groups.map((group) => {
              const isEmptyGroup = emptyGroups.some(eg => eg.groupKey === group.groupKey);
              return (
                <Card
                  key={group.groupKey}
                  className="cursor-pointer hover:border-primary/40 transition-colors"
                  onClick={() => selectGroup(group)}
                >
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {group.matchType === 'phone' ? 'Same Phone' : 'Same Name + DOB'}
                        </Badge>
                        {isEmptyGroup && (
                          <Badge variant="secondary" className="text-xs">
                            Safe to auto-merge
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">{group.profiles.length} records</span>
                    </div>
                    <div className="grid gap-2">
                      {group.profiles.map((p) => (
                        <div
                          key={p.profile_id}
                          className="flex items-center justify-between rounded-lg border border-border/50 px-3 py-2 text-sm"
                        >
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">{p.full_name || 'Unnamed'}</span>
                            {p.phone && <span className="text-muted-foreground text-xs">{p.phone}</span>}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            <span>{p.appointment_count} appts</span>
                            <span>{p.scan_count} scans</span>
                            <span>{p.invoice_count} invoices</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Bulk merge confirmation */}
        <AlertDialog open={bulkConfirmOpen} onOpenChange={setBulkConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Bulk Merge Empty Duplicates</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-3">
                  <p>
                    This will merge <strong>{emptyGroups.length} group(s)</strong> where all duplicate records have
                    zero appointments, scans, and invoices. The profile with the most activity in each group will be kept.
                  </p>
                  <p className="text-scoring-poor font-medium">This action cannot be undone.</p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleBulkMergeEmpty} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Merge All Empty Duplicates
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  // ──── Group selected: side-by-side comparison ────
  const duplicates = selectedGroup.profiles.filter(p => p.profile_id !== keeperId);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => setSelectedGroup(null)}>← Back</Button>
        <h2 className="text-lg font-semibold text-foreground">Compare & Merge</h2>
      </div>

      <p className="text-sm text-muted-foreground">
        Select the record to <strong>keep</strong>. All {duplicates.length} other record(s) will be merged into it, then deleted.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {selectedGroup.profiles.map((p) => {
          const isKeeper = p.profile_id === keeperId;
          return (
            <Card
              key={p.profile_id}
              className={`cursor-pointer transition-all ${
                isKeeper
                  ? 'ring-2 ring-primary border-primary/40'
                  : 'opacity-75 hover:opacity-100'
              }`}
              onClick={() => setKeeperId(p.profile_id)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{p.full_name || 'Unnamed'}</CardTitle>
                  {isKeeper && (
                    <Badge className="bg-primary text-primary-foreground text-xs">KEEP</Badge>
                  )}
                </div>
                <CardDescription className="text-xs">{p.phone || patientContactEmail(p.email) || 'No contact saved'}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{p.phone || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{patientContactEmail(p.email) || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>DOB: {formatDate(p.birth_date)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Registered: {formatDate(p.created_at)}</span>
                  </div>
                </div>

                <div className="border-t pt-3">
                  <p className="text-xs font-medium text-muted-foreground mb-2">Activity</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-center">
                    <div className="rounded-md bg-muted/50 p-2">
                      <p className="text-lg font-bold text-foreground">{p.appointment_count}</p>
                      <p className="text-[10px] text-muted-foreground">Appointments</p>
                    </div>
                    <div className="rounded-md bg-muted/50 p-2">
                      <p className="text-lg font-bold text-foreground">{p.scan_count}</p>
                      <p className="text-[10px] text-muted-foreground">Scans</p>
                    </div>
                    <div className="rounded-md bg-muted/50 p-2">
                      <p className="text-lg font-bold text-foreground">{p.invoice_count}</p>
                      <p className="text-[10px] text-muted-foreground">Invoices</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Button
          variant="destructive"
          disabled={!keeperId || duplicates.length === 0 || merging}
          onClick={() => setConfirmOpen(true)}
        >
          <GitMerge className="mr-2 h-4 w-4" />
          {merging ? 'Merging…' : `Merge ${duplicates.length} Duplicate(s)`}
        </Button>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Patient Merge</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>This will permanently merge {duplicates.length} duplicate record(s) into the keeper. All appointments, scans, invoices, and other data will be re-pointed.</p>
                <div className="rounded-md border p-3 text-sm space-y-1">
                  <p><strong>Keep:</strong> {selectedGroup.profiles.find(p => p.profile_id === keeperId)?.full_name}</p>
                  <p><strong>Delete ({duplicates.length}):</strong> {duplicates.map(d => d.full_name || 'Unnamed').join(', ')}</p>
                </div>
                <p className="text-scoring-poor font-medium">This action cannot be undone.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleMerge} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Merge & Delete {duplicates.length} Duplicate(s)
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
