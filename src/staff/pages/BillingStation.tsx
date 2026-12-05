import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Receipt, 
  CreditCard, 
  Banknote,
  Search,
  Plus,
  Printer,
  CheckCircle2,
  Clock,
  IndianRupee,
  Eye,
  Pencil,
  Smartphone,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { StaffCreateInvoiceDialog } from '../components/billing/StaffCreateInvoiceDialog';
import { StaffCollectPaymentDialog } from '../components/billing/StaffCollectPaymentDialog';
import { TextToPayDialog } from '../components/billing/TextToPayDialog';
import { InvoiceViewDialog } from '@/components/calendar/InvoiceViewDialog';
import { useClinicBranding } from '@/hooks/useClinicBranding';
import { InvoiceEditDialog } from '@/components/calendar/InvoiceEditDialog';
import { PasswordVerificationDialog } from '@/components/calendar/PasswordVerificationDialog';
import { getInvoiceStatusClasses, getInvoiceStatusLabel, isInvoiceOutstanding, isInvoiceSettled } from '@/lib/invoiceStatus';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import { StaffTaskBoard } from '../components/StaffTaskBoard';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';

interface PendingCharge {
  appointment_id: string;
  patient_id: string;
  patient_name: string;
  time_label: string;
  status: string;
}


interface Invoice {
  id: string;
  invoice_number: string;
  patient_id: string;
  clinic_id: string;
  total_amount: number;
  paid_amount: number;
  status: string;
  created_at: string;
  token_id?: string | null;
  subtotal?: number;
  discount_amount?: number;
  discount_percent?: number;
  tax_amount?: number;
  invoice_date?: string;
  doctor_id?: string | null;
  patient?: {
    full_name: string;
    phone: string | null;
  };
  doctor?: {
    full_name: string;
  } | null;
}

interface InvoiceItem {
  id?: string;
  item_type: 'service' | 'consumable';
  item_name: string;
  quantity: number;
  unit_price: number;
  tax_percent?: number;
  tax_amount?: number;
  total_amount: number;
}

interface DailySummary {
  total_invoices: number;
  total_amount: number;
  cash_collected: number;
  card_collected: number;
  upi_collected: number;
  pending_amount: number;
}

export const BillingStation = () => {
  const { staffProfile } = useStaffAuth();
  const permissions = useClinicActionPermissions(staffProfile?.clinic_id);
  const { toast } = useToast();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [invoiceVisit, setInvoiceVisit] = useState<PendingCharge | null>(null);
  const [collectOpen, setCollectOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  
  // View/Edit dialog state
  const [viewInvoice, setViewInvoice] = useState<any>(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editInvoice, setEditInvoice] = useState<any>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [pendingEditInvoice, setPendingEditInvoice] = useState<Invoice | null>(null);
  const [textToPayOpen, setTextToPayOpen] = useState(false);
  const [textToPayInvoice, setTextToPayInvoice] = useState<Invoice | null>(null);

  const [summary, setSummary] = useState<DailySummary>({
    total_invoices: 0,
    total_amount: 0,
    cash_collected: 0,
    card_collected: 0,
    upi_collected: 0,
    pending_amount: 0,
  });

  const navigate = useNavigate();
  const [pendingCharges, setPendingCharges] = useState<PendingCharge[]>([]);

  const [resolvedBranchId, setResolvedBranchId] = useState<string | null>(staffProfile?.branch_id || null);

  useEffect(() => {
    let active = true;
    const resolveBranch = async () => {
      if (staffProfile?.branch_id) {
        if (active) setResolvedBranchId(staffProfile.branch_id);
        return;
      }
      const cId = staffProfile?.clinic_id;
      if (cId) {
        const { data: b } = await supabase
          .from('clinic_branches')
          .select('id')
          .eq('clinic_id', cId)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();
        if (active && b?.id) {
          setResolvedBranchId(b.id);
          return;
        }
      }
      if (active) setResolvedBranchId(null);
    };
    if (staffProfile) {
      resolveBranch();
    }
    return () => { active = false; };
  }, [staffProfile]);

  const effectiveBranchId = staffProfile?.branch_id || resolvedBranchId || null;
  const clinicId = staffProfile?.clinic_id || invoices[0]?.clinic_id || '';

  // Realtime subscription: sync invoices, payments, and registers across doctor/admin portals
  useEffect(() => {
    if (!staffProfile) return;
    fetchInvoices();
    fetchPendingCharges();

    const cId = staffProfile.clinic_id;
    const channelName = `billing-station-${cId || 'all'}-${effectiveBranchId || 'all'}`;
    const channel = supabase.channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'invoices', ...(cId ? { filter: `clinic_id=eq.${cId}` } : {}) }, () => {
        fetchInvoices();
        fetchPendingCharges();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments', ...(cId ? { filter: `clinic_id=eq.${cId}` } : {}) }, () => {
        fetchInvoices();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cash_registers', ...(cId ? { filter: `clinic_id=eq.${cId}` } : {}) }, () => {
        fetchInvoices();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [staffProfile, effectiveBranchId]);

  /** Finished visits today that still have no bill — the charges queue. */
  const fetchPendingCharges = async () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const branchId = effectiveBranchId;
    const cId = clinicId || staffProfile?.clinic_id;
    if (!branchId && !cId) return;

    let apptQuery = supabase
      .from('appointments')
      .select('id, patient_id, appointment_date, status, patient:profiles!appointments_patient_id_fkey(full_name)')
      .in('status', ['completed', 'pay_pending'])
      .gte('appointment_date', `${today}T00:00:00`)
      .lte('appointment_date', `${today}T23:59:59`)
      .is('deleted_at', null);

    if (branchId) {
      apptQuery = apptQuery.eq('branch_id', branchId);
    } else if (cId) {
      apptQuery = apptQuery.eq('clinic_id', cId);
    }

    const { data: appts } = await apptQuery;

    const rows = (appts ?? []) as any[];
    const patientIds = Array.from(new Set(rows.map((r) => r.patient_id))).filter(Boolean);
    let billedPatients = new Set<string>();
    if (patientIds.length) {
      let billedQuery = supabase
        .from('invoices')
        .select('patient_id')
        .eq('invoice_date', today)
        .in('patient_id', patientIds);

      if (branchId) {
        billedQuery = billedQuery.eq('branch_id', branchId);
      } else if (cId) {
        billedQuery = billedQuery.eq('clinic_id', cId);
      }

      const { data: billed } = await billedQuery;
      billedPatients = new Set((billed ?? []).map((b: any) => b.patient_id));
    }

    setPendingCharges(
      rows
        .filter((r) => !billedPatients.has(r.patient_id))
        .map((r) => ({
          appointment_id: r.id,
          patient_id: r.patient_id,
          patient_name: r.patient?.full_name || 'Unknown patient',
          time_label: format(new Date(r.appointment_date), 'h:mm a'),
          status: r.status,
        }))
    );
  };


  const fetchInvoices = async () => {
    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      const branchId = effectiveBranchId;
      const cId = clinicId || staffProfile?.clinic_id;
      
      let query = supabase
        .from('invoices')
        .select(`
          id,
          invoice_number,
          patient_id,
          clinic_id,
          total_amount,
          paid_amount,
          status,
          created_at,
          token_id,
          subtotal,
          discount_amount,
          discount_percent,
          tax_amount,
          invoice_date,
          doctor_id,
          patient:patient_id (
            full_name,
            phone
          ),
          doctor:doctor_id (
            full_name
          )
        `)
        .gte('created_at', `${today}T00:00:00`)
        .order('created_at', { ascending: false });

      if (branchId) {
        query = query.eq('branch_id', branchId);
      } else if (cId) {
        query = query.eq('clinic_id', cId);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Failed to load invoices:', error);
        toast({
          title: 'Could not load invoices',
          description: error.message,
          variant: 'destructive',
        });
      }

      const invoiceData = (data as unknown as Invoice[]) || [];
      setInvoices(invoiceData);

      // Fetch real payment breakdown
      const totalAmount = invoiceData.reduce((sum, inv) => sum + (inv.total_amount || 0), 0);
      const paidAmount = invoiceData.reduce((sum, inv) => sum + (inv.paid_amount || 0), 0);

      let cashCollected = 0, cardCollected = 0, upiCollected = 0;
      
      const paymentClinicId = cId || invoiceData[0]?.clinic_id;
      if (paymentClinicId) {
        let pQuery = supabase
          .from('payments')
          .select('payment_method, amount')
          .eq('clinic_id', paymentClinicId)
          .eq('status', 'completed')
          .gte('created_at', `${today}T00:00:00`);

        const { data: payments } = await pQuery;

        (payments || []).forEach(p => {
          const amt = Number(p.amount) || 0;
          if (p.payment_method === 'cash') cashCollected += amt;
          else if (p.payment_method === 'card') cardCollected += amt;
          else if (p.payment_method === 'upi') upiCollected += amt;
        });
      }

      setSummary({
        total_invoices: invoiceData.length,
        total_amount: totalAmount,
        cash_collected: cashCollected,
        card_collected: cardCollected,
        upi_collected: upiCollected,
        pending_amount: totalAmount - paidAmount,
      });
    } catch (error) {
      console.error('Error fetching invoices:', error);
    } finally {
      setLoading(false);
    }
  };

  const openCollectPayment = (invoice: Invoice) => {
    if (!permissions.canCreateInvoice) return;
    setSelectedInvoice(invoice);
    setCollectOpen(true);
  };

  const openViewInvoice = async (invoice: Invoice) => {
    // Fetch invoice items and payments for view dialog
    const [{ data: items }, { data: payments }] = await Promise.all([
      supabase.from('invoice_items').select('*').eq('invoice_id', invoice.id),
      supabase.from('payments').select('payment_method, amount, status').eq('invoice_id', invoice.id),
    ]);

    setViewInvoice({
      id: invoice.id,
      invoice_number: invoice.invoice_number,
      invoice_date: invoice.invoice_date || invoice.created_at,
      subtotal: invoice.subtotal || invoice.total_amount,
      discount_amount: invoice.discount_amount || 0,
      discount_percent: invoice.discount_percent || 0,
      tax_amount: invoice.tax_amount || 0,
      total_amount: invoice.total_amount,
      status: invoice.status,
      paid_amount: invoice.paid_amount,
      patient: invoice.patient ? { full_name: invoice.patient.full_name, phone: invoice.patient.phone || undefined } : undefined,
      doctor: invoice.doctor ? { full_name: invoice.doctor.full_name } : undefined,
      items: (items || []).map((i: any) => ({
        id: i.id,
        item_type: i.item_type,
        item_name: i.item_name,
        quantity: i.quantity,
        unit_price: i.unit_price,
        tax_percent: i.tax_percent,
        tax_amount: i.tax_amount,
        total_amount: i.total_amount,
      })),
      payments: (payments || []).map((p: any) => ({
        payment_method: p.payment_method,
        amount: Number(p.amount),
        status: p.status,
      })),
    });
    setViewOpen(true);
  };

  const openEditInvoice = async (invoice: Invoice) => {
    if (!permissions.canEditInvoice) return;
    const isPaidOrCompleted = invoice.status === 'paid' || invoice.status === 'completed';

    if (isPaidOrCompleted) {
      // Require password verification first
      setPendingEditInvoice(invoice);
      setPasswordOpen(true);
    } else {
      await loadAndOpenEdit(invoice);
    }
  };

  const loadAndOpenEdit = async (invoice: Invoice) => {
    const { data: items } = await supabase
      .from('invoice_items')
      .select('*')
      .eq('invoice_id', invoice.id);

    setEditInvoice({
      id: invoice.id,
      invoice_number: invoice.invoice_number,
      subtotal: invoice.subtotal || invoice.total_amount,
      discount_amount: invoice.discount_amount || 0,
      discount_percent: invoice.discount_percent || 0,
      tax_amount: invoice.tax_amount || 0,
      total_amount: invoice.total_amount,
      items: (items || []).map((i: any) => ({
        id: i.id,
        item_type: i.item_type,
        item_name: i.item_name,
        quantity: i.quantity,
        unit_price: i.unit_price,
        tax_percent: i.tax_percent,
        tax_amount: i.tax_amount,
        total_amount: i.total_amount,
      })),
    });
    setEditOpen(true);
  };

  const handlePasswordVerified = async () => {
    if (pendingEditInvoice) {
      await loadAndOpenEdit(pendingEditInvoice);
      setPendingEditInvoice(null);
    }
  };

  const handleEditSaved = async () => {
    // If the invoice was paid/completed, mark it as amended
    if (pendingEditInvoice || (editInvoice && invoices.find(i => i.id === editInvoice.id && (i.status === 'paid' || i.status === 'completed')))) {
      const invoiceId = editInvoice?.id;
      if (invoiceId) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from('invoices')
            .update({
              amended_by: user.id,
              amended_at: new Date().toISOString(),
            } as any)
            .eq('id', invoiceId);
        }
      }
    }
    fetchInvoices();
  };

  const pendingInvoices = invoices.filter(inv => isInvoiceOutstanding(inv.status));
  const paidInvoices = invoices.filter(inv => isInvoiceSettled(inv.status));

  const { branding } = useClinicBranding(clinicId);

  const renderInvoiceRow = (invoice: Invoice, showCollect: boolean) => (
    <div 
      key={invoice.id} 
      className="flex items-center justify-between p-4 hover:bg-muted/50"
    >
      <div>
        <div className="flex items-center gap-2">
          <p className="font-medium">{invoice.patient?.full_name}</p>
          <Badge variant="outline" className="text-xs">
            {invoice.invoice_number}
          </Badge>
          {invoice.token_id && (
            <Badge variant="secondary" className="text-[10px]">
              From Calendar
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {format(new Date(invoice.created_at), 'h:mm a')}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <div className="text-right mr-2">
          <p className={cn('font-bold text-lg', isInvoiceSettled(invoice.status) && 'text-scoring-excellent')}>
            ₹{invoice.total_amount.toLocaleString()}
          </p>
          {invoice.paid_amount > 0 && !isInvoiceSettled(invoice.status) && (
            <p className="text-xs text-muted-foreground">
              Paid: ₹{invoice.paid_amount.toLocaleString()}
            </p>
          )}
          <Badge variant="outline" className={cn('text-xs mt-0.5', getInvoiceStatusClasses(invoice.status))}>
            {isInvoiceSettled(invoice.status) && <CheckCircle2 className="h-3 w-3 mr-1" />}
            {getInvoiceStatusLabel(invoice.status)}
          </Badge>
        </div>
        <Button 
          variant="outline" 
          size="icon" 
          className="h-8 w-8"
          onClick={() => openViewInvoice(invoice)}
          title="View Invoice"
        >
          <Eye className="h-4 w-4" />
        </Button>
        <Button 
          variant="outline" 
          size="icon" 
          className="h-8 w-8"
          onClick={() => openEditInvoice(invoice)}
          disabled={!permissions.canEditInvoice}
          title="Edit Invoice"
        >
          <Pencil className="h-4 w-4" />
        </Button>
        {showCollect && permissions.canCreateInvoice && (
          <>
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1 text-xs text-primary border-primary/30 hover:bg-primary/5"
              onClick={() => {
                setTextToPayInvoice(invoice);
                setTextToPayOpen(true);
              }}
              title="Send WhatsApp/SMS Payment Link"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Pay Link
            </Button>
            <Button 
              size="sm"
              onClick={() => openCollectPayment(invoice)}
            >
              <Banknote className="h-4 w-4 mr-1" />
              Collect
            </Button>
          </>
        )}
        {!showCollect && (
          <Button aria-label="Print" variant="outline" size="icon" className="h-8 w-8" title="Print">
            <Printer className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Billing</h1>
          <p className="text-muted-foreground">Charges, payments and invoices for today</p>
        </div>
        <Button disabled={!permissions.canCreateInvoice} onClick={() => { setInvoiceVisit(null); setCreateOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" />
          Create Invoice
        </Button>
      </div>

      {/* Plain-language pending work for billing staff */}
      <StaffTaskBoard
        quickLinks={[
          { label: 'Open the cash register', description: 'Record your opening cash', to: '/staff/cash-register/open' },
          { label: 'Close and reconcile', description: 'Match cash at end of shift', to: '/staff/cash-register/close' },
          { label: 'Petty cash', description: 'Log small clinic expenses', to: '/staff/petty-cash' },
        ]}
      />



      {/* Daily Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Receipt className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{summary.total_invoices}</p>
                <p className="text-xs text-muted-foreground">Today's Invoices</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-scoring-excellent/10">
                <IndianRupee className="h-5 w-5 text-scoring-excellent" />
              </div>
              <div>
                <p className="text-2xl font-bold">₹{summary.total_amount.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Total Billing</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <Clock className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">₹{summary.pending_amount.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Pending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-scoring-good/10">
                <CheckCircle2 className="h-5 w-5 text-scoring-good" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  ₹{(summary.total_amount - summary.pending_amount).toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">Collected</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payment Methods Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Collection by Payment Method</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <Banknote className="h-6 w-6 text-scoring-excellent" />
              <div>
                <p className="font-semibold">₹{summary.cash_collected.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Cash</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <CreditCard className="h-6 w-6 text-primary" />
              <div>
                <p className="font-semibold">₹{summary.card_collected.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Card</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <Receipt className="h-6 w-6 text-category-medicine" />
              <div>
                <p className="font-semibold">₹{summary.upi_collected.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">UPI</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Charges → Payments → Invoices */}
      <Tabs defaultValue="charges" className="space-y-4">
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="charges">
              To bill ({pendingCharges.length})
            </TabsTrigger>
            <TabsTrigger value="pending">
              Awaiting payment ({pendingInvoices.length})
            </TabsTrigger>
            <TabsTrigger value="paid">
              Paid ({paidInvoices.length})
            </TabsTrigger>
            <TabsTrigger value="all">All bills ({invoices.length})</TabsTrigger>
          </TabsList>
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search invoice..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 w-60"
            />
          </div>
        </div>

        <TabsContent value="charges">
          <Card>
            <CardContent className="p-0">
              {pendingCharges.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  Every finished visit today has a bill. Nothing to charge.
                </p>
              ) : (
                <div className="divide-y">
                  {pendingCharges.map((charge) => (
                    <div
                      key={charge.appointment_id}
                      className="flex items-center justify-between p-4 hover:bg-muted/50"
                    >
                      <div>
                        <p className="font-medium">{charge.patient_name}</p>
                        <p className="text-sm text-muted-foreground">
                          Visit finished at {charge.time_label} · no bill yet
                        </p>
                      </div>
                      <Button disabled={!permissions.canCreateInvoice} size="sm" onClick={() => { setInvoiceVisit(charge); setCreateOpen(true); }}>
                        <Plus className="h-4 w-4 mr-1" />
                        Create bill
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>



        <TabsContent value="pending">
          <Card>
            <CardContent className="p-0">
              {pendingInvoices.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No pending invoices</p>
              ) : (
                <div className="divide-y">
                  {pendingInvoices.map((invoice) => renderInvoiceRow(invoice, true))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="paid">
          <Card>
            <CardContent className="p-0">
              {paidInvoices.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No paid invoices today</p>
              ) : (
                <div className="divide-y">
                  {paidInvoices.map((invoice) => renderInvoiceRow(invoice, false))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="all">
          <Card>
            <CardContent className="p-0">
              {loading ? (
                <p className="text-center text-muted-foreground py-8">Loading...</p>
              ) : invoices.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No invoices today</p>
              ) : (
                <div className="divide-y">
                  {invoices
                    .filter(inv => 
                      inv.patient?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      inv.invoice_number?.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map((invoice) => renderInvoiceRow(invoice, !isInvoiceSettled(invoice.status)))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Where these bills show up */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Where these bills go</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Every bill you save here feeds the clinic's money reports and appears in the
            patient's own app under their billing history — you don't need to send anything twice.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/staff/cash-register/close')}>
              Day-end collection summary
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('/staff/petty-cash')}>
              Petty cash log
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('/staff/calendar')}>
              Patient visits calendar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Dialogs */}
      {staffProfile && (
        <StaffCreateInvoiceDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          branchId={effectiveBranchId}
          clinicId={clinicId}
          patientId={invoiceVisit?.patient_id}
          patientName={invoiceVisit?.patient_name}
          appointmentId={invoiceVisit?.appointment_id}
          onInvoiceCreated={() => { fetchInvoices(); fetchPendingCharges(); }}
        />
      )}


      <StaffCollectPaymentDialog
        open={collectOpen}
        onOpenChange={setCollectOpen}
        invoice={selectedInvoice ? {
          id: selectedInvoice.id,
          invoice_number: selectedInvoice.invoice_number,
          total_amount: selectedInvoice.total_amount,
          paid_amount: selectedInvoice.paid_amount,
          clinic_id: selectedInvoice.clinic_id,
          patient_name: selectedInvoice.patient?.full_name,
        } : null}
        onPaymentCollected={fetchInvoices}
      />

      {/* Invoice View Dialog */}
      {viewInvoice && (
        <InvoiceViewDialog
          open={viewOpen}
          onClose={() => { setViewOpen(false); setViewInvoice(null); }}
          invoice={viewInvoice}
          clinic={branding}
          canEdit={true}
          isCompletedAppointment={viewInvoice?.status === 'paid' || viewInvoice?.status === 'completed'}
          onInvoiceUpdated={fetchInvoices}
        />
      )}

      {/* Invoice Edit Dialog */}
      {editInvoice && (
        <InvoiceEditDialog
          open={editOpen}
          onClose={() => { setEditOpen(false); setEditInvoice(null); }}
          invoice={editInvoice}
          onSaved={handleEditSaved}
        />
      )}

      {/* Password Verification for paid invoice edits */}
      <PasswordVerificationDialog
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
        onVerified={handlePasswordVerified}
        title="Verify to Edit Paid Invoice"
        description="This invoice has been paid. Enter your password to unlock editing. Changes will be logged as an amendment."
      />

      {/* Instant Text-to-Pay / WhatsApp Modal */}
      <TextToPayDialog
        open={textToPayOpen}
        onOpenChange={setTextToPayOpen}
        invoice={textToPayInvoice ? {
          id: textToPayInvoice.id,
          invoice_number: textToPayInvoice.invoice_number,
          total_amount: textToPayInvoice.total_amount,
          paid_amount: textToPayInvoice.paid_amount,
          patient_name: textToPayInvoice.patient?.full_name,
          patient_phone: textToPayInvoice.patient?.phone,
        } : null}
      />
    </div>
  );
};
