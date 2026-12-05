import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Calendar, DollarSign, AlertTriangle, CheckCircle, TrendingUp, TrendingDown } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface CashRegister {
  id: string;
  register_date: string;
  opening_balance: number;
  expected_cash_in: number | null;
  expected_cash_out: number | null;
  expected_closing_balance: number | null;
  counted_cash: number | null;
  counted_card: number | null;
  counted_upi: number | null;
  counted_other: number | null;
  total_counted: number | null;
  cash_variance: number | null;
  status: string;
  opened_at: string | null;
  closed_at: string | null;
  closing_notes: string | null;
  variance_notes: string | null;
  variance_approved_by: string | null;
  branch_id: string | null;
  branch?: {
    branch_name: string;
  };
}

const CashReconciliation = () => {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [stats, setStats] = useState({
    totalRegisters: 0,
    openRegisters: 0,
    closedRegisters: 0,
    totalVariance: 0,
    positiveVariances: 0,
    negativeVariances: 0,
  });

  useEffect(() => {
    if (clinicId) {
      fetchRegisters();
      const interval = setInterval(fetchRegisters, 60_000);
      return () => clearInterval(interval);
    }
  }, [clinicId, selectedBranchId, dateFilter]);

  const fetchRegisters = async () => {
    if (!clinicId) return;
    setLoading(true);

    let query = supabase
      .from('cash_registers')
      .select(`
        *,
        branch:clinic_branches(branch_name)
      `)
      .eq('clinic_id', clinicId)
      .gte('register_date', format(subDays(new Date(dateFilter), 30), 'yyyy-MM-dd'))
      .lte('register_date', dateFilter)
      .order('register_date', { ascending: false });

    if (selectedBranchId) {
      query = query.eq('branch_id', selectedBranchId);
    }

    const { data, error } = await query;

    if (error) {
      toast.error('Failed to fetch cash registers');
    } else {
      setRegisters(data || []);
      calculateStats(data || []);
    }
    setLoading(false);
  };

  const calculateStats = (data: CashRegister[]) => {
    const open = data.filter(r => r.status === 'open').length;
    const closed = data.filter(r => r.status === 'closed').length;
    const totalVariance = data.reduce((sum, r) => sum + (r.cash_variance || 0), 0);
    const positive = data.filter(r => (r.cash_variance || 0) > 0).length;
    const negative = data.filter(r => (r.cash_variance || 0) < 0).length;

    setStats({
      totalRegisters: data.length,
      openRegisters: open,
      closedRegisters: closed,
      totalVariance,
      positiveVariances: positive,
      negativeVariances: negative,
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'open':
        return <Badge className="bg-green-100 text-green-800">Open</Badge>;
      case 'closed':
        return <Badge variant="secondary">Closed</Badge>;
      case 'reconciled':
        return <Badge className="bg-blue-100 text-blue-800">Reconciled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getVarianceBadge = (variance: number | null) => {
    if (variance === null || variance === 0) {
      return <Badge variant="outline">₹0</Badge>;
    }
    if (variance > 0) {
      return (
        <Badge className="bg-green-100 text-green-800 flex items-center gap-1">
          <TrendingUp className="h-3 w-3" />
          +₹{variance.toLocaleString()}
        </Badge>
      );
    }
    return (
      <Badge variant="destructive" className="flex items-center gap-1">
        <TrendingDown className="h-3 w-3" />
        -₹{Math.abs(variance).toLocaleString()}
      </Badge>
    );
  };

  // Set header actions
  useEffect(() => {
    setActions(
      <Input
        type="date"
        value={dateFilter}
        onChange={(e) => setDateFilter(e.target.value)}
        className="w-auto"
      />
    );
    return () => clearActions();
  }, [setActions, clearActions, dateFilter]);

  const [selectedRegister, setSelectedRegister] = useState<any | null>(null);
  const [approving, setApproving] = useState(false);

  const handleApproveVariance = async (regId: string) => {
    try {
      setApproving(true);
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase
        .from('cash_registers')
        .update({
          variance_approved_by: user?.id,
          variance_approved_at: new Date().toISOString(),
          manager_approved_by: user?.id,
          manager_approved_at: new Date().toISOString(),
        })
        .eq('id', regId);

      if (error) throw error;

      await supabase.from('financial_audit_trail').insert({
        clinic_id: clinicId,
        entity_type: 'cash_register',
        entity_id: regId,
        action: 'variance_reviewed',
        performed_by: user?.id,
        reason: 'Manager approved closeout variance',
      } as any);

      toast.success('Variance reviewed and approved by Manager.');
      setSelectedRegister(null);
      fetchRegisters();
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve variance');
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Total Registers</span>
            </div>
            <p className="text-2xl font-bold mt-1">{stats.totalRegisters}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="text-sm text-muted-foreground">Open</span>
            </div>
            <p className="text-2xl font-bold mt-1">{stats.openRegisters}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Total Variance</span>
            </div>
            <p className={cn(
              "text-2xl font-bold mt-1",
              stats.totalVariance > 0 && "text-green-600",
              stats.totalVariance < 0 && "text-red-600"
            )}>
              ₹{stats.totalVariance.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <span className="text-sm text-muted-foreground">Negative Variances</span>
            </div>
            <p className="text-2xl font-bold mt-1">{stats.negativeVariances}</p>
          </CardContent>
        </Card>
      </div>

      {/* Registers Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Cash Register History & Blind Closeouts</CardTitle>
          <Badge variant="outline" className="text-xs">
            Tamper-Proof Audit Enabled
          </Badge>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : registers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <DollarSign className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No cash register records found for this period.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead className="text-right">Opening</TableHead>
                  <TableHead className="text-right">Expected</TableHead>
                  <TableHead className="text-right">Counted</TableHead>
                  <TableHead className="text-right">Variance</TableHead>
                  <TableHead>Blind Audit</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {registers.map((register) => (
                  <TableRow key={register.id} className="hover:bg-muted/50 cursor-pointer" onClick={() => setSelectedRegister(register)}>
                    <TableCell className="font-medium">
                      {format(new Date(register.register_date), 'dd MMM yyyy')}
                    </TableCell>
                    <TableCell>
                      {register.branch?.branch_name || 'Main'}
                    </TableCell>
                    <TableCell className="text-right">
                      ₹{register.opening_balance.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      ₹{(register.expected_closing_balance || 0).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      ₹{(register.total_counted || 0).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      {getVarianceBadge(register.cash_variance)}
                    </TableCell>
                    <TableCell>
                      {(register as any).is_blind_verified ? (
                        <Badge className="bg-emerald-100 text-emerald-800 text-[10px]">
                          Blind Verified
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">
                          Standard
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(register.status)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRegister(register);
                        }}
                      >
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Inspection Dialog */}
      {selectedRegister && (
        <div className="fixed inset-0 z-modal bg-black/60 flex items-center justify-center p-4">
          <div className="bg-background rounded-lg border max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-semibold text-lg">Closeout Inspection</h3>
                <p className="text-xs text-muted-foreground">
                  {selectedRegister.branch?.branch_name || 'Clinic'} · {format(new Date(selectedRegister.register_date), 'dd MMMM yyyy')}
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setSelectedRegister(null)}>
                ✕
              </Button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-muted/40">
                <div>
                  <span className="text-xs text-muted-foreground block">Software Expected Cash</span>
                  <span className="font-semibold text-base">₹{(selectedRegister.expected_closing_balance || 0).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">Physical Cash Counted</span>
                  <span className="font-semibold text-base">₹{(selectedRegister.counted_cash || 0).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">Cash Variance</span>
                  <span className={cn("font-bold text-base", (selectedRegister.cash_variance || 0) < 0 ? 'text-rose-600' : (selectedRegister.cash_variance || 0) > 0 ? 'text-blue-600' : 'text-emerald-600')}>
                    {selectedRegister.cash_variance > 0 ? '+' : ''}₹{(selectedRegister.cash_variance || 0).toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">Non-Cash (Card/UPI/Other)</span>
                  <span className="font-semibold text-base">
                    ₹{((selectedRegister.total_counted || 0) - (selectedRegister.counted_cash || 0)).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Denominations breakdown */}
              {(selectedRegister as any).denomination_breakdown && Object.keys((selectedRegister as any).denomination_breakdown).length > 0 && (
                <div className="border rounded-lg p-3 space-y-1 bg-card">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-2">
                    Currency Denominations Handover
                  </span>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    {Object.entries((selectedRegister as any).denomination_breakdown).map(([denom, count]) => {
                      if (!count || Number(count) === 0) return null;
                      return (
                        <div key={denom} className="p-1.5 rounded bg-muted/40 flex justify-between">
                          <span>₹{denom}:</span>
                          <span className="font-mono font-medium">× {String(count)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Discrepancy reason */}
              {(selectedRegister as any).discrepancy_reason && (
                <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5">
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 block mb-1">
                    Cashier Discrepancy Explanation:
                  </span>
                  <p className="text-xs text-foreground italic">
                    "{(selectedRegister as any).discrepancy_reason}"
                  </p>
                </div>
              )}

              {/* Notes */}
              {selectedRegister.closing_notes && (
                <div className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Handover Notes:</span> {selectedRegister.closing_notes}
                </div>
              )}

              {/* Manager Sign-Off status */}
              <div className="pt-2 border-t">
                {(selectedRegister as any).manager_approved_at || selectedRegister.variance_approved_at ? (
                  <div className="flex items-center gap-2 text-emerald-600 text-xs font-medium">
                    <CheckCircle className="h-4 w-4" />
                    <span>Variance Reviewed & Approved by Management</span>
                  </div>
                ) : (selectedRegister.cash_variance || 0) !== 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs text-amber-600 font-medium">
                      ⚠️ This closeout has an active variance of ₹{(selectedRegister.cash_variance || 0).toLocaleString()} requiring management sign-off.
                    </p>
                    <Button
                      size="sm"
                      className="w-full text-xs"
                      onClick={() => handleApproveVariance(selectedRegister.id)}
                      disabled={approving}
                    >
                      {approving ? 'Approving...' : 'Sign Off & Approve Variance'}
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-emerald-600 text-xs">
                    <CheckCircle className="h-4 w-4" />
                    <span>Balanced Closeout — No variance approval required.</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button size="sm" variant="outline" onClick={() => setSelectedRegister(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CashReconciliation;
