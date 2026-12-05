import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Loader2, Plus, Search, Receipt, Calendar, User, Phone, ArrowLeft, FileText, Eye, BookOpen } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { InvoiceDetailPanel } from './InvoiceDetailPanel';
import { CommercialInvoicePreview } from './CommercialInvoicePreview';
import { RevenueSummaryCard } from './RevenueSummaryCard';
import { PatientInvoiceCreator } from './PatientInvoiceCreator';
import { BalanceLedgerSummary } from './BalanceLedgerSummary';
import { useClinic } from '@/hooks/useClinic';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';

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
}

export const PatientBillingSheet: React.FC<PatientBillingSheetProps> = ({
  patientId,
  caseSheetId,
  appointmentId,
  inline = false,
  clinicId: clinicIdProp,
}) => {
  const { clinic } = useClinic();
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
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

  const filteredInvoices = invoices.filter(inv =>
    !searchQuery || inv.invoice_number?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalRevenue = invoices.reduce((s, i) => s + (i.paid_amount || 0), 0);
  const totalOutstanding = invoices.reduce((s, i) => s + (i.total_amount - (i.paid_amount || 0)), 0);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid': return 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20';
      case 'partially_paid': return 'bg-scoring-average/10 text-scoring-average border-scoring-average/20';
      case 'pending': return 'bg-muted text-muted-foreground border-border';
      case 'cancelled': return 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  const handleInvoiceCreated = (invoiceId: string) => {
    setShowCreator(false);
    setSelectedInvoiceId(invoiceId);
    setActiveTab('detail');
    fetchInvoices();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Shared invoice list renderer
  const renderInvoiceList = () => (
    <>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <Receipt className="h-3.5 w-3.5" /> Invoices ({invoices.length})
        </p>
        <Button onClick={handleNewInvoice} size="sm" variant="outline" className="h-7 text-xs" disabled={showCreator || !permissions.canCreateInvoice}>
          <Plus className="h-3 w-3 mr-1" /> New
        </Button>
      </div>
      <div className="relative mb-2">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder="Search..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-8 h-8 text-xs"
        />
      </div>
      <ScrollArea className={inline ? "max-h-[400px]" : "h-[500px]"}>
        <div className="space-y-2">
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
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-border hover:border-primary/30 hover:bg-muted/30'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-mono font-medium text-foreground">{inv.invoice_number}</span>
                    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${getStatusColor(inv.status)}`}>
                      {inv.status === 'partially_paid' ? 'Partial' : inv.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground mb-1">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(inv.invoice_date), 'dd MMM yyyy')}
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-semibold text-foreground">₹{inv.total_amount.toFixed(0)}</span>
                    <div className="flex items-center gap-2">
                      {balance > 0 && (
                        <span className="text-[11px] font-medium text-scoring-average">Due: ₹{balance.toFixed(0)}</span>
                      )}
                      {balance > 0 && inv.status !== 'cancelled' && (
                        <Button
                          size="sm"
                          variant="default"
                          className="h-6 px-2 text-[10px]"
                          onClick={(e) => handlePayClick(e, inv.id)}
                        >
                          Pay ₹{balance.toFixed(0)}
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
    </>
  );

  // ── INLINE MODE (tabbed single-column) ──
  if (inline) {
    return (
      <div className="space-y-3">
        {/* Compact header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">{patientInfo?.full_name || 'Patient'}</p>
              {patientInfo?.phone && (
                <p className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                  <Phone className="h-2.5 w-2.5" />{patientInfo.phone}
                </p>
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Outstanding</p>
            <p className={`text-sm font-bold ${totalOutstanding > 0 ? 'text-scoring-average' : 'text-scoring-excellent'}`}>
              ₹{totalOutstanding.toLocaleString('en-IN')}
            </p>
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
                <Card className="flex items-center justify-center py-12">
                  <p className="text-xs text-muted-foreground">Select an invoice from List tab</p>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="preview" className="mt-2">
              {selectedInvoice ? (
                <CommercialInvoicePreview invoice={selectedInvoice} clinicName={clinic?.clinic_name || 'Medikno Clinic'} clinicGstin={clinic?.gstin} clinicAddress={clinic?.address} clinicState={clinic?.state_code} clinicLogoUrl={clinic?.clinic_logo_url} />
              ) : (
                <Card className="flex items-center justify-center py-12">
                  <p className="text-xs text-muted-foreground">Select an invoice from List tab</p>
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

  // ── DEFAULT MODE (3-panel grid) ──
  return (
    <div className="space-y-6">
      {/* Patient Header + Revenue Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardContent className="py-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold text-foreground">{patientInfo?.full_name || 'Patient'}</h2>
              <div className="flex gap-4 text-sm text-muted-foreground">
                {patientInfo?.phone && (
                  <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{patientInfo.phone}</span>
                )}
                {patientInfo?.email && <span>{patientInfo.email}</span>}
              </div>
            </div>
            <Button onClick={handleNewInvoice} size="sm" disabled={showCreator || !permissions.canCreateInvoice}>
              <Plus className="h-4 w-4 mr-1" /> New Invoice
            </Button>
          </CardContent>
        </Card>
        <RevenueSummaryCard totalRevenue={totalRevenue} totalOutstanding={totalOutstanding} invoices={invoices} />
      </div>

      {/* Main 3-panel layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left — Invoice List OR Creator */}
        <div className="lg:col-span-3">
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
            <Card className="h-full">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Receipt className="h-4 w-4" /> Invoices ({invoices.length})
                </CardTitle>
                <div className="relative mt-2">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 h-8 text-xs"
                  />
                </div>
              </CardHeader>
              <ScrollArea className="h-[500px]">
                <div className="px-3 pb-3 space-y-2">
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
                          className={`p-3 rounded-lg border cursor-pointer transition-all ${
                            isSelected
                              ? 'border-primary bg-primary/5 shadow-sm'
                              : 'border-border hover:border-primary/30 hover:bg-muted/30'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-mono font-medium text-foreground">{inv.invoice_number}</span>
                            <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${getStatusColor(inv.status)}`}>
                              {inv.status === 'partially_paid' ? 'Partial' : inv.status}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-muted-foreground mb-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(inv.invoice_date), 'dd MMM yyyy')}
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-semibold text-foreground">₹{inv.total_amount.toFixed(0)}</span>
                            <div className="flex items-center gap-2">
                              {balance > 0 && (
                                <span className="text-[11px] font-medium text-scoring-average">Due: ₹{balance.toFixed(0)}</span>
                              )}
                              {balance > 0 && inv.status !== 'cancelled' && (
                                <Button
                                  size="sm"
                                  variant="default"
                                  className="h-6 px-2 text-[10px]"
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
            </Card>
          )}
        </div>

        {/* Center — Invoice Detail + Balance Ledger */}
        <div className="lg:col-span-5">
          {selectedInvoice ? (
            <InvoiceDetailPanel invoice={selectedInvoice} onPaymentComplete={fetchInvoices} payTrigger={payTrigger} />
          ) : (
            <Card className="h-full flex items-center justify-center">
              <p className="text-sm text-muted-foreground">Select an invoice to view details</p>
            </Card>
          )}
        </div>

        {/* Right — Commercial Invoice Preview */}
        <div className="lg:col-span-4">
          {selectedInvoice ? (
            <CommercialInvoicePreview invoice={selectedInvoice} clinicName={clinic?.clinic_name || 'Medikno Clinic'} clinicGstin={clinic?.gstin} clinicAddress={clinic?.address} clinicState={clinic?.state_code} clinicLogoUrl={clinic?.clinic_logo_url} />
          ) : (
            <Card className="h-full flex items-center justify-center">
              <p className="text-sm text-muted-foreground">Select an invoice for preview</p>
            </Card>
          )}
        </div>
      </div>

      {/* Balance Ledger Summary — full width below panels */}
      <BalanceLedgerSummary invoices={invoices} />
    </div>
  );
};
