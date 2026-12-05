/**
 * SettlementAuditLogs
 * Read-only viewer for `invoice_settlement_audit` — every payment/settlement write
 * with its original totals, GST/discount recalculation inputs, snapped outputs and
 * resulting balance. Supports filtering by invoice, patient, user, action and date
 * range, plus a CSV export of the filtered rows for reconciliation.
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Download, Loader2, RotateCcw, Search } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { needsReconcile, reconcileInvoiceIfNeeded } from '@/components/billing/reconcileInvoice';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';

interface AuditRow {
  id: string;
  created_at: string;
  invoice_id: string | null;
  invoice_number: string | null;
  patient_id: string | null;
  performed_by: string | null;
  action: string;
  source: string;
  original_total: number | null;
  original_taxable: number | null;
  original_tax: number | null;
  original_discount: number | null;
  previously_paid: number | null;
  collected_amount: number | null;
  settle_amount: number | null;
  recalc_taxable: number | null;
  recalc_tax: number | null;
  recalc_cgst: number | null;
  recalc_sgst: number | null;
  recalc_igst: number | null;
  reverse_discount: number | null;
  snapped_total: number | null;
  final_paid: number | null;
  final_balance: number | null;
  payment_status: string | null;
  tolerance_applied: boolean | null;
  payment_methods: unknown;
}

const ACTIONS = [
  { value: 'all', label: 'All actions' },
  { value: 'settle_override', label: 'Settle override' },
  { value: 'payment_recorded', label: 'Payment recorded' },
  { value: 'invoice_created', label: 'Invoice created' },
  { value: 'supplementary_payment', label: 'Supplementary payment' },
  { value: 'status_update', label: 'Status update' },
];

const money = (v: number | null | undefined) =>
  v === null || v === undefined ? '—' : `₹${Number(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const todayISO = () => format(new Date(), 'yyyy-MM-dd');
const monthAgoISO = () => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return format(d, 'yyyy-MM-dd');
};

export default function SettlementAuditLogs() {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;

  const [fromDate, setFromDate] = useState(monthAgoISO());
  const [toDate, setToDate] = useState(todayISO());
  const [action, setAction] = useState('all');
  const [invoiceQuery, setInvoiceQuery] = useState('');
  const [patientQuery, setPatientQuery] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [reconciling, setReconciling] = useState(false);

  /** Scan the clinic's open invoices and snap rounding-only residuals to zero. */
  const runReconcile = async () => {
    if (!clinicId) return;
    setReconciling(true);
    try {
      const { data: rows, error } = await supabase
        .from('invoices')
        .select('id, invoice_number, clinic_id, patient_id, total_amount, paid_amount, payment_status, status')
        .eq('clinic_id', clinicId)
        .gt('paid_amount', 0)
        .limit(500);
      if (error) throw error;

      let fixed = 0;
      for (const row of (rows as any[]) ?? []) {
        if (!needsReconcile(row)) continue;
        const res = await reconcileInvoiceIfNeeded(row, clinicId, 'admin_manual_reconcile');
        if (res.reconciled) fixed += 1;
      }
      toast.success(fixed ? `Reconciled ${fixed} invoice${fixed > 1 ? 's' : ''}` : 'No invoices needed reconciliation');
      refetch();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || 'Reconciliation failed');
    } finally {
      setReconciling(false);
    }
  };


  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['settlement-audit', clinicId, fromDate, toDate, action],
    enabled: !!clinicId,
    queryFn: async () => {
      const sel = (s: string): string => s;
      let q = supabase
        .from('invoice_settlement_audit' as any)
        .select(sel('*'))
        .eq('clinic_id', clinicId as string)
        .gte('created_at', `${fromDate}T00:00:00`)
        .lte('created_at', `${toDate}T23:59:59`)
        .order('created_at', { ascending: false })
        .limit(1000);
      if (action !== 'all') q = q.eq('action', action);

      const { data: rows, error } = await q.returns<AuditRow[]>();
      if (error) throw error;

      const ids = Array.from(
        new Set([
          ...(rows || []).map(r => r.patient_id).filter(Boolean),
          ...(rows || []).map(r => r.performed_by).filter(Boolean),
        ]),
      ) as string[];

      const names = new Map<string, string>();
      if (ids.length) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', ids);
        (profiles || []).forEach((p: any) => names.set(p.id, p.full_name || ''));
      }

      return { rows: rows || [], names };
    },
  });

  const rows = data?.rows || [];
  const names = data?.names || new Map<string, string>();

  const filtered = useMemo(() => {
    const inv = invoiceQuery.trim().toLowerCase();
    const pat = patientQuery.trim().toLowerCase();
    const usr = userQuery.trim().toLowerCase();
    return rows.filter(r => {
      if (inv && !(r.invoice_number || '').toLowerCase().includes(inv) && !(r.invoice_id || '').toLowerCase().includes(inv)) return false;
      if (pat) {
        const name = (r.patient_id ? names.get(r.patient_id) || '' : '').toLowerCase();
        if (!name.includes(pat) && !(r.patient_id || '').toLowerCase().includes(pat)) return false;
      }
      if (usr) {
        const name = (r.performed_by ? names.get(r.performed_by) || '' : '').toLowerCase();
        if (!name.includes(usr) && !(r.performed_by || '').toLowerCase().includes(usr)) return false;
      }
      return true;
    });
  }, [rows, names, invoiceQuery, patientQuery, userQuery]);

  const pagination = useTablePagination(filtered, 25);

  const totals = useMemo(() => ({
    collected: filtered.reduce((s, r) => s + Number(r.collected_amount || 0), 0),
    adjusted: filtered.reduce((s, r) => s + (Number(r.original_total || 0) - Number(r.snapped_total ?? r.original_total ?? 0)), 0),
    balance: filtered.reduce((s, r) => s + Number(r.final_balance || 0), 0),
  }), [filtered]);

  const exportCsv = () => {
    if (!filtered.length) {
      toast.error('No rows to export for the selected filters');
      return;
    }
    const headers = [
      'Date/Time', 'Action', 'Source', 'Invoice No', 'Invoice ID', 'Patient', 'Performed By',
      'Original Total', 'Original Taxable', 'Original Tax', 'Original Discount', 'Previously Paid',
      'Collected', 'Settle Amount', 'Recalc Taxable', 'Recalc Tax', 'CGST', 'SGST', 'IGST',
      'Reverse Discount', 'Snapped Total', 'Final Paid', 'Final Balance', 'Payment Status',
      'Tolerance Applied', 'Payment Methods',
    ];
    const esc = (v: unknown) => {
      const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [headers.join(',')];
    filtered.forEach(r => {
      lines.push([
        format(new Date(r.created_at), 'yyyy-MM-dd HH:mm:ss'),
        r.action, r.source, r.invoice_number, r.invoice_id,
        r.patient_id ? names.get(r.patient_id) || r.patient_id : '',
        r.performed_by ? names.get(r.performed_by) || r.performed_by : '',
        r.original_total, r.original_taxable, r.original_tax, r.original_discount, r.previously_paid,
        r.collected_amount, r.settle_amount, r.recalc_taxable, r.recalc_tax, r.recalc_cgst, r.recalc_sgst,
        r.recalc_igst, r.reverse_discount, r.snapped_total, r.final_paid, r.final_balance,
        r.payment_status, r.tolerance_applied ? 'Yes' : 'No', r.payment_methods,
      ].map(esc).join(','));
    });

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `settlement-audit_${fromDate}_to_${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} audit rows`);
  };

  const resetFilters = () => {
    setFromDate(monthAgoISO());
    setToDate(todayISO());
    setAction('all');
    setInvoiceQuery('');
    setPatientQuery('');
    setUserQuery('');
  };

  return (
    <div className="space-y-4">
      <Card className="card-minimal">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Settlement Audit Log</CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={resetFilters}>
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Reset
              </Button>
              <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
                {isFetching ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Search className="w-3.5 h-3.5 mr-1.5" />}
                Refresh
              </Button>
              <Button variant="outline" size="sm" onClick={runReconcile} disabled={reconciling}>
                {reconciling ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5 mr-1.5" />}
                Reconcile balances
              </Button>

              <Button size="sm" onClick={exportCsv}>
                <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">From</Label>
              <Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="h-9" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To</Label>
              <Input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="h-9" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Action</Label>
              <Select value={action} onValueChange={setAction}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ACTIONS.map(a => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Invoice</Label>
              <Input placeholder="INV-26-000110" value={invoiceQuery} onChange={e => setInvoiceQuery(e.target.value)} className="h-9" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Patient</Label>
              <Input placeholder="Name or ID" value={patientQuery} onChange={e => setPatientQuery(e.target.value)} className="h-9" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">User</Label>
              <Input placeholder="Name or ID" value={userQuery} onChange={e => setUserQuery(e.target.value)} className="h-9" />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 mt-4 text-xs text-muted-foreground">
            <span>{filtered.length} entries</span>
            <span>Collected: <span className="font-semibold text-foreground">{money(totals.collected)}</span></span>
            <span>Total adjusted down: <span className="font-semibold text-foreground">{money(totals.adjusted)}</span></span>
            <span>Outstanding: <span className="font-semibold text-foreground">{money(totals.balance)}</span></span>
          </div>
        </CardContent>
      </Card>

      <Card className="card-minimal">
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Loading audit entries…
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              No settlement audit entries for the selected filters.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap">Date/Time</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead className="text-right">Original</TableHead>
                  <TableHead className="text-right">Taxable → GST</TableHead>
                  <TableHead className="text-right">Collected</TableHead>
                  <TableHead className="text-right">Snapped Total</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.paginatedData.map(r => (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {format(new Date(r.created_at), 'dd MMM yy, HH:mm')}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <Badge variant={r.action === 'settle_override' ? 'default' : 'secondary'} className="w-fit text-[10px]">
                          {r.action.replace(/_/g, ' ')}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground">{r.source}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">{r.invoice_number || '—'}</TableCell>
                    <TableCell className="text-xs">{r.patient_id ? names.get(r.patient_id) || 'Patient' : '—'}</TableCell>
                    <TableCell className="text-xs">{r.performed_by ? names.get(r.performed_by) || 'Staff member' : '—'}</TableCell>
                    <TableCell className="text-right text-xs">{money(r.original_total)}</TableCell>
                    <TableCell className="text-right text-xs">
                      {money(r.recalc_taxable)} <span className="text-muted-foreground">→</span> {money(r.recalc_tax)}
                    </TableCell>
                    <TableCell className="text-right text-xs font-medium">{money(r.collected_amount)}</TableCell>
                    <TableCell className="text-right text-xs">
                      {money(r.snapped_total)}
                      {r.tolerance_applied && <Badge variant="outline" className="ml-1 text-[9px]">snapped</Badge>}
                    </TableCell>
                    <TableCell className="text-right text-xs">{money(r.final_balance)}</TableCell>
                    <TableCell className="text-xs">{r.payment_status || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {filtered.length > 0 && (
        <DataPagination
          currentPage={pagination.currentPage}
          totalItems={pagination.totalItems}
          pageSize={pagination.pageSize}
          onPageChange={pagination.setCurrentPage}
          onPageSizeChange={pagination.setPageSize}
        />
      )}
    </div>
  );
}
