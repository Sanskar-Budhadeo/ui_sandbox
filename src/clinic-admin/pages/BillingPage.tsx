import { ExportButtons } from '@/components/common/ExportButtons';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  Plus, Search, FileText, CreditCard, Loader2, IndianRupee, Receipt, Eye,
} from 'lucide-react';
import { QuickInvoiceSheet } from '@/components/billing/QuickInvoiceSheet';
import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';
import { collectInvoicePayment } from '@/lib/billing/collectInvoicePayment';
import { selectByIds } from '@/lib/billing/fetchAllInvoices';
import { InvoiceViewDialog } from '@/components/calendar/InvoiceViewDialog';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';
import { useClinicBranding } from '@/hooks/useClinicBranding';

interface Invoice {
  id: string;
  invoice_number: string;
  invoice_date: string;
  patient_id: string;
  subtotal: number;
  discount_amount: number;
  discount_percent: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  balance_amount: number;
  status: string;
  invoice_type: string;
  doctor_id: string | null;
  therapist_id: string | null;
  branch_id: string | null;
  referral_source_id: string | null;
  patient?: { full_name: string; phone: string };
  doctor_name?: string;
  therapist_name?: string;
  branch_name?: string;
  referral_name?: string;
}

export default function BillingPage() {
  const { clinic } = useClinic();
  const permissions = useClinicActionPermissions(clinic?.id);
  const { branding } = useClinicBranding(clinic?.id);
  const { user } = useAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { selectedBranchId } = useBranchFilter();
  const [searchParams] = useSearchParams();
  const urlPatientId = searchParams.get('patientId') || undefined;
  const urlAppointmentId = searchParams.get('appointmentId') || undefined;
  const urlInvoiceId = searchParams.get('invoiceId');

  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(!!urlPatientId && !urlInvoiceId);
  const [viewInvoice, setViewInvoice] = useState<any>(null);
  const [loadingInvoiceId, setLoadingInvoiceId] = useState<string | null>(null);
  const collectionId = React.useRef(crypto.randomUUID());
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [quickCollectOpen, setQuickCollectOpen] = useState(false);
  const [quickCollectInvoiceId, setQuickCollectInvoiceId] = useState<string | undefined>(undefined);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [saving, setSaving] = useState(false);

  // Payment state (for Record Payment dialog)
  const [payment, setPayment] = useState({
    amount: 0, payment_method: 'cash', payment_reference: '', notes: '',
  });

  const createInvoiceDisabledReason = !clinic?.id
    ? 'Select or configure a clinic first to create invoices or collect payments.'
    : permissions.loading
      ? 'Checking billing permissions...'
      : !permissions.canCreateInvoice
        ? 'You do not have permission to create invoices or collect payments. Ask your clinic admin to enable billing creation in Security & Access.'
        : undefined;

  // Set header actions
  useEffect(() => {
    setActions(
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          disabled={!permissions.canCreateInvoice}
          title={createInvoiceDisabledReason}
          onClick={() => {
            setQuickCollectInvoiceId(undefined);
            setQuickCollectOpen(true);
          }}
        >
          <IndianRupee className="mr-1.5 h-4 w-4 text-primary" />
          Quick Collect
        </Button>
        <Button
          disabled={!permissions.canCreateInvoice}
          title={createInvoiceDisabledReason}
          onClick={() => setIsDialogOpen(true)}
        >
          <Plus className="mr-2 h-4 w-4" />
          Create Invoice
        </Button>
      </div>
    );
    return () => clearActions();
  }, [setActions, clearActions, permissions.canCreateInvoice, createInvoiceDisabledReason]);

  const PAGE = 50;
  const [pageIndex, setPageIndex] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebouncedSearch(searchQuery), 300); return () => clearTimeout(t); }, [searchQuery]);
  useEffect(() => { setPageIndex(0); }, [debouncedSearch, filterType, filterStatus, selectedBranchId]);

  const pageArgs = (limit: number, offset: number) => ({
    p_clinic_id: clinic?.id, p_branch_id: selectedBranchId || null, p_status: filterStatus,
    p_type: filterType, p_search: debouncedSearch.trim() || null, p_limit: limit, p_offset: offset,
  });

  // Enrich only the invoices being shown (or exported) with names.
  const loadInvoices = async (ids: string[]) => {
    if (!ids.length) return [];
    const rawRows = await selectByIds<Invoice>('invoices', '*, patient:profiles!invoices_patient_id_fkey(full_name, phone)', ids, 100);
    const order = new Map(ids.map((id, i) => [id, i]));
    const rawInvoices = rawRows.sort((x: any, y: any) => (order.get(x.id) ?? 0) - (order.get(y.id) ?? 0));
    const allProfileIds = [...new Set(rawInvoices.flatMap(i => [i.doctor_id, i.therapist_id]).filter(Boolean))] as string[];
    const branchIds = [...new Set(rawInvoices.map(i => i.branch_id).filter(Boolean))] as string[];
    const referralIds = [...new Set(rawInvoices.map(i => i.referral_source_id).filter(Boolean))] as string[];
    const [profiles, branches, referrals] = await Promise.all([
      selectByIds<any>('profiles', 'id, full_name', allProfileIds),
      selectByIds<any>('clinic_branches', 'id, branch_name', branchIds),
      selectByIds<any>('patient_referral_sources', 'id, source_name', referralIds),
    ]);
    const profileMap = Object.fromEntries(profiles.map(p => [p.id, p.full_name]));
    const branchMap = Object.fromEntries(branches.map(b => [b.id, b.branch_name]));
    const referralMap = Object.fromEntries(referrals.map(r => [r.id, r.source_name]));
    return rawInvoices.map(inv => ({
      ...inv,
      doctor_name: inv.doctor_id ? profileMap[inv.doctor_id] || '-' : '-',
      therapist_name: inv.therapist_id ? profileMap[inv.therapist_id] || '-' : '-',
      branch_name: inv.branch_id ? branchMap[inv.branch_id] || '-' : '-',
      referral_name: inv.referral_source_id ? referralMap[inv.referral_source_id] || '-' : '-',
    }));
  };

  // Summary cards are totals over every invoice, computed in the database.
  const { data: kpis } = useQuery({
    queryKey: ['clinic-billing-invoices', 'kpis', clinic?.id, selectedBranchId],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)('get_billing_dashboard_kpis', { p_clinic_id: clinic!.id, p_branch_id: selectedBranchId || null });
      if (error) throw error;
      return data as any;
    },
    enabled: !!clinic?.id,
    refetchInterval: 60_000,
  });

  const { data: pageData, isLoading: loading } = useQuery({
    queryKey: ['clinic-billing-invoices', 'page', clinic?.id, selectedBranchId, filterStatus, filterType, debouncedSearch, pageIndex],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)('get_clinic_invoices_page', pageArgs(PAGE, pageIndex * PAGE));
      if (error) throw error;
      return { total: Number(data?.total || 0), invoices: await loadInvoices((data?.ids || []) as string[]) };
    },
    enabled: !!clinic?.id,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    placeholderData: (prev) => prev,
  });
  const filteredInvoices = pageData?.invoices || [];
  const matchingTotal = pageData?.total || 0;
  const pageCount = Math.max(1, Math.ceil(matchingTotal / PAGE));

  // Export pulls every matching invoice from the server, not just the visible page.
  const exportAllMatching = async () => {
    const ids: string[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await (supabase.rpc as any)('get_clinic_invoices_page', pageArgs(500, offset));
      if (error) { toast.error('Export failed'); throw error; }
      const batch = (data?.ids || []) as string[];
      ids.push(...batch);
      if (batch.length < 500) break;
    }
    const rows = await loadInvoices(ids);
    return rows.map((i: any) => ({ 'Invoice no': i.invoice_number, Date: i.invoice_date || i.created_at, Patient: i.patient?.full_name || '', Phone: i.patient?.phone || '', Total: Number(i.total_amount || 0), Paid: Number(i.paid_amount || 0), Due: Number(i.total_amount || 0) - Number(i.paid_amount || 0), Status: i.payment_status || i.status }));
  };

  const handleViewInvoice = async (invoiceId: string) => {
    if (!clinic?.id) return;
    setLoadingInvoiceId(invoiceId);
    try {
      const { data, error } = await supabase
        .from('invoices')
        .select(`
          *,
          items:invoice_items(*),
          payments(*),
          patient:profiles!invoices_patient_id_fkey(full_name, phone, email),
          doctor:profiles!invoices_doctor_id_fkey(full_name)
        `)
        .eq('id', invoiceId)
        .eq('clinic_id', clinic.id)
        .maybeSingle();

      if (error || !data) {
        toast.error('Invoice details not available');
        return;
      }

      const formattedInvoice = {
        ...data,
        items: (data.items || []).map((i: any) => ({
          id: i.id,
          item_type: i.item_type || 'service',
          item_name: i.item_name || i.description || 'Service',
          quantity: Number(i.quantity) || 1,
          unit_price: Number(i.unit_price) || 0,
          tax_percent: Number(i.tax_percent) || 0,
          tax_amount: Number(i.tax_amount) || 0,
          total_amount: Number(i.total_amount) || 0,
        })),
        payments: (data.payments || []).map((p: any) => ({
          payment_method: p.payment_method || 'cash',
          amount: Number(p.amount) || 0,
          status: p.status || 'completed',
          payment_date: p.payment_date || p.created_at,
        })),
      };

      setViewInvoice(formattedInvoice);
      setIsDialogOpen(false);
    } catch (err) {
      console.error('Failed to load invoice:', err);
      toast.error('Failed to load invoice');
    } finally {
      setLoadingInvoiceId(null);
    }
  };

  useEffect(() => {
    if (!urlInvoiceId || !clinic?.id) return;
    handleViewInvoice(urlInvoiceId);
  }, [urlInvoiceId, clinic?.id]);

  const recordPayment = async () => {
    if (!selectedInvoice || !clinic?.id || payment.amount <= 0) {
      toast.error('Invalid payment amount');
      return;
    }

    setSaving(true);
    try {
      await collectInvoicePayment(selectedInvoice.id, [{
        method: payment.payment_method as 'cash' | 'card' | 'upi' | 'bank_transfer',
        amount: payment.amount, reference: payment.payment_reference || undefined,
      }], collectionId.current);
      collectionId.current = crypto.randomUUID();

      toast.success('Payment recorded successfully');
      setIsPaymentDialogOpen(false);
      setPayment({ amount: 0, payment_method: 'cash', payment_reference: '', notes: '' });
      setSelectedInvoice(null);
      queryClient.invalidateQueries({ queryKey: ['clinic-billing-invoices'] });
    } catch (error) {
      console.error('Error recording payment:', error);
      toast.error('Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  const getTypeBadge = (type: string) => {
    const typeLabels: Record<string, string> = { mixed: 'Mixed', consultation: 'Consultation', procedure: 'Procedure', lab: 'Lab', pharmacy: 'Pharmacy' };
    return <Badge variant="outline" className="text-xs">{typeLabels[type] || type}</Badge>;
  };

  const getStatusBadge = (status: string) => {
    if (status === 'partially_paid') {
      return <Badge variant="outline" className="bg-scoring-average/10 text-scoring-average border-scoring-average/20 font-semibold">Partial</Badge>;
    }
    const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline', label: string }> = {
      draft: { variant: 'secondary', label: 'Draft' }, issued: { variant: 'default', label: 'Issued' },
      paid: { variant: 'default', label: 'Paid' },
      cancelled: { variant: 'destructive', label: 'Cancelled' },
    };
    const config = variants[status] || { variant: 'secondary', label: status };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };



  if (loading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      {createInvoiceDisabledReason && !permissions.loading && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-50/60 dark:bg-amber-950/20 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          {createInvoiceDisabledReason}
        </div>
      )}
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Billing &amp; Invoices</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Create invoices, collect payments, and track clinic billing status
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant="outline"
            disabled={!permissions.canCreateInvoice}
            title={createInvoiceDisabledReason}
            onClick={() => {
              setQuickCollectInvoiceId(undefined);
              setQuickCollectOpen(true);
            }}
            className="h-9 px-3.5 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-100 transition-all duration-150 gap-1.5 text-xs sm:text-sm font-medium"
          >
            <IndianRupee className="h-4 w-4" /> Quick Collect
          </Button>
          <Button
            size="sm"
            disabled={!permissions.canCreateInvoice}
            title={createInvoiceDisabledReason}
            onClick={() => setCreateOpen(true)}
            className="h-9 px-4 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150 gap-1.5 text-xs sm:text-sm font-medium"
          >
            <Plus className="h-4 w-4" /> Create Invoice
          </Button>
        </div>
      </div>

      {/* Compact 4-Metric Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#FAF8F4] border border-neutral-200 flex items-center justify-center shrink-0">
            <FileText className="h-4 w-4 text-neutral-800" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{Number(kpis?.invoice_count || 0)}</div>
            <div className="text-xs text-neutral-500 mt-1">Total Invoices</div>
          </div>
        </div>
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#FAF8F4] border border-neutral-200 flex items-center justify-center shrink-0">
            <IndianRupee className="h-4 w-4 text-neutral-800" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">
              ₹{(Number(kpis?.total_revenue || 0) + Number(kpis?.total_outstanding || 0)).toLocaleString('en-IN')}
            </div>
            <div className="text-xs text-neutral-500 mt-1">Total Amount</div>
          </div>
        </div>
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0">
            <CreditCard className="h-4 w-4 text-emerald-700" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">
              ₹{Number(kpis?.total_revenue || 0).toLocaleString('en-IN')}
            </div>
            <div className="text-xs text-neutral-500 mt-1">Collected</div>
          </div>
        </div>
        <div className="px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0">
            <Receipt className="h-4 w-4 text-amber-700" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">
              ₹{Number(kpis?.total_outstanding || 0).toLocaleString('en-IN')}
            </div>
            <div className="text-xs text-neutral-500 mt-1">Pending</div>
          </div>
        </div>
      </div>

      {/* Invoices Workspace */}
      <Card className="w-full rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        {/* Compact Filter Toolbar */}
        <div className="p-3.5 border-b border-neutral-200 bg-[#FAF8F4]/60 flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400 pointer-events-none" />
            <Input
              placeholder="Search by invoice number or patient..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 rounded-lg border-neutral-200 bg-white focus-visible:ring-neutral-950 text-sm"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-full sm:w-[155px] h-9 rounded-lg border-neutral-200 bg-white text-xs sm:text-sm">
                <SelectValue placeholder="Invoice Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="mixed">Mixed</SelectItem>
                <SelectItem value="consultation">Consultation</SelectItem>
                <SelectItem value="procedure">Procedure</SelectItem>
                <SelectItem value="lab">Lab</SelectItem>
                <SelectItem value="pharmacy">Pharmacy</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-full sm:w-[155px] h-9 rounded-lg border-neutral-200 bg-white text-xs sm:text-sm">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="issued">Issued</SelectItem>
                <SelectItem value="partially_paid">Partial</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 px-4 py-3 border-b border-neutral-100">
          <div>
            <CardTitle className="text-sm font-semibold text-neutral-950">Invoices</CardTitle>
            <CardDescription className="text-xs text-neutral-500">{matchingTotal} invoices found</CardDescription>
          </div>
          <ExportButtons name="Invoices" rows={exportAllMatching} />
        </CardHeader>
        <CardContent className="p-0">
          {filteredInvoices.length === 0 ? (
            <div className="p-6">
              <div className="rounded-lg border border-dashed border-neutral-200 bg-[#FAF8F4]/60 px-6 py-8 text-center">
                <div className="max-w-md mx-auto space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-white border border-neutral-200 mx-auto flex items-center justify-center">
                    <FileText className="h-5 w-5 text-neutral-700" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-neutral-950">No invoices found</p>
                    <p className="text-xs text-neutral-500">
                      No invoices match the current filters. Create a new invoice to get started.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    disabled={!permissions.canCreateInvoice}
                    title={createInvoiceDisabledReason}
                    onClick={() => setCreateOpen(true)}
                    className="h-8 px-3.5 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 text-xs font-medium"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1.5" /> Create Invoice
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full">
              <Table className="w-full text-xs">
                <TableHeader>
                  <TableRow className="hover:bg-transparent bg-muted/40">
                    <TableHead className="py-2.5 px-2 text-xs font-semibold">Invoice #</TableHead>
                    <TableHead className="py-2.5 px-1.5 text-xs font-semibold">Type</TableHead>
                    <TableHead className="py-2.5 px-2 text-xs font-semibold">Patient</TableHead>
                    <TableHead className="py-2.5 px-2 text-xs font-semibold">Provider</TableHead>
                    <TableHead className="py-2.5 px-2 text-xs font-semibold">Branch</TableHead>
                    <TableHead className="py-2.5 px-2 text-xs font-semibold">Date</TableHead>
                    <TableHead className="py-2.5 px-1.5 text-xs font-semibold text-right">Gross</TableHead>
                    <TableHead className="py-2.5 px-1.5 text-xs font-semibold text-right">Discount</TableHead>
                    <TableHead className="py-2.5 px-1.5 text-xs font-semibold text-right">Net</TableHead>
                    <TableHead className="py-2.5 px-1.5 text-xs font-semibold text-right">Paid</TableHead>
                    <TableHead className="py-2.5 px-1.5 text-xs font-semibold text-right">Balance</TableHead>
                    <TableHead className="py-2.5 px-1.5 text-xs font-semibold text-center">Status</TableHead>
                    <TableHead className="py-2.5 px-2 text-xs font-semibold text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInvoices.map((invoice) => {
                    const netPayable = Number(invoice.total_amount || 0);
                    const paid = Number(invoice.paid_amount || 0);
                    const balance = netPayable - paid;
                    const discountAmt = Number(invoice.discount_amount || 0);
                    const discountPct = Number(invoice.discount_percent || 0);
                    const gross = netPayable + discountAmt;
                    const canCollect = permissions.canCreateInvoice && invoice.status !== 'paid' && invoice.status !== 'cancelled' && balance > 0;

                    return (
                      <TableRow key={invoice.id} className={invoice.status === 'partially_paid' ? 'border-l-2 border-scoring-average' : ''}>
                        <TableCell className="py-2.5 px-2 text-xs font-medium whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleViewInvoice(invoice.id)}
                            disabled={loadingInvoiceId === invoice.id}
                            className="font-mono text-primary hover:underline hover:text-primary/80 transition-colors text-left flex items-center gap-1"
                            title="Click to view invoice details"
                          >
                            <span>{invoice.invoice_number}</span>
                          </button>
                        </TableCell>
                        <TableCell className="py-2.5 px-1.5 text-xs">
                          {getTypeBadge(invoice.invoice_type || 'mixed')}
                        </TableCell>
                        <TableCell className="py-2.5 px-2 text-xs">
                          <span className="font-medium truncate block max-w-[130px]" title={invoice.patient?.full_name}>
                            {invoice.patient?.full_name || 'Unknown'}
                          </span>
                        </TableCell>
                        <TableCell className="py-2.5 px-2 text-xs">
                          <div className="max-w-[130px] truncate" title={invoice.doctor_name || invoice.therapist_name || '-'}>
                            <span className="truncate block font-medium">{invoice.doctor_name || invoice.therapist_name || '-'}</span>
                            {invoice.therapist_name && invoice.therapist_name !== '-' && invoice.doctor_name && invoice.doctor_name !== '-' && (
                              <span className="text-[10px] text-muted-foreground block truncate" title={`Therapist: ${invoice.therapist_name}`}>
                                Th: {invoice.therapist_name}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="py-2.5 px-2 text-xs">
                          <span className="truncate block max-w-[100px] text-muted-foreground" title={invoice.branch_name || '-'}>
                            {invoice.branch_name || '-'}
                          </span>
                        </TableCell>
                        <TableCell className="py-2.5 px-2 text-xs whitespace-nowrap text-muted-foreground">
                          {format(new Date(invoice.invoice_date), 'MMM d, yyyy')}
                        </TableCell>
                        <TableCell className="py-2.5 px-1.5 text-xs text-right whitespace-nowrap text-muted-foreground">
                          ₹{gross.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className="py-2.5 px-1.5 text-xs text-right whitespace-nowrap">
                          {discountAmt > 0 ? (
                            <span className="text-scoring-average">
                              ₹{discountAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                              {discountPct > 0 && <span className="text-muted-foreground text-[10px] ml-0.5">({discountPct}%)</span>}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="py-2.5 px-1.5 text-xs text-right whitespace-nowrap font-semibold">
                          ₹{netPayable.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className="py-2.5 px-1.5 text-xs text-right whitespace-nowrap">
                          ₹{paid.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className="py-2.5 px-1.5 text-xs text-right whitespace-nowrap font-medium">
                          {invoice.status === 'partially_paid' && balance > 0 ? (
                            <span className="inline-flex items-center rounded bg-scoring-poor/10 text-scoring-poor px-1.5 py-0.5 text-[11px] font-semibold">
                              ₹{balance.toLocaleString('en-IN', { maximumFractionDigits: 2 })} due
                            </span>
                          ) : balance > 0 ? (
                            <span className="text-destructive font-semibold">
                              ₹{balance.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">₹0</span>
                          )}
                        </TableCell>
                        <TableCell className="py-2.5 px-1.5 text-xs text-center">
                          {getStatusBadge(invoice.status)}
                        </TableCell>
                        <TableCell className="py-2.5 px-2 text-xs text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
                              onClick={() => handleViewInvoice(invoice.id)}
                              disabled={loadingInvoiceId === invoice.id}
                              title="View Invoice"
                            >
                              {loadingInvoiceId === invoice.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Eye className="h-3 w-3 text-muted-foreground" />
                              )}
                              <span>View</span>
                            </Button>
                            {canCollect && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs gap-1 font-medium border-primary/30 text-primary hover:bg-primary/5"
                                onClick={() => {
                                  setQuickCollectInvoiceId(invoice.id);
                                  setQuickCollectOpen(true);
                                }}
                                title="Collect Payment"
                              >
                                <IndianRupee className="h-3 w-3" />
                                <span>Collect</span>
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          {matchingTotal > PAGE && (
            <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3 text-sm">
              <span className="text-muted-foreground">Page {pageIndex + 1} of {pageCount}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={pageIndex === 0} onClick={() => setPageIndex(p => p - 1)}>Previous</Button>
                <Button size="sm" variant="outline" disabled={pageIndex + 1 >= pageCount} onClick={() => setPageIndex(p => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invoice View Dialog */}
      {viewInvoice && (
        <InvoiceViewDialog
          open={!!viewInvoice}
          onClose={() => setViewInvoice(null)}
          invoice={viewInvoice}
          clinic={branding || (clinic ? {
            name: clinic.clinic_name,
            address: clinic.address,
            phone: clinic.phone,
            email: clinic.email,
            gstin: clinic.gstin,
            logoUrl: clinic.clinic_logo_url,
          } : { name: 'Medikno Clinic' })}
          canEdit={permissions.canCreateInvoice}
          isCompletedAppointment={viewInvoice.status === 'paid' || viewInvoice.status === 'completed'}
          onInvoiceUpdated={() => {
            queryClient.invalidateQueries({ queryKey: ['clinic-billing-invoices'] });
          }}
        />
      )}
      <QuickInvoiceSheet
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        clinicId={clinic?.id || ''}
        branchId={selectedBranchId}
        patientId={urlPatientId}
        appointmentId={urlAppointmentId}
        showAttribution={true}
        onInvoiceCreated={() => {
          queryClient.invalidateQueries({ queryKey: ['clinic-billing-invoices'] });
        }}
      />

      {/* Record Payment Dialog */}
      <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>
              Invoice {selectedInvoice?.invoice_number} - Balance: ₹{((selectedInvoice?.total_amount || 0) - (selectedInvoice?.paid_amount || 0)).toLocaleString('en-IN')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2"><Label>Amount</Label><Input type="number" value={payment.amount} onChange={(e) => setPayment({ ...payment, amount: parseFloat(e.target.value) || 0 })} /></div>
            <div className="space-y-2"><Label>Payment Method</Label>
              <Select value={payment.payment_method} onValueChange={(v) => setPayment({ ...payment, payment_method: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="cash">Cash</SelectItem><SelectItem value="upi">UPI</SelectItem><SelectItem value="card">Card</SelectItem><SelectItem value="bank_transfer">Bank Transfer</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Reference (Optional)</Label><Input placeholder="Transaction ID, etc." value={payment.payment_reference} onChange={(e) => setPayment({ ...payment, payment_reference: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsPaymentDialogOpen(false)}>Cancel</Button>
            <Button onClick={recordPayment} disabled={saving || payment.amount <= 0}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Record Payment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Collect Sheet with OTC Medicines & Products */}
      <QuickCollectSheet
        open={quickCollectOpen}
        onOpenChange={setQuickCollectOpen}
        clinicId={clinic?.id}
        invoiceId={quickCollectInvoiceId}
        onCollected={() => {
          queryClient.invalidateQueries({ queryKey: ['admin-billing-invoices'] });
          queryClient.invalidateQueries({ queryKey: ['admin-billing-kpis'] });
          queryClient.invalidateQueries({ queryKey: ['clinic-billing-invoices'] });
        }}
      />
    </div>
  );
}
