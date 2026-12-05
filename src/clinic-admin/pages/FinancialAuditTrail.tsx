import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useFinancialPermissions } from '@/hooks/useFinancialPermissions';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  ShieldCheck,
  Search,
  Filter,
  RefreshCw,
  AlertTriangle,
  Receipt,
  Percent,
  Lock,
  Calendar,
  User,
  Clock,
  CheckCircle2,
  FileText,
  Eye,
  ShieldAlert,
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

interface AuditTrailRow {
  id: string;
  clinic_id: string;
  branch_id: string | null;
  entity_type: string;
  entity_id: string;
  action: string;
  performed_by: string | null;
  employee_code: string | null;
  employee_name: string | null;
  role_at_action: string | null;
  old_values: any | null;
  new_values: any | null;
  reason: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: any | null;
  created_at: string;
}

const ACTION_CONFIG: Record<
  string,
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  invoice_voided: {
    label: 'Invoice Voided',
    badgeClass: 'bg-rose-500/15 text-rose-700 border-rose-200 dark:text-rose-400',
    icon: AlertTriangle,
  },
  discount_overridden: {
    label: 'Discount Override',
    badgeClass: 'bg-amber-500/15 text-amber-700 border-amber-200 dark:text-amber-400',
    icon: Percent,
  },
  blind_closeout_submitted: {
    label: 'Blind Closeout (EOD)',
    badgeClass: 'bg-blue-500/15 text-blue-700 border-blue-200 dark:text-blue-400',
    icon: Lock,
  },
  variance_reviewed: {
    label: 'Variance Approved',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 border-emerald-200 dark:text-emerald-400',
    icon: CheckCircle2,
  },
  invoice_created: {
    label: 'Invoice Created',
    badgeClass: 'bg-muted text-muted-foreground',
    icon: Receipt,
  },
  refund_approved: {
    label: 'Refund Approved',
    badgeClass: 'bg-purple-500/15 text-purple-700 border-purple-200 dark:text-purple-400',
    icon: Receipt,
  },
};

export default function FinancialAuditTrail() {
  const { clinicId } = useClinicAdminAuth();
  const { isManagerOrAccountant, isOwner } = useFinancialPermissions(clinicId || undefined);

  const [logs, setLogs] = useState<AuditTrailRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [selectedEntry, setSelectedEntry] = useState<AuditTrailRow | null>(null);

  const fetchLogs = async () => {
    if (!clinicId) return;
    setLoading(true);

    try {
      let query = supabase
        .from('financial_audit_trail')
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(250);

      if (actionFilter !== 'all') {
        query = query.eq('action', actionFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      setLogs((data as AuditTrailRow[]) || []);
    } catch (err: any) {
      console.error('Error fetching financial audit trail:', err);
      toast.error('Failed to load financial audit trail');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [clinicId, actionFilter]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((log) => {
      const actor = (log.employee_name || '').toLowerCase();
      const reason = (log.reason || '').toLowerCase();
      const action = (log.action || '').toLowerCase();
      const entity = JSON.stringify(log.metadata || {}).toLowerCase();
      return actor.includes(q) || reason.includes(q) || action.includes(q) || entity.includes(q);
    });
  }, [logs, search]);

  const metrics = useMemo(() => {
    const voids = logs.filter((l) => l.action === 'invoice_voided').length;
    const discounts = logs.filter((l) => l.action === 'discount_overridden').length;
    const closeouts = logs.filter((l) => l.action === 'blind_closeout_submitted').length;
    const variances = logs.filter(
      (l) => l.action === 'blind_closeout_submitted' && l.new_values?.cash_variance !== 0
    ).length;

    return { total: logs.length, voids, discounts, closeouts, variances };
  }, [logs]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Financial Audit Trail</h1>
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 border-emerald-300 text-xs">
              <ShieldCheck className="h-3.5 w-3.5 mr-1 text-emerald-600" />
              Immutable & Sealed
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Cryptographically enforced log of all invoice voids, discount overrides, and cash drawer reconciliations.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={fetchLogs} disabled={loading} className="self-start">
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh Audit Trail
        </Button>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="border shadow-sm">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase">Total Audited Events</span>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-bold mt-1">{metrics.total}</p>
          </CardContent>
        </Card>

        <Card className="border shadow-sm">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-rose-600 uppercase">Voided Invoices</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            </div>
            <p className="text-2xl font-bold mt-1 text-rose-600">{metrics.voids}</p>
          </CardContent>
        </Card>

        <Card className="border shadow-sm">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-600 uppercase">Discount Overrides</span>
              <Percent className="h-4 w-4 text-amber-600" />
            </div>
            <p className="text-2xl font-bold mt-1 text-amber-600">{metrics.discounts}</p>
          </CardContent>
        </Card>

        <Card className="border shadow-sm">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-600 uppercase">EOD Closeouts</span>
              <Lock className="h-4 w-4 text-blue-600" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <p className="text-2xl font-bold text-blue-600">{metrics.closeouts}</p>
              {metrics.variances > 0 && (
                <span className="text-xs text-rose-600 font-medium">({metrics.variances} with variance)</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by staff, reason, invoice..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="w-full sm:w-56 h-9 text-xs">
              <SelectValue placeholder="Filter Action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Financial Events</SelectItem>
              <SelectItem value="invoice_voided">Voided Invoices</SelectItem>
              <SelectItem value="discount_overridden">Discount Overrides</SelectItem>
              <SelectItem value="blind_closeout_submitted">Blind Closeouts (EOD)</SelectItem>
              <SelectItem value="variance_reviewed">Variance Approvals</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Audit Log Table */}
      <Card className="border shadow-sm">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground gap-3">
              <RefreshCw className="h-5 w-5 animate-spin text-primary" />
              <span>Loading immutable audit records...</span>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-16 px-4">
              <ShieldCheck className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-sm font-medium text-foreground">No financial audit records found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Voided bills, discount adjustments, and EOD closeouts will appear here permanently.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 text-xs">
                    <TableHead className="w-40">Timestamp</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Staff Member & Role</TableHead>
                    <TableHead>Entity / Reference</TableHead>
                    <TableHead>Audit Reason / Details</TableHead>
                    <TableHead className="text-right">Inspection</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.map((log) => {
                    const cfg = ACTION_CONFIG[log.action] || {
                      label: log.action,
                      badgeClass: 'bg-muted text-muted-foreground',
                      icon: FileText,
                    };
                    const Icon = cfg.icon;
                    const eventDate = new Date(log.created_at);

                    return (
                      <TableRow key={log.id} className="hover:bg-muted/40 text-sm">
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          <div className="font-medium text-foreground">
                            {format(eventDate, 'dd MMM yyyy')}
                          </div>
                          <div className="text-[11px] font-mono">
                            {format(eventDate, 'hh:mm:ss a')}
                          </div>
                        </TableCell>

                        <TableCell>
                          <Badge variant="outline" className={`text-xs gap-1.5 font-medium ${cfg.badgeClass}`}>
                            <Icon className="h-3 w-3" />
                            {cfg.label}
                          </Badge>
                        </TableCell>

                        <TableCell>
                          <div className="font-medium text-foreground text-xs">
                            {log.employee_name || 'Staff User'}
                          </div>
                          <Badge variant="secondary" className="text-[10px] capitalize h-4 px-1 mt-0.5">
                            {log.role_at_action || 'Staff'}
                          </Badge>
                        </TableCell>

                        <TableCell className="text-xs">
                          {log.metadata?.invoice_number ? (
                            <span className="font-mono font-medium text-primary">
                              Inv #{log.metadata.invoice_number}
                            </span>
                          ) : log.metadata?.register_date ? (
                            <span className="font-mono text-muted-foreground">
                              Till {log.metadata.register_date}
                            </span>
                          ) : (
                            <span className="text-muted-foreground font-mono">
                              {log.entity_type}
                            </span>
                          )}
                        </TableCell>

                        <TableCell className="text-xs max-w-xs truncate text-muted-foreground">
                          {log.reason ? (
                            <span className="text-foreground italic">"{log.reason}"</span>
                          ) : (
                            <span className="text-muted-foreground/60">—</span>
                          )}
                        </TableCell>

                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs gap-1"
                            onClick={() => setSelectedEntry(log)}
                          >
                            <Eye className="h-3 w-3" />
                            Inspect
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detailed Diff / Inspection Dialog */}
      {selectedEntry && (
        <Dialog open={Boolean(selectedEntry)} onOpenChange={() => setSelectedEntry(null)}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Immutable Audit Record Inspection
              </DialogTitle>
              <DialogDescription className="text-xs">
                Sealed ID: <span className="font-mono">{selectedEntry.id}</span>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-muted/40">
                <div>
                  <span className="text-muted-foreground block">Event Action</span>
                  <span className="font-semibold text-sm capitalize">
                    {selectedEntry.action.replace(/_/g, ' ')}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Timestamp (UTC)</span>
                  <span className="font-mono text-xs">{selectedEntry.created_at}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Actor Name & Role</span>
                  <span className="font-medium text-foreground">
                    {selectedEntry.employee_name || 'Staff'} ({selectedEntry.role_at_action || 'user'})
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Entity Reference</span>
                  <span className="font-mono text-foreground">
                    {selectedEntry.entity_type} ({selectedEntry.entity_id})
                  </span>
                </div>
              </div>

              {selectedEntry.reason && (
                <div className="p-3 rounded-lg border border-primary/20 bg-primary/5">
                  <span className="font-semibold text-primary block mb-1">Mandatory Stated Reason:</span>
                  <p className="text-foreground italic">"{selectedEntry.reason}"</p>
                </div>
              )}

              {/* Old vs New Values Diff */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="border rounded-lg p-3 space-y-1 bg-card">
                  <span className="font-semibold uppercase tracking-wider text-muted-foreground block mb-1">
                    Previous State (Before Action)
                  </span>
                  <pre className="text-[11px] font-mono bg-muted/30 p-2 rounded overflow-x-auto">
                    {JSON.stringify(selectedEntry.old_values || {}, null, 2)}
                  </pre>
                </div>

                <div className="border rounded-lg p-3 space-y-1 bg-card">
                  <span className="font-semibold uppercase tracking-wider text-emerald-600 block mb-1">
                    New State (After Action)
                  </span>
                  <pre className="text-[11px] font-mono bg-muted/30 p-2 rounded overflow-x-auto">
                    {JSON.stringify(selectedEntry.new_values || {}, null, 2)}
                  </pre>
                </div>
              </div>

              {/* Metadata */}
              {selectedEntry.metadata && Object.keys(selectedEntry.metadata).length > 0 && (
                <div className="border rounded-lg p-3 space-y-1 bg-card">
                  <span className="font-semibold uppercase tracking-wider text-muted-foreground block mb-1">
                    Extended Metadata
                  </span>
                  <pre className="text-[11px] font-mono bg-muted/30 p-2 rounded overflow-x-auto">
                    {JSON.stringify(selectedEntry.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
