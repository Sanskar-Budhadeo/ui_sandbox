import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { InvoiceDetailPanel } from './InvoiceDetailPanel';
import { CommercialInvoicePreview } from './CommercialInvoicePreview';
import { PatientInvoiceCreator } from './PatientInvoiceCreator';
import { BalanceLedgerSummary } from './BalanceLedgerSummary';
import { useClinic } from '@/hooks/useClinic';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';
import {
  ArrowLeft, Plus, Search, Receipt, Calendar, User, Phone, Mail, FileText,
  IndianRupee, CreditCard,
} from 'lucide-react';

export interface BillingInvoice {
  id: string;
  invoice_type?: string | null;
  invoice_number: string;
  invoice_date: string;
  subtotal: number;
  discount_amount: number | null;
  discount_percent: number | null;
  tax_amount: number;
  cgst_total?: number | null;
  sgst_total?: number | null;
  igst_total?: number | null;
  is_interstate?: boolean | null;
  customer_state_code?: string | null;
  total_amount: number;
  status: string;
  paid_amount: number | null;
  doctor_id: string | null;
  patient_id: string;
  clinic_id: string | null;
  notes: string | null;
  patient?: { full_name: string; phone?: string; email?: string };
  doctor?: { full_name: string };
  invoice_items?: any[];
  payments?: any[];
}

interface PatientBillingSheetProps {
  patientId: string;
  caseSheetId?: string;
  appointmentId?: string;
  inline?: boolean;
  clinicId?: string | null;
  onCreateInvoice?: () => void;
  /** Optional back handler used when the sheet is rendered inside a page. */
  onBack?: () => void;
}

const toINR = (v: number) => v.toLocaleString('en-IN');

export const PatientBillingSheet: React.FC<PatientBillingSheetProps> = ({
  patientId,
  caseSheetId,
  appointmentId,
  inline = false,
  clinicId: clinicIdProp,
  onBack,
}) => {
  const { clinic } = useClinic();
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [patientInfo, setPatientInfo] = useState<{ full_name: string; phone?: string; email?: string } | null>(null);
  const [showCreator, setShowCreator] = useState(false);
  const [payTrigger, setPayTrigger] = useState(0);
  const [activeTab, setActiveTab] = useState('list');

  // Doctors opening DermaSheet may have no clinic selected — fall back to the patient's clinic
  const [fallbackClinicId, setFallbackClinicId] = useState<string>('');
  useEffect(() => {
    if (clinicIdProp || clinic?.id || !patientId) return;
    (async () => {
      const { data } = await supabase
        .from('clinic_patient_relationships' as any)
        .select('clinic_id')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if ((data as any)?.clinic_id) setFallbackClinicId((data as any).clinic_id);
    })();
  }, [clinic?.id, patientId]);
  const effectiveClinicId = clinicIdProp || clinic?.id || fallbackClinicId;
  const permissions = useClinicActionPermissions(effectiveClinicId);

  // Guard "New invoice": reuse today's open invoice, and don't bill package-covered visits
  const [newConfirmed, setNewConfirmed] = useState(false);
  const handleNewInvoice = async () => {
    if (!permissions.canCreateInvoice) { toast.error('You do not have permission to create invoices'); return; }
    if (!newConfirmed) {
      const today = format(new Date(), 'yyyy-MM-dd');
      const open = invoices.find((i) =>
        i.invoice_type !== 'package' && i.status !== 'cancelled' && i.status !== 'paid' &&
        (i.total_amount - (i.paid_amount || 0)) > 0 &&
        String(i.invoice_date || '').slice(0, 10) === today);
      if (open) {
        setSelectedInvoiceId(open.id);
        toast.info(`${open.invoice_number} is already open for today. Collect on it, or press New again to create another.`);
        setNewConfirmed(true);
        return;
      }
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const end = new Date(); end.setHours(23, 59, 59, 999);
      const { data: covered } = await supabase
        .from('appointments')
        .select('id')
        .eq('patient_id', patientId)
        .eq('clinic_id', effectiveClinicId)
        .eq('payment_status', 'package_covered')
        .gte('appointment_date', start.toISOString())
        .lte('appointment_date', end.toISOString())
        .limit(1);
      if (covered && covered.length > 0) {
        toast.info("Today's visit is covered by the patient's package — no invoice needed. Press New again only to bill extra items.");
        setNewConfirmed(true);
        return;
      }
    }
    setNewConfirmed(false);
    setShowCreator(true);
  };

  const handlePayClick = (e: React.MouseEvent, invoiceId: string) => {
    e.stopPropagation();
    if (!permissions.canCreateInvoice) return;
    setSelectedInvoiceId(invoiceId);
    setPayTrigger(t => t + 1);
    setActiveTab('detail');
  };

  const fetchInvoices = useCallback(async () => {
    try {
      setLoading(true);
      const [invoiceRes, patientRes] = await Promise.all([
        supabase
          .from('invoices')
          .select('*, invoice_items(*), payments(*)')
          .eq('patient_id', patientId)
          .eq('clinic_id', effectiveClinicId)
          .order('invoice_date', { ascending: false }),
        supabase.from('profiles').select('full_name, phone, email').eq('id', patientId).single(),
      ]);
      if (invoiceRes.error) throw invoiceRes.error;

      if (patientRes.data) setPatientInfo(patientRes.data);

      const data = invoiceRes.data || [];
      const doctorIds = [...new Set(data.map(i => i.doctor_id).filter(Boolean))] as string[];
      let doctorMap: Record<string, string> = {};
      if (doctorIds.length > 0) {
        const { data: doctors } = await supabase.from('profiles').select('id, full_name').in('id', doctorIds);
        doctorMap = Object.fromEntries((doctors || []).map(d => [d.id, d.full_name]));
      }

      const enriched: BillingInvoice[] = data.map(inv => ({
        ...inv,
        patient: patientRes.data || undefined,
        doctor: inv.doctor_id && doctorMap[inv.doctor_id] ? { full_name: doctorMap[inv.doctor_id] } : undefined,
      }));

      setInvoices(enriched);
      setSelectedInvoiceId(previous => previous && enriched.some(i => i.id === previous) ? previous : enriched[0]?.id || null);
    } catch (err) {
      console.error('Error fetching billing data:', err);
    } finally {
      setLoading(false);
    }
  }, [patientId, effectiveClinicId]);

  useEffect(() => { if (effectiveClinicId) fetchInvoices(); }, [fetchInvoices, effectiveClinicId]);

  const selectedInvoice = invoices.find(i => i.id === selectedInvoiceId) || null;

  const totalRevenue = invoices.reduce((s, i) => s + (i.paid_amount || 0), 0);
  const totalOutstanding = invoices.reduce((s, i) => s + (i.total_amount - (i.paid_amount || 0)), 0);
  const paidCount = invoices.filter(i => i.status === 'paid').length;
  const pendingCount = invoices.filter(i => i.status !== 'paid' && i.status !== 'cancelled').length;

  const filterInvoices = useMemo(() => invoices.filter(inv => {
    const matchesSearch = !searchQuery || inv.invoice_number?.toLowerCase().includes(searchQuery.toLowerCase());
    let matchesStatus = true;
    if (filterStatus === 'paid') matchesStatus = inv.status === 'paid';
    else if (filterStatus === 'pending') matchesStatus = inv.status !== 'paid' && inv.status !== 'cancelled';
    else if (filterStatus === 'cancelled') matchesStatus = inv.status === 'cancelled';
    else if (filterStatus === 'partially_paid') matchesStatus = inv.status === 'partially_paid';
    return matchesSearch && matchesStatus;
  }), [invoices, searchQuery, filterStatus]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid': return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
      case 'partially_paid': return 'bg-amber-50 text-amber-700 border-amber-200/80';
      case 'pending': return 'bg-neutral-100 text-neutral-600 border-neutral-200';
      case 'cancelled': return 'bg-neutral-100 text-neutral-500 border-neutral-200';
      default: return 'bg-neutral-100 text-neutral-600 border-neutral-200';
    }
  };

  const handleInvoiceCreated = (invoiceId: string) => {
    setShowCreator(false);
    setSelectedInvoiceId(invoiceId);
    setActiveTab('detail');
    fetchInvoices();
  };

  // ─────────────────────────────────────────────────────────
  // Shared invoice list renderer (touch-friendly rows)
  // ─────────────────────────────────────────────────────────
  const renderInvoiceList = () => {
    const empty = filterInvoices.length === 0;
    return (
      <Card className="h-full overflow-hidden flex flex-col">
        <CardHeader className="pb-3 border-b border-neutral-100 bg-[#FAF8F4]/40">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm font-semibold text-neutral-950 flex items-center gap-2">
              <Receipt className="h-3.5 w-3.5 text-neutral-600" />
              Invoices <span className="text-xs font-normal text-neutral-500 ml-1">({filterInvoices.length})</span>
            </CardTitle>
            <Button
              onClick={handleNewInvoice}
              size="sm"
              variant="outline"
              className="h-7 text-xs px-2.5 shrink-0 border-neutral-200 text-neutral-600 hover:bg-neutral-100 disabled:opacity-60"
              disabled={showCreator || !permissions.canCreateInvoice}
            >
              <Plus className="h-3 w-3 mr-1" /> New
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0 flex-1 min-h-0">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400 pointer-events-none" />
            <Input
              placeholder="Search invoice number…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-8 text-xs border-neutral-200 bg-white focus-visible:ring-emerald/40"
            />
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 border-b border-neutral-100 bg-[#FAF8F4]/30 text-xs text-neutral-500">
            <span className="shrink-0 uppercase tracking-wider">Status</span>
            <Select
              value={filterStatus}
              onValueChange={setFilterStatus}
              className="w-40 h-7 text-[10px] border-transparent bg-transparent focus-visible:ring-0"
            >
              <SelectValue placeholder="All Status" />
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="partially_paid">Partial</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <ScrollArea className="flex-1 min-h-0">
            <div className="p-2 space-y-1.5">
              {empty ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="h-10 w-10 rounded-xl border border-dashed border-neutral-200 bg-[#FAF8F4]/40 flex items-center justify-center mb-2">
                    <FileText className="h-5 w-5 text-neutral-400" />
                  </div>
                  <p className="text-sm font-medium text-neutral-950">No invoices found</p>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Try clearing the filters or create a new invoice to get started.
                  </p>
                  {!permissions.canCreateInvoice || showCreator ? null : (
                    <Button
                      key="new"
                      onClick={handleNewInvoice}
                      size="sm"
                      className="mt-4 h-8 px-3.5 text-xs bg-neutral-950 text-white hover:bg-neutral-800"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1.5" /> Create Invoice
                    </Button>
                  )}
                </div>
              ) : (
                filterInvoices.map(inv => {
                  const balance = inv.total_amount - (inv.paid_amount || 0);
                  const isSelected = inv.id === selectedInvoiceId;
                  return (
                    <div
                      key={inv.id}
                      onClick={() => setSelectedInvoiceId(inv.id)}
                      className={`p-2.5 rounded-xl border cursor-pointer transition-all duration-150 ${isSelected
                        ? 'border-emerald/40 bg-emerald/5 shadow-sm'
                        : 'border-neutral-200 hover:border-emerald/30 hover:bg-[#FAF8F4]/40'}`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-mono font-medium text-neutral-900 truncate">{inv.invoice_number}</span>
                        <Badge variant="outline" className={`text-[9px] px-1.5 py-0.5 ${getStatusColor(inv.status)} shrink-0`}>
                          {inv.status === 'partially_paid' ? 'Partial' : inv.status.charAt(0).toUpperCase() + inv.status.slice(1)}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-neutral-500 mb-1.5">
                        <Calendar className="h-3 w-3 shrink-0" />
                        <span className="truncate">{format(new Date(inv.invoice_date), 'dd MMM yyyy')}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <div className="min-w-0 flex-1">
                          <span className="text-sm font-semibold text-neutral-900 block truncate">₹{inv.total_amount.toFixed(0)}</span>
                          {balance > 0 && (
                            <span className="text-[10px] font-medium text-scoring-average">Due: ₹{balance.toFixed(0)}</span>
                          )}
                          {balance <= 0 && (
                            <span className="text-[10px] font-medium text-scoring-excellent">Paid</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {balance > 0 && inv.status !== 'cancelled' && (
                            <Button
                              size="sm"
                              variant="default"
                              className="h-6 px-2 text-[9px] bg-neutral-950 text-white hover:bg-neutral-800"
                              onClick={(e) => handlePayClick(e, inv.id)}
                            >
                              Pay
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    );
  };

  // ─────────────────────────────────────────────────────────
  // Compact stat chip used in the header summary row
  // ─────────────────────────────────────────────────────────
  const StatChip = ({ label, value, icon, accent = 'neutral', valueClass }: {
    label: string; value: string | number; icon?: React.ReactElement; accent?: 'emerald' | 'amber' | 'neutral'; valueClass?: string;
  }) => {
    const accentMap: Record<string, string> = {
      emerald: 'bg-emerald-50 border-emerald-200/80 text-emerald-700',
      amber: 'bg-amber-50 border-amber-200/80 text-amber-700',
      neutral: 'bg-[#FAF8F4] border-neutral-200 text-neutral-600',
    };
    return (
      <div className="px-4 py-3 flex items-center gap-3 min-w-0 border border-neutral-200 rounded-xl bg-white">
        <div className="h-8 w-8 rounded-lg border shrink-0 flex items-center justify-center {accentMap[accent]}">
          {icon}
        </div>
        <div className="min-w-0">
          <div className={`text-sm font-bold leading-none tabular-nums truncate ${valueClass || ''}`}>{value}</div>
          <div className="text-[10px] text-neutral-500 mt-0.5 truncate">{label}</div>
        </div>
      </div>
    );
  };

  // ─────────────────────────────────────────────────────────
  // INLINE MODE (tabbed single-column, used when embedded)
  // ─────────────────────────────────────────────────────────
  if (inline) {
    return (
      <div className="space-y-3">
        {/* Compact header: identity + summary */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full border border-neutral-200 bg-[#FAF8F4]/40 flex items-center justify-center shrink-0">
              <User className="h-4 w-4 text-neutral-600" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-neutral-950 truncate">{patientInfo?.full_name || 'Patient'}</p>
              {patientInfo?.phone && (
                <p className="text-[10px] text-neutral-500 flex items-center gap-0.5">
                  <Phone className="h-2.5 w-2.5 shrink-0" />{patientInfo.phone}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 min-w-[220px]">
            <StatChip label="Outstanding" value={toINR(totalOutstanding)} accent="amber" />
            <StatChip label="Pending" value={pendingCount} accent="neutral" />
          </div>
          <div className="ml-auto shrink-0">
            <Button onClick={handleNewInvoice} disabled={showCreator || !permissions.canCreateInvoice} size="sm" className="bg-neutral-950 text-white hover:bg-neutral-800 h-8 text-xs px-2.5">
              <Plus className="h-3 w-3 mr-1" /> New Invoice
            </Button>
          </div>
        </div>

        {/* Creator overlay */}
        {showCreator ? (
          <PatientInvoiceCreator
            patientId={patientId}
            patientName={patientInfo?.full_name || 'Patient'}
            clinicId={effectiveClinicId}
            caseSheetId={caseSheetId}
            doctorId={undefined}
            appointmentId={appointmentId}
            onInvoiceCreated={handleInvoiceCreated}
            onCancel={() => setShowCreator(false)}
          />
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="w-full grid h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 h-8">
              <TabsTrigger value="list" className="text-[11px] px-1">
                <Receipt className="h-3 w-3 mr-0.5" /> List
              </TabsTrigger>
              <TabsTrigger value="detail" className="text-[11px] px-1">
                <FileText className="h-3 w-3 mr-0.5" /> Detail
              </TabsTrigger>
              <TabsTrigger value="preview" className="text-[11px] px-1">
                <Eye className="h-3 w-3 mr-0.5" /> Preview
              </TabsTrigger>
              <TabsTrigger value="ledger" className="text-[11px] px-1">
                <BookOpen className="h-3 w-3 mr-0.5" /> Ledger
              </TabsTrigger>
            </TabsList>

            <TabsContent value="list" className="mt-2">
              {renderInvoiceList()}
            </TabsContent>

            <TabsContent value="detail" className="mt-2">
              {selectedInvoice ? (
                <InvoiceDetailPanel invoice={selectedInvoice} onPaymentComplete={fetchInvoices} payTrigger={payTrigger} />
              ) : (
                <Card className="flex items-center justify-center py-10 rounded-xl border-neutral-200 bg-[#FAF8F4]/30">
                  <p className="text-sm text-neutral-500">Select an invoice from List tab</p>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="preview" className="mt-2">
              {selectedInvoice ? (
                <CommercialInvoicePreview
                  invoice={selectedInvoice}
                  clinicName={clinic?.clinic_name || 'Medikno Clinic'}
                  clinicGstin={clinic?.gstin}
                  clinicAddress={clinic?.address}
                  clinicState={clinic?.state_code}
                  clinicLogoUrl={clinic?.clinic_logo_url}
                />
              ) : (
                <Card className="flex items-center justify-center py-10 rounded-xl border-neutral-200 bg-[#FAF8F4]/30">
                  <p className="text-sm text-neutral-500">Select an invoice for preview</p>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="ledger" className="mt-2">
              <BalanceLedgerSummary invoices={invoices} />
            </TabsContent>
          </Tabs>
        )}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────
  // DEFAULT MODE — billing workspace
  // ─────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">
      {/* Compact header: patient identity + billing summary + actions */}
      <Card className="border-b border-neutral-200 bg-white">
        <CardContent className="px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-4 shrink-0">
              {onBack && (
                <Button variant="outline" size="sm" onClick={onBack} className="shrink-0 border-neutral-200 text-neutral-600 hover:bg-neutral-50">
                  <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
                </Button>
              )}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full border border-neutral-200 bg-[#FAF8F4]/60 flex items-center justify-center shrink-0">
                  <User className="h-5 w-5 text-neutral-600" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-neutral-950 leading-tight truncate">
                    {patientInfo?.full_name || 'Patient'}
                  </h2>
                  <div className="flex items-center gap-2 mt-0.5">
                    {patientInfo?.phone && (
                      <span className="text-xs text-neutral-500 flex items-center gap-1">
                        <Phone className="h-3 w-3 shrink-0" />{patientInfo.phone}
                      </span>
                    )}
                    {patientInfo?.email && (
                      <span className="text-xs text-neutral-500 flex items-center gap-1 ml-2">
                        <Mail className="h-3 w-3 shrink-0" />{patientInfo.email}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Summary row: Total Revenue, Outstanding, Paid, Pending */}
            <div className="flex flex-col sm:flex-row gap-2 flex-wrap min-w-[250px]">
              <StatChip label="Total Revenue" value={toINR(totalRevenue)} accent="emerald" icon={<IndianRupee />} />
              <StatChip label="Outstanding" value={toINR(totalOutstanding)} accent="amber" valueClass={totalOutstanding > 0 ? 'text-amber-700' : 'text-emerald-700'} icon={<CreditCard />} />
              <StatChip label="Paid" value={paidCount} accent="neutral" />
              <StatChip label="Pending" value={pendingCount} accent="neutral" />
            </div>

            <div className="ml-auto shrink-0">
              <Button onClick={handleNewInvoice} disabled={showCreator || !permissions.canCreateInvoice} className="bg-neutral-950 text-white hover:bg-neutral-800 h-9 text-sm px-4 shrink-0">
                <Plus className="h-4 w-4 mr-1.5" /> New Invoice
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filter toolbar: search + status */}
      <Card>
        <CardContent className="p-3.5 border-b border-neutral-100 bg-[#FAF8F4]/40">
          <div className="flex flex-col sm:flex-row gap-3 items-end sm:items-center">
            <div className="relative flex-1 w-full sm:w-72 shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
              <Input
                placeholder="Search invoice number…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 rounded-lg border-neutral-200 bg-white focus-visible:ring-emerald/40 text-sm"
              />
            </div>
            <Select
              value={filterStatus}
              onValueChange={setFilterStatus}
              className="w-full sm:w-56 shrink-0"
            >
              <SelectValue placeholder="Filter by status" />
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="partially_paid">Partial</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Main workspace: invoice list | detail + preview */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left — Invoice List (always visible) */}
        <div className="lg:col-span-4 min-h-[400px]">
          {showCreator ? (
            <PatientInvoiceCreator
              patientId={patientId}
              patientName={patientInfo?.full_name || 'Patient'}
              clinicId={effectiveClinicId}
              caseSheetId={caseSheetId}
              doctorId={undefined}
              appointmentId={appointmentId}
              onInvoiceCreated={handleInvoiceCreated}
              onCancel={() => setShowCreator(false)}
            />
          ) : (
            renderInvoiceList()
          )}
        </div>

        {/* Right — Invoice Detail + Commercial Invoice Preview */}
        <div className="lg:col-span-8 min-h-[400px]">
          {selectedInvoice ? (
            <div className="space-y-5">
              <InvoiceDetailPanel invoice={selectedInvoice} onPaymentComplete={fetchInvoices} payTrigger={payTrigger} />
              <CommercialInvoicePreview
                invoice={selectedInvoice}
                clinicName={clinic?.clinic_name || 'Medikno Clinic'}
                clinicGstin={clinic?.gstin}
                clinicAddress={clinic?.address}
                clinicState={clinic?.state_code}
                clinicLogoUrl={clinic?.clinic_logo_url}
              />
            </div>
          ) : (
            <Card className="flex flex-col items-center justify-center py-14 rounded-xl border-neutral-200 border bg-[#FAF8F4]/30 text-center">
              <FileText className="h-10 w-10 text-neutral-300 mb-2" />
              <h3 className="text-sm font-medium text-neutral-950">Select an invoice</h3>
              <p className="text-xs text-neutral-500 mt-0.5 max-w-xs">
                Tap an invoice in the list to view its details, ledger, and printable preview.
              </p>
            </Card>
          )}
        </div>
      </div>

      {/* Aging Analysis, Invoice Ledger, Payment Timeline */}
      <BalanceLedgerSummary invoices={invoices} />
    </div>
  );
};

export default PatientBillingSheet;
