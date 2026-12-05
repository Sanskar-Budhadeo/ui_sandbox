import React, { useState, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useQuery } from '@tanstack/react-query';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, Search, Receipt, Calendar, Phone, FileText, TrendingUp, AlertTriangle, CheckCircle, Clock, Printer, Mail, Download, MessageSquare, PieChart as PieChartIcon } from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { InvoiceDetailPanel } from '@/components/billing/InvoiceDetailPanel';
import { CommercialInvoicePreview } from '@/components/billing/CommercialInvoicePreview';
import { BillingInvoice } from '@/components/billing/PatientBillingSheet';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { getInvoiceStatusClasses } from '@/lib/invoiceStatus';
import { cn } from '@/lib/utils';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { selectByIds } from '@/lib/billing/fetchAllInvoices';
import { useOptionalBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#6b7280', '#84cc16'];

/** Load full invoice rows (items, payments, names) for one page of ids, keeping server order. */
async function loadInvoicesByIds(ids: string[]): Promise<BillingInvoice[]> {
  if (!ids.length) return [];
  const rows = await selectByIds<any>('invoices', '*, invoice_items(*), payments(*)', ids, 100);
  const patientIds = rows.map(i => i.patient_id).filter(Boolean);
  const doctorIds = rows.map(i => i.doctor_id).filter(Boolean);
  const [patients, doctors] = await Promise.all([
    selectByIds<any>('profiles', 'id, full_name, phone, email', patientIds),
    selectByIds<any>('profiles', 'id, full_name', doctorIds),
  ]);
  const pMap = Object.fromEntries(patients.map(p => [p.id, p]));
  const dMap = Object.fromEntries(doctors.map(d => [d.id, d.full_name]));
  const byId = new Map(rows.map(inv => [inv.id, {
    ...inv,
    patient: pMap[inv.patient_id] || undefined,
    doctor: inv.doctor_id && dMap[inv.doctor_id] ? { full_name: dMap[inv.doctor_id] } : undefined,
  }]));
  return ids.map(id => byId.get(id)).filter(Boolean) as BillingInvoice[];
}

const AdminBillingDashboard: React.FC = () => {
  const { clinicId } = useClinicAdminAuth();
  const { clinic } = useClinic();
  const branchFilter = useOptionalBranchFilter();
  const selectedBranchId = branchFilter?.selectedBranchId;
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const { searchInput, setSearchInput, debouncedValue } = useDebouncedSearch(300);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Totals, aging, charts and the overdue list are computed in the database.
  const { data: kpis, isLoading: loading } = useQuery({
    queryKey: ['clinic-billing-kpis', clinicId, selectedBranchId],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)('get_billing_dashboard_kpis', {
        p_clinic_id: clinicId, p_branch_id: selectedBranchId || null,
      });
      if (error) throw error;
      return data as any;
    },
    enabled: !!clinicId,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });

  // Only one page of matching invoices is loaded into the browser.
  const { data: page } = useQuery({
    queryKey: ['clinic-billing-page', clinicId, selectedBranchId, statusFilter, debouncedValue],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)('get_clinic_invoices_page', {
        p_clinic_id: clinicId, p_branch_id: selectedBranchId || null,
        p_status: statusFilter, p_search: debouncedValue || null, p_limit: 100, p_offset: 0,
      });
      if (error) throw error;
      const ids: string[] = data?.ids || [];
      return { total: Number(data?.total || 0), invoices: await loadInvoicesByIds(ids) };
    },
    enabled: !!clinicId,
    refetchInterval: 120_000,
  });
  const filteredInvoices = page?.invoices || [];

  const { data: selectedInvoice = null } = useQuery({
    queryKey: ['clinic-billing-invoice', selectedInvoiceId],
    queryFn: async () => (await loadInvoicesByIds([selectedInvoiceId!]))[0] || null,
    enabled: !!selectedInvoiceId,
    initialData: () => filteredInvoices.find(i => i.id === selectedInvoiceId) || undefined,
  });

  React.useEffect(() => {
    if (!selectedInvoiceId && filteredInvoices.length > 0) setSelectedInvoiceId(filteredInvoices[0].id);
  }, [filteredInvoices, selectedInvoiceId]);

  const invoiceCount = Number(kpis?.invoice_count || 0);
  const totalRevenue = Number(kpis?.total_revenue || 0);
  const totalOutstanding = Number(kpis?.total_outstanding || 0);
  const paidCount = Number(kpis?.paid_count || 0);
  const agingBuckets = {
    current: Number(kpis?.aging?.current || 0), '1_30': Number(kpis?.aging?.['1_30'] || 0),
    '31_60': Number(kpis?.aging?.['31_60'] || 0), '60_plus': Number(kpis?.aging?.['60_plus'] || 0),
  };
  const topAgingOutstanding = ((kpis?.top_aging || []) as any[]).map(t => ({
    ...t, balance: Number(t.balance), ageDays: Number(t.ageDays), patient: { full_name: t.patient_name },
  }));
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const revenueByDay = ((kpis?.revenue_by_weekday || []) as any[]).map(r => ({ name: DOW[r.dow], value: Number(r.value) }));
  const statusDistribution = Object.entries((kpis?.status_counts || {}) as Record<string, number>).map(([s, value]) => ({
    name: s === 'partially_paid' ? 'Partial' : s.charAt(0).toUpperCase() + s.slice(1), value: Number(value),
  }));

  const STATUS_COLORS: Record<string, string> = {
    Paid: '#10b981',
    Partial: '#f59e0b',
    Pending: '#6b7280',
    Cancelled: '#ef4444',
  };

  const getStatusBadge = (status: string) => getInvoiceStatusClasses(status);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Compact INR formatter — keeps long rupee values inside narrow KPI cards.
  const fmtINR = (n: number) => {
    const abs = Math.abs(n);
    if (abs >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
    if (abs >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
    if (abs >= 1e3) return `₹${(n / 1e3).toFixed(1)} K`;
    return `₹${Math.round(n).toLocaleString('en-IN')}`;
  };
  const fmtINRFull = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

  return (
    <div className="space-y-5">
      {/* Row 1: Primary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="border-l-4 border-l-primary min-w-0">
          <CardContent className="p-4">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <FileText className="h-4 w-4 text-primary" />
              </div>
              <span className="text-xs font-medium text-muted-foreground truncate">Total Invoices</span>
            </div>
            <p className="text-2xl font-bold text-foreground truncate">{invoiceCount}</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-scoring-excellent min-w-0">
          <CardContent className="p-4">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="h-8 w-8 rounded-lg bg-scoring-excellent/10 flex items-center justify-center shrink-0">
                <TrendingUp className="h-4 w-4 text-scoring-excellent" />
              </div>
              <span className="text-xs font-medium text-muted-foreground truncate">Revenue</span>
            </div>
            <p className="text-2xl font-bold text-scoring-excellent truncate" title={fmtINRFull(totalRevenue)}>{fmtINR(totalRevenue)}</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-scoring-average min-w-0">
          <CardContent className="p-4">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="h-8 w-8 rounded-lg bg-scoring-average/10 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-4 w-4 text-scoring-average" />
              </div>
              <span className="text-xs font-medium text-muted-foreground truncate">Outstanding</span>
            </div>
            <p className="text-2xl font-bold text-scoring-average truncate" title={fmtINRFull(totalOutstanding)}>{fmtINR(totalOutstanding)}</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-scoring-good min-w-0">
          <CardContent className="p-4">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="h-8 w-8 rounded-lg bg-scoring-good/10 flex items-center justify-center shrink-0">
                <CheckCircle className="h-4 w-4 text-scoring-good" />
              </div>
              <span className="text-xs font-medium text-muted-foreground truncate">Paid</span>
            </div>
            <p className="text-2xl font-bold text-foreground truncate">{paidCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Row 1b: AR Aging buckets */}
      <div>
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-2">AR Aging</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="bg-muted/30 min-w-0">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-3.5 w-3.5 text-scoring-excellent shrink-0" />
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide truncate">Current</span>
              </div>
              <p className="text-lg font-bold text-foreground truncate" title={fmtINRFull(agingBuckets.current)}>{fmtINR(agingBuckets.current)}</p>
            </CardContent>
          </Card>

          <Card className="bg-muted/30 min-w-0">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-3.5 w-3.5 text-scoring-average shrink-0" />
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide truncate">1-30 days</span>
              </div>
              <p className="text-lg font-bold text-foreground truncate" title={fmtINRFull(agingBuckets['1_30'])}>{fmtINR(agingBuckets['1_30'])}</p>
            </CardContent>
          </Card>

          <Card className="bg-muted/30 min-w-0">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-3.5 w-3.5 text-scoring-poor shrink-0" />
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide truncate">31-60 days</span>
              </div>
              <p className="text-lg font-bold text-foreground truncate" title={fmtINRFull(agingBuckets['31_60'])}>{fmtINR(agingBuckets['31_60'])}</p>
            </CardContent>
          </Card>

          <Card className="bg-muted/30 min-w-0">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-3.5 w-3.5 text-scoring-critical shrink-0" />
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide truncate">60+ days</span>
              </div>
              <p className="text-lg font-bold text-foreground truncate" title={fmtINRFull(agingBuckets['60_plus'])}>{fmtINR(agingBuckets['60_plus'])}</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Row 2: Charts — always visible */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-muted-foreground" />
              Revenue by Day
            </CardTitle>
          </CardHeader>
          <CardContent>
            {revenueByDay.length > 0 ? (
              <div className="flex items-center gap-6">
                <ResponsiveContainer width="50%" height={160}>
                  <PieChart>
                    <Pie data={revenueByDay} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} innerRadius={35}>
                      {revenueByDay.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => `₹${v.toLocaleString('en-IN')}`} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-1">
                  {revenueByDay.map((d, idx) => (
                    <div key={d.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                        <span className="text-muted-foreground">{d.name}</span>
                      </div>
                      <span className="font-medium text-foreground">₹{d.value.toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-border mt-2">
                    <p className="text-sm font-bold text-foreground">₹{totalRevenue.toLocaleString('en-IN')}</p>
                    <p className="text-[10px] text-muted-foreground">Total Collected</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-[160px] text-muted-foreground">
                <PieChartIcon className="h-10 w-10 mb-2 opacity-30" />
                <p className="text-xs">No revenue data yet</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-muted-foreground" />
              Invoice Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statusDistribution.length > 0 ? (
              <div className="flex items-center gap-6">
                <ResponsiveContainer width="50%" height={160}>
                  <PieChart>
                    <Pie data={statusDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} innerRadius={35}>
                      {statusDistribution.map((entry) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#6b7280'} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-1">
                  {statusDistribution.map((d) => (
                    <div key={d.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[d.name] || '#6b7280' }} />
                        <span className="text-muted-foreground">{d.name}</span>
                      </div>
                      <span className="font-medium text-foreground">{d.value}</span>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-border mt-2">
                    <p className="text-sm font-bold text-foreground">{invoiceCount}</p>
                    <p className="text-[10px] text-muted-foreground">Total Invoices</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-[160px] text-muted-foreground">
                <PieChartIcon className="h-10 w-10 mb-2 opacity-30" />
                <p className="text-xs">No invoice data yet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Aging Outstanding */}
      {topAgingOutstanding.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-scoring-poor" />
              Top Aging Outstanding
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-scoring-poor/40 text-scoring-poor">
                Action needed
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="divide-y divide-border">
              {topAgingOutstanding.map(inv => (
                <div
                  key={inv.id}
                  onClick={() => setSelectedInvoiceId(inv.id)}
                  className="flex items-center justify-between py-2 px-1 hover:bg-muted/30 rounded cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] px-1.5 py-0 shrink-0",
                        inv.ageDays > 60
                          ? "border-scoring-critical/40 text-scoring-critical bg-scoring-critical/5"
                          : inv.ageDays > 30
                          ? "border-scoring-poor/40 text-scoring-poor bg-scoring-poor/5"
                          : "border-scoring-average/40 text-scoring-average bg-scoring-average/5"
                      )}
                    >
                      {inv.ageDays}d
                    </Badge>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">
                        {inv.patient?.full_name || 'Unknown'}{' '}
                        <span className="font-mono text-muted-foreground">· {inv.invoice_number}</span>
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        Invoiced {format(new Date(inv.invoice_date), 'dd MMM yy')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 pl-2">
                    <p className="text-sm font-semibold text-scoring-poor">
                      ₹{inv.balance.toLocaleString('en-IN')}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      of ₹{inv.total_amount.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}


      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left — Invoice List */}
        <div className="lg:col-span-3">
          <Card>
            <CardHeader className="pb-2 px-3 pt-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Receipt className="h-4 w-4" /> All Invoices
              </CardTitle>
              <div className="relative mt-2">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search patient, invoice..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="pl-8 h-8 text-xs"
                />
              </div>
              <div className="flex gap-1 mt-2 flex-wrap">
                {['all', 'pending', 'partially_paid', 'paid', 'cancelled'].map(s => (
                  <Button
                    key={s}
                    size="sm"
                    variant={statusFilter === s ? 'default' : 'outline'}
                    className="h-6 text-[10px] px-2"
                    onClick={() => setStatusFilter(s)}
                  >
                    {s === 'all' ? 'All' : s === 'partially_paid' ? 'Partial' : s.charAt(0).toUpperCase() + s.slice(1)}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <ScrollArea className="h-[550px]">
              <div className="px-3 pb-3 space-y-1.5">
                {filteredInvoices.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">No invoices found</p>
                ) : (
                  filteredInvoices.map(inv => {
                    const balance = inv.total_amount - (inv.paid_amount || 0);
                    const isSelected = inv.id === selectedInvoiceId;
                    return (
                      <div
                        key={inv.id}
                        onClick={() => setSelectedInvoiceId(inv.id)}
                        className={cn(
                          "p-2.5 rounded-lg border cursor-pointer transition-all",
                          isSelected
                            ? 'border-primary bg-primary/5 shadow-sm'
                            : 'border-border hover:border-primary/30 hover:bg-muted/30'
                        )}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-xs font-mono font-medium text-foreground">
                            {inv.invoice_number}
                            {(inv as any).is_backdated && (
                              <Badge variant="outline" className="ml-1 text-[9px] px-1 py-0 border-amber-400 text-amber-600 bg-amber-50">Back-dated</Badge>
                            )}
                          </span>
                          <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", getStatusBadge(inv.status))}>
                            {inv.status === 'partially_paid' ? 'Partial' : inv.status}
                          </Badge>
                        </div>
                        <p className="text-xs font-medium text-foreground truncate">
                          {inv.patient?.full_name || 'Unknown Patient'}
                        </p>
                        {inv.patient?.phone && (
                          <p className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                            <Phone className="h-2.5 w-2.5" />{inv.patient.phone}
                          </p>
                        )}
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                            <Calendar className="h-2.5 w-2.5" />
                            {format(new Date(inv.invoice_date), 'dd MMM yy')}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">₹{inv.total_amount.toFixed(0)}</span>
                            {balance > 0 && (
                              <span className="text-[10px] font-medium text-scoring-average">Due: ₹{balance.toFixed(0)}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </Card>
        </div>

        {/* Merged Detail + Preview split panel */}
        <div className="lg:col-span-9">
          {selectedInvoice ? (
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-4 py-2 border-b bg-muted/30 flex-wrap">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{selectedInvoice.invoice_number}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {selectedInvoice.patient?.full_name || 'Unknown patient'}
                    {selectedInvoice.invoice_date ? ` · ${format(new Date(selectedInvoice.invoice_date), 'dd MMM yyyy')}` : ''}
                  </p>
                </div>
              </div>
              <Tabs defaultValue="details" className="w-full">
                <TabsList className="mx-4 mt-3">
                  <TabsTrigger value="details">Details</TabsTrigger>
                  <TabsTrigger value="preview">PDF Preview</TabsTrigger>
                </TabsList>
                <TabsContent value="details" className="p-0">
                  <InvoiceDetailPanel invoice={selectedInvoice} onPaymentComplete={() => {}} />
                </TabsContent>
                <TabsContent value="preview" className="p-4">
                  <CommercialInvoicePreview
                    invoice={selectedInvoice}
                    clinicName={clinic?.clinic_name || 'Medikno Clinic'}
                    clinicGstin={clinic?.gstin}
                    clinicAddress={clinic?.address}
                    clinicState={clinic?.state_code}
                    clinicLogoUrl={clinic?.clinic_logo_url}
                  />
                </TabsContent>
              </Tabs>
            </Card>
          ) : (
            <Card className="flex items-center justify-center py-20">
              <div className="text-center">
                <FileText className="h-10 w-10 mx-auto mb-3 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">Select an invoice to view details</p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminBillingDashboard;
