import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RotateCcw,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Copy,
  Users,
  ShieldAlert,
  Download,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

interface BulkImportSession {
  id: string;
  clinic_id: string | null;
  import_type: string;
  file_name: string | null;
  total_rows: number;
  successful_rows: number;
  failed_rows: number;
  created_record_ids: Record<string, any> | null;
  imported_by: string | null;
  status: 'completed' | 'rolled_back' | 'failed';
  rolled_back_at: string | null;
  rolled_back_by: string | null;
  notes: string | null;
  created_at: string;
}

export default function BulkImportManagement() {
  const [sessions, setSessions] = useState<BulkImportSession[]>([]);
  const [clinicNames, setClinicNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'rolled_back'>('all');

  // Rollback confirmation modal state
  const [selectedSession, setSelectedSession] = useState<BulkImportSession | null>(null);
  const [rollingBack, setRollingBack] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('bulk_import_sessions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      const list = (data as BulkImportSession[]) || [];
      setSessions(list);

      // Fetch clinic names
      const clinicIds = Array.from(new Set(list.map((s) => s.clinic_id).filter(Boolean))) as string[];
      if (clinicIds.length > 0) {
        const { data: clinics } = await supabase
          .from('clinics')
          .select('id, clinic_name')
          .in('id', clinicIds);
        if (clinics) {
          const map: Record<string, string> = {};
          clinics.forEach((c: any) => {
            map[c.id] = c.clinic_name;
          });
          setClinicNames(map);
        }
      }
    } catch (err: any) {
      console.error('Failed to load bulk import sessions:', err);
      toast.error('Failed to load bulk import sessions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleRollback = async () => {
    if (!selectedSession) return;
    setRollingBack(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const adminId = userData?.user?.id || null;

      const { data, error } = await supabase.rpc('rollback_bulk_import', {
        p_session_id: selectedSession.id,
        p_admin_id: adminId,
      });

      if (error) throw error;

      const summary = (data ?? {}) as {
        removed_relationships?: number;
        removed_referrals?: number;
        removed_profiles?: number;
      };

      toast.success(
        `Rollback successful: removed ${summary.removed_relationships ?? 0} relationship(s), ${
          summary.removed_referrals ?? 0
        } referral record(s), and ${summary.removed_profiles ?? 0} profile(s).`
      );

      setSelectedSession(null);
      await loadSessions();
    } catch (err: any) {
      console.error('Rollback error:', err);
      toast.error(err?.message || 'Rollback failed');
    } finally {
      setRollingBack(false);
    }
  };

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const clinicName = s.clinic_id ? clinicNames[s.clinic_id]?.toLowerCase() || '' : '';
      return (
        s.id.toLowerCase().includes(q) ||
        s.import_type.toLowerCase().includes(q) ||
        clinicName.includes(q)
      );
    });
  }, [sessions, statusFilter, search, clinicNames]);

  const stats = useMemo(() => {
    const total = sessions.length;
    const completed = sessions.filter((s) => s.status === 'completed').length;
    const rolledBack = sessions.filter((s) => s.status === 'rolled_back').length;
    const totalImported = sessions.reduce((acc, s) => acc + (s.successful_rows || 0), 0);
    return { total, completed, rolledBack, totalImported };
  }, [sessions]);

  return (
    <div className="space-y-6 p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            Bulk Import & Rollback Management
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Audit logs of all bulk patient import sessions with one-click safe batch rollback.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadSessions} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Total Import Sessions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Active Batches
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-scoring-excellent">{stats.completed}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Rolled Back Batches
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-category-cosmetic">{stats.rolledBack}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Total Patients Created
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{stats.totalImported}</div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by Session ID or clinic name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9 text-xs"
              />
            </div>
            <div className="flex items-center gap-1 text-xs">
              <Button
                variant={statusFilter === 'all' ? 'default' : 'outline'}
                size="sm"
                className="h-8 text-xs"
                onClick={() => setStatusFilter('all')}
              >
                All ({sessions.length})
              </Button>
              <Button
                variant={statusFilter === 'completed' ? 'default' : 'outline'}
                size="sm"
                className="h-8 text-xs"
                onClick={() => setStatusFilter('completed')}
              >
                Active ({stats.completed})
              </Button>
              <Button
                variant={statusFilter === 'rolled_back' ? 'default' : 'outline'}
                size="sm"
                className="h-8 text-xs"
                onClick={() => setStatusFilter('rolled_back')}
              >
                Rolled Back ({stats.rolledBack})
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[180px]">Session ID</TableHead>
                  <TableHead>Date & Time</TableHead>
                  <TableHead>Clinic</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead className="text-center">Total</TableHead>
                  <TableHead className="text-center text-scoring-excellent">Successful</TableHead>
                   <TableHead className="text-center text-category-cosmetic">File Name</TableHead>
                   <TableHead className="text-center text-scoring-poor">Failed</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" />
                      <span className="text-xs text-muted-foreground mt-2 block">Loading sessions...</span>
                    </TableCell>
                  </TableRow>
                ) : filteredSessions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center py-8 text-xs text-muted-foreground">
                      No import sessions found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredSessions.map((s) => {
                    const clinicName = s.clinic_id ? clinicNames[s.clinic_id] || 'Unknown' : 'System Wide';
                    const isRolledBack = s.status === 'rolled_back';
                    const isCompleted = s.status === 'completed';

                    return (
                      <TableRow key={s.id}>
                        <TableCell className="font-mono text-xs">
                          <div className="flex items-center gap-1">
                            <span className="truncate max-w-[120px]" title={s.id}>
                              {s.id.slice(0, 8)}...
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-5 w-5"
                              onClick={() => {
                                navigator.clipboard.writeText(s.id);
                                toast.success('Session ID copied to clipboard');
                              }}
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap">
                          {new Date(s.created_at).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </TableCell>
                        <TableCell className="text-xs font-medium">{clinicName}</TableCell>
                        <TableCell className="text-xs capitalize">{(s as any).import_type || '—'}</TableCell>
                        <TableCell className="text-xs text-center font-medium">{s.total_rows}</TableCell>
                        <TableCell className="text-xs text-center font-semibold text-scoring-excellent">
                          {(s as any).successful_rows ?? 0}
                        </TableCell>
                        <TableCell className="text-xs text-center font-semibold text-category-cosmetic">
                          {(s as any).file_name ? <span className="text-[10px] truncate max-w-[80px] block" title={(s as any).file_name}>{(s as any).file_name}</span> : '—'}
                        </TableCell>
                        <TableCell className="text-xs text-center text-scoring-poor">
                          {(s as any).failed_rows ?? 0}
                        </TableCell>
                        <TableCell>
                          {isCompleted && (
                            <Badge variant="outline" className="bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30">
                              <CheckCircle2 className="h-3 w-3 mr-1" /> Active
                            </Badge>
                          )}
                          {isRolledBack && (
                            <Badge variant="outline" className="bg-muted text-muted-foreground border-muted">
                              <RotateCcw className="h-3 w-3 mr-1" /> Rolled Back
                            </Badge>
                          )}
                          {s.status === 'failed' && (
                            <Badge variant="destructive">
                              <XCircle className="h-3 w-3 mr-1" /> Failed
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {isCompleted && ((s as any).successful_rows > 0) ? (
                            <Button
                              variant="destructive"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => setSelectedSession(s)}
                            >
                              <RotateCcw className="h-3 w-3 mr-1" /> Rollback
                            </Button>
                          ) : isRolledBack ? (
                            <span className="text-[11px] text-muted-foreground">
                              Rolled back {s.rolled_back_at ? new Date(s.rolled_back_at).toLocaleDateString() : ''}
                            </span>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Rollback Confirmation Dialog */}
      <Dialog open={!!selectedSession} onOpenChange={(o) => !o && setSelectedSession(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" /> Confirm Import Rollback
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to rollback this bulk import session?
            </DialogDescription>
          </DialogHeader>

          {selectedSession && (
            <div className="space-y-3 py-2 text-xs">
              <div className="rounded-md bg-muted/60 p-3 space-y-1.5 border">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Session ID:</span>
                  <span className="font-mono font-medium">{selectedSession.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created Date:</span>
                  <span>{new Date(selectedSession.created_at).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                   <span className="text-muted-foreground">Import Type:</span>
                   <span className="capitalize">{(selectedSession as any).import_type || 'patients'}</span>
                 </div>
                 <div className="flex justify-between">
                   <span className="text-muted-foreground">Successful Rows:</span>
                   <span className="font-semibold">{(selectedSession as any).successful_rows ?? 0}</span>
                 </div>
                 <div className="flex justify-between">
                   <span className="text-muted-foreground">Failed Rows:</span>
                   <span className="font-semibold text-destructive">{(selectedSession as any).failed_rows ?? 0}</span>
                 </div>
              </div>

              {/* Persisted failure reasons — the only way to know why rows did not land */}
              {Object.keys(((selectedSession as any).failure_summary || {}) as Record<string, number>).length > 0 && (
                <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 space-y-2">
                  <p className="font-semibold text-destructive">Failure reasons</p>
                  <ul className="space-y-1">
                    {Object.entries((selectedSession as any).failure_summary as Record<string, number>)
                      .sort((a, b) => b[1] - a[1])
                      .map(([reason, count]) => (
                        <li key={reason} className="flex items-start justify-between gap-3">
                          <span className="text-muted-foreground break-words">{reason}</span>
                          <Badge variant="outline" className="shrink-0">{count}</Badge>
                        </li>
                      ))}
                  </ul>
                  {Array.isArray((selectedSession as any).failures) && (selectedSession as any).failures.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const rows = (selectedSession as any).failures as any[];
                        const header = 'spreadsheet_row,name,phone,email,status,reason\n';
                        const body = rows
                          .map((r) =>
                            [r.row, r.name, r.phone, r.email, r.status, r.reason]
                              .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
                              .join(','),
                          )
                          .join('\n');
                        const url = URL.createObjectURL(new Blob([header + body], { type: 'text/csv' }));
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `import-failures-${selectedSession.id}.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                    >
                      <Download className="h-3.5 w-3.5 mr-1" /> Download failed rows
                    </Button>
                  )}
                </div>
              )}

              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-md text-amber-700 dark:text-amber-400 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                  <span>Important Rollback Rules</span>
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  <li>Clinic relationships created in this batch will be unlinked.</li>
                  <li>Referral source entries from this batch will be removed.</li>
                  <li>
                    Orphan patient profiles created in this session with no other clinic ties will be purged.
                  </li>
                  <li>This action is permanent and recorded in the audit log.</li>
                </ul>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedSession(null)}
              disabled={rollingBack}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleRollback}
              disabled={rollingBack}
            >
              {rollingBack ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Rolling back...
                </>
              ) : (
                <>
                  <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                  Confirm Rollback
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
