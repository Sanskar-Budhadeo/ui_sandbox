import React, { useState, useEffect, useMemo } from 'react';
import { searchPatients as sharedPatientSearch, resolveClinicId } from '@/shared/hooks/usePatientSearch';
import { AddPatientDialog } from '@/shared/components/patients/AddPatientDialog';
import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';
import { UserPlus } from 'lucide-react';
import { getPriceTaxModeResolver, taxLine } from '@/shared/lib/prescriptionBilling';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import {
  Search,
  FlaskConical,
  Clock,
  Loader2,
  User,
  ShoppingCart,
  CreditCard,
  ArrowLeft,
  ArrowRight,
  Check,
  X,
} from 'lucide-react';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface LabTestCatalogItem {
  id: string;
  test_name: string;
  test_code: string | null;
  category: string;
  sample_type: string | null;
  turnaround_hours: number | null;
  price: number | null;
  discount_type: string | null;
  discount_value: number | null;
}

interface PatientResult {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
}

interface LabTestBookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId?: string;
  patientName?: string;
  doctorId?: string;
  clinicId?: string;
  branchId?: string;
  appointmentId?: string;
  /** Open the Collect Payment box after ordering (off on patient self-service kiosk). */
  collectPayment?: boolean;
  onSuccess?: () => void;
}

type Step = 'patient' | 'tests' | 'review';

export const LabTestBookingDialog: React.FC<LabTestBookingDialogProps> = ({
  open,
  onOpenChange,
  patientId: propPatientId,
  patientName: propPatientName,
  doctorId,
  clinicId: propClinicId,
  branchId,
  appointmentId,
  collectPayment = true,
  onSuccess,
}) => {
  const [clinicId, setClinicId] = useState<string | undefined>(propClinicId);
  const [userId, setUserId] = useState<string | null>(null);
  const [showAddPatient, setShowAddPatient] = useState(false);
  const [collectFor, setCollectFor] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      const uid = data.user?.id ?? null;
      if (cancelled) return;
      setUserId(uid);
      let cid = propClinicId;
      if (!cid && branchId) {
        const { data: b } = await supabase.from('clinic_branches').select('clinic_id').eq('id', branchId).maybeSingle();
        cid = (b as any)?.clinic_id || undefined;
      }
      if (!cid && appointmentId) {
        const { data: a } = await supabase.from('appointments').select('clinic_id').eq('id', appointmentId).maybeSingle();
        cid = (a as any)?.clinic_id || undefined;
      }
      if (!cid && uid) cid = (await resolveClinicId(uid)) || undefined;
      if (!cancelled) setClinicId(cid);
    })();
    return () => { cancelled = true; };
  }, [open, propClinicId, branchId, appointmentId]);

  const skipPatientStep = !!propPatientId;
  const [step, setStep] = useState<Step>(skipPatientStep ? 'tests' : 'patient');

  // Patient search
  const [patientSearch, setPatientSearch] = useState('');
  const [patientResults, setPatientResults] = useState<PatientResult[]>([]);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<PatientResult | null>(
    propPatientId ? { id: propPatientId, full_name: propPatientName || '', phone: null, email: null } : null
  );

  // Lab tests
  const [tests, setTests] = useState<LabTestCatalogItem[]>([]);
  const [loadingTests, setLoadingTests] = useState(false);
  const [testSearch, setTestSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedTests, setSelectedTests] = useState<Set<string>>(new Set());

  // Submission
  const [submitting, setSubmitting] = useState(false);

  // Reset on open/close
  useEffect(() => {
    if (open) {
      setStep(skipPatientStep ? 'tests' : 'patient');
      setSelectedTests(new Set());
      setPatientSearch('');
      setTestSearch('');
      if (propPatientId) {
        setSelectedPatient({ id: propPatientId, full_name: propPatientName || '', phone: null, email: null });
      } else {
        setSelectedPatient(null);
      }
    }
  }, [open]);

  useEffect(() => { if (open) loadTests(); }, [open, clinicId]);

  // Patient search
  useEffect(() => {
    if (patientSearch.length < 2) {
      setPatientResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingPatients(true);
      try {
        const data = await sharedPatientSearch(patientSearch, { clinicId, withEmail: true });
        setPatientResults((data || []) as any);
      } catch (err) {
        console.error('Patient search error:', err);
      } finally {
        setSearchingPatients(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [patientSearch, clinicId]);

  const loadTests = async () => {
    setLoadingTests(true);
    try {
      let query = supabase
        .from('lab_test_catalog')
        .select('id, test_name, test_code, category, sample_type, turnaround_hours, price, discount_type, discount_value')
        .eq('is_active', true)
        .order('category')
        .order('test_name');

      if (clinicId) {
        query = query.eq('clinic_id', clinicId);
      }

      const { data, error } = await query;
      if (error) throw error;
      setTests(data || []);
    } catch (err) {
      console.error('Error loading tests:', err);
      toast.error('Failed to load test catalog');
    } finally {
      setLoadingTests(false);
    }
  };

  const categories = useMemo(() => {
    const cats = new Set(tests.map(t => t.category));
    return ['all', ...Array.from(cats).sort()];
  }, [tests]);

  const filteredTests = useMemo(() => {
    return tests.filter(t => {
      const matchSearch = t.test_name.toLowerCase().includes(testSearch.toLowerCase()) ||
        (t.test_code?.toLowerCase().includes(testSearch.toLowerCase()));
      const matchCat = selectedCategory === 'all' || t.category === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [tests, testSearch, selectedCategory]);

  const selectedTestItems = useMemo(() => {
    return tests.filter(t => selectedTests.has(t.id));
  }, [tests, selectedTests]);

  const calcFinalPrice = (test: LabTestCatalogItem) => {
    const base = test.price || 0;
    if (!test.discount_type || !test.discount_value) return base;
    if (test.discount_type === 'percent') return base - (base * test.discount_value / 100);
    if (test.discount_type === 'amount') return Math.max(0, base - test.discount_value);
    return base;
  };

  const totalAmount = useMemo(() => {
    return selectedTestItems.reduce((sum, t) => sum + calcFinalPrice(t), 0);
  }, [selectedTestItems]);

  const toggleTest = (testId: string) => {
    const next = new Set(selectedTests);
    if (next.has(testId)) next.delete(testId);
    else next.add(testId);
    setSelectedTests(next);
  };

  const generateOrderNumber = () => {
    const d = new Date();
    const dateStr = d.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `LAB-${dateStr}-${rand}`;
  };

  const handleSubmit = async () => {
    if (!selectedPatient) return;
    if (selectedTests.size === 0) {
      toast.error('Please select at least one test');
      return;
    }

    setSubmitting(true);
    try {
      // 1. Create lab_test_orders
      const orders = selectedTestItems.map(test => ({
        order_number: generateOrderNumber(),
        clinic_id: clinicId || null,
        branch_id: branchId || null,
        patient_id: selectedPatient.id,
        doctor_id: doctorId || selectedPatient.id, // fallback
        test_id: test.id,
        test_name: test.test_name,
        test_category: test.category || null,
        appointment_id: appointmentId || null,
        priority: 'routine',
        status: 'pending',
      }));

      const { data: orderData, error: orderError } = await supabase
        .from('lab_test_orders')
        .insert(orders)
        .select();
      if (orderError) throw orderError;

      // 2. Create invoice (clinic_id and invoice_number are required)
      if (clinicId) {
        // Resolve GST per test from master so lines + header carry correct tax.
        const testIds = selectedTestItems.map((t: any) => t.id).filter(Boolean);
        const gstByTestId: Record<string, { gst: number; hsn: string | null; mode: any }> = {};
        const modeFor = await getPriceTaxModeResolver(clinicId, branchId || null);
        if (testIds.length > 0) {
          const { data: catalog } = await supabase
            .from('lab_test_catalog')
            .select('id, gst_percent, hsn_code, price_tax_mode')
            .in('id', testIds);
          (catalog || []).forEach((c: any) => {
            gstByTestId[c.id] = { gst: Number(c.gst_percent) || 0, hsn: c.hsn_code || null, mode: c.price_tax_mode };
          });
        }

        let headerTax = 0;
        let headerCgst = 0;
        let headerSgst = 0;
        let headerTaxable = 0;
        const computed = selectedTestItems.map((test: any) => {
          const unit = Number(test.price || 0);
          const final = Number(calcFinalPrice(test));
          const discount = Math.max(0, unit - final);
          const tl = taxLine(Math.max(0, unit - discount), 1, gstByTestId[test.id]?.gst || 0, modeFor(gstByTestId[test.id]?.mode));
          const masterPct = tl.rate;
          const taxable = tl.taxable;
          const taxAmt = tl.tax;
          const cgst = tl.cgst;
          const sgst = tl.sgst;
          headerTaxable += taxable;
          headerTax += taxAmt;
          headerCgst += cgst;
          headerSgst += sgst;
          return { test, unit, final, discount, masterPct, taxAmt, cgst, sgst,
            lineTotal: Number((taxable + taxAmt).toFixed(2)),
            hsn: gstByTestId[test.id]?.hsn || null };
        });

        // Blank number: the database gives the clinic's next invoice number.
        const invNum = '';
        let invoice: any = null;
        if (appointmentId) {
          const { data: existingInvs } = await supabase
            .from('invoices')
            .select('*')
            .eq('token_id', appointmentId)
            .not('status', 'in', '("cancelled","void","voided","refunded","paid")')
            .order('created_at', { ascending: false });

          const match = (existingInvs || []).find((inv: any) => inv.invoice_type === 'lab')
            || (existingInvs || []).find((inv: any) => inv.invoice_type !== 'package');

          if (match) {
            const addedSubtotal = Number(headerTaxable.toFixed(2));
            const addedTax = headerTax;
            const newSubtotal = Number(((Number(match.subtotal) || 0) + addedSubtotal).toFixed(2));
            const newTax = Number(((Number(match.tax_amount) || 0) + addedTax).toFixed(2));
            const newCgst = Number(((Number(match.cgst_total) || 0) + headerCgst).toFixed(2));
            const newSgst = Number(((Number(match.sgst_total) || 0) + headerSgst).toFixed(2));
            const newTotal = Number((newSubtotal + newTax).toFixed(2));
            const addedDiscount = selectedTestItems.reduce((s: number, t: any) => {
              const base = t.price || 0;
              return s + (base - calcFinalPrice(t));
            }, 0);

            await supabase.from('invoices').update({
              subtotal: newSubtotal,
              tax_amount: newTax,
              cgst_total: newCgst,
              sgst_total: newSgst,
              discount_amount: Number(((Number(match.discount_amount) || 0) + addedDiscount).toFixed(2)),
              total_amount: newTotal,
            } as any).eq('id', match.id);

            invoice = { ...match, subtotal: newSubtotal, tax_amount: newTax, total_amount: newTotal };
          }
        }

        if (!invoice) {
        const { data: createdInv, error: invoiceError } = await supabase
          .from('invoices')
          .insert({
            clinic_id: clinicId,
            branch_id: branchId || null,
            patient_id: selectedPatient.id,
            doctor_id: doctorId || null,
            invoice_number: invNum,
            invoice_type: 'lab',
            token_id: appointmentId || null,
            subtotal: Number(headerTaxable.toFixed(2)),
            tax_amount: headerTax,
            cgst_total: headerCgst,
            sgst_total: headerSgst,
            discount_amount: selectedTestItems.reduce((s, t) => {
              const base = t.price || 0;
              return s + (base - calcFinalPrice(t));
            }, 0),
            total_amount: Number((headerTaxable + headerTax).toFixed(2)),
            payment_status: 'unpaid',
            status: 'unpaid',
          } as any)
          .select()
          .single();
        if (invoiceError) throw invoiceError;
        invoice = createdInv;
        }

        // 3. Create invoice_items with master-resolved tax.
        const invoiceItems = computed.map((c, idx) => ({
          invoice_id: invoice.id,
          item_type: 'lab_test' as const,
          item_name: c.test.test_name,
          quantity: 1,
          unit_price: c.unit,
          discount_amount: c.discount,
          tax_percent: c.masterPct,
          tax_amount: c.taxAmt,
          cgst_amount: c.cgst,
          sgst_amount: c.sgst,
          total_amount: c.lineTotal,
          hsn_code: c.hsn,
          ref_id: orderData?.[idx]?.id || null,
        }));

        const { error: itemsError } = await supabase
          .from('invoice_items')
          .insert(invoiceItems as any);
        if (itemsError) throw itemsError;
      }

      if (clinicId && collectPayment) {
        toast.success(`${orders.length} lab test(s) ordered. Invoice created.`);
        setCollectFor(selectedPatient.id);
      } else {
        toast.success(`${orders.length} lab test(s) ordered${clinicId ? '. Invoice created.' : '.'}`);
        onSuccess?.();
        onOpenChange(false);
      }
    } catch (err: any) {
      console.error('Lab booking error:', err);
      toast.error(err.message || 'Failed to create lab order');
    } finally {
      setSubmitting(false);
    }
  };

  const canProceedToTests = !!selectedPatient;
  const canProceedToReview = selectedTests.size > 0;

  return (
    <>
    <Dialog open={open && !collectFor} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-primary" />
            Book Lab Tests
          </DialogTitle>
        </DialogHeader>

        {/* Step indicator */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {!skipPatientStep && (
            <>
              <span className={step === 'patient' ? 'text-primary font-semibold' : selectedPatient ? 'text-scoring-excellent' : ''}>
                <User className="inline h-3 w-3 mr-1" />Patient
              </span>
              <span>→</span>
            </>
          )}
          <span className={step === 'tests' ? 'text-primary font-semibold' : selectedTests.size > 0 ? 'text-scoring-excellent' : ''}>
            <FlaskConical className="inline h-3 w-3 mr-1" />Tests
          </span>
          <span>→</span>
          <span className={step === 'review' ? 'text-primary font-semibold' : ''}>
            <ShoppingCart className="inline h-3 w-3 mr-1" />Review & Order
          </span>
        </div>

        <Separator />

        <div className="flex-1 min-h-0 overflow-y-auto">
          {/* Step 1: Patient */}
          {step === 'patient' && (
            <div className="space-y-3">
              <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => setShowAddPatient(true)}>
                <UserPlus className="h-4 w-4 mr-2" />Add new patient
              </Button>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search patient by name or phone..."
                  value={patientSearch}
                  onChange={e => setPatientSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              {searchingPatients && <div className="flex items-center justify-center py-4"><Loader2 className="h-5 w-5 animate-spin" /></div>}
              <ScrollArea className="h-[300px]">
                <div className="space-y-1">
                  {patientResults.map(p => (
                    <button
                      key={p.id}
                      onClick={() => setSelectedPatient(p)}
                      className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                        selectedPatient?.id === p.id ? 'bg-primary/10 border border-primary' : 'hover:bg-muted'
                      }`}
                    >
                      <div className="font-medium text-sm">{p.full_name}</div>
                      <div className="text-xs text-muted-foreground">{p.phone || patientContactEmail(p.email) || 'No contact'}</div>
                    </button>
                  ))}
                  {patientSearch.length >= 2 && patientResults.length === 0 && !searchingPatients && (
                    <p className="text-sm text-muted-foreground text-center py-4">No patients found</p>
                  )}
                </div>
              </ScrollArea>
            </div>
          )}

          {/* Step 2: Test Selection */}
          {step === 'tests' && (
            <div className="flex flex-col gap-3 h-full">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search tests..."
                    value={testSearch}
                    onChange={e => setTestSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              {/* Category pills */}
              <div className="flex flex-wrap gap-1">
                {categories.map(cat => (
                  <Badge
                    key={cat}
                    variant={selectedCategory === cat ? 'default' : 'outline'}
                    className="cursor-pointer text-xs"
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat === 'all' ? 'All' : cat}
                  </Badge>
                ))}
              </div>

              {loadingTests ? (
                <div className="flex items-center justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
              ) : (
                <ScrollArea className="h-[280px]">
                  <div className="space-y-1">
                    {filteredTests.map(test => {
                      const isSelected = selectedTests.has(test.id);
                      const finalPrice = calcFinalPrice(test);
                      const hasDiscount = test.discount_value && test.discount_value > 0;
                      return (
                        <button
                          key={test.id}
                          onClick={() => toggleTest(test.id)}
                          className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-3 transition-colors ${
                            isSelected ? 'bg-primary/10 border border-primary' : 'hover:bg-muted border border-transparent'
                          }`}
                        >
                          <Checkbox checked={isSelected} className="pointer-events-none" />
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm truncate">{test.test_name}</div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Badge variant="outline" className="text-[10px] px-1">{test.category}</Badge>
                              {test.sample_type && <span>{test.sample_type}</span>}
                              {test.turnaround_hours && (
                                <span className="flex items-center gap-0.5"><Clock className="h-3 w-3" />{test.turnaround_hours}h</span>
                              )}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            {hasDiscount ? (
                              <>
                                <div className="text-xs line-through text-muted-foreground">₹{test.price}</div>
                                <div className="text-sm font-semibold text-primary">₹{finalPrice.toFixed(0)}</div>
                              </>
                            ) : (
                              <div className="text-sm font-semibold">₹{test.price || 0}</div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}

              {selectedTests.size > 0 && (
                <div className="bg-muted/50 rounded-lg px-3 py-2 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{selectedTests.size} test(s) selected</span>
                  <span className="font-semibold">₹{totalAmount.toFixed(0)}</span>
                </div>
              )}
            </div>
          )}

          {/* Step 3: Review */}
          {step === 'review' && (
            <div className="space-y-4">
              <div className="bg-muted/30 rounded-lg p-3 space-y-1">
                <div className="text-xs text-muted-foreground uppercase">Patient</div>
                <div className="font-medium">{selectedPatient?.full_name}</div>
              </div>

              <div>
                <div className="text-xs text-muted-foreground uppercase mb-2">Selected Tests</div>
                <div className="space-y-2">
                  {selectedTestItems.map(test => {
                    const final = calcFinalPrice(test);
                    return (
                      <div key={test.id} className="flex items-center justify-between px-3 py-2 bg-background border rounded-lg">
                        <div>
                          <div className="text-sm font-medium">{test.test_name}</div>
                          <div className="text-xs text-muted-foreground">{test.category} • {test.sample_type || 'N/A'}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">₹{final.toFixed(0)}</span>
                          <button onClick={() => toggleTest(test.id)} className="text-muted-foreground hover:text-destructive">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <Separator />

              <div className="flex items-center justify-between text-lg font-bold">
                <span>Total</span>
                <span className="text-primary">₹{totalAmount.toFixed(0)}</span>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex justify-between sm:justify-between">
          <div>
            {step !== (skipPatientStep ? 'tests' : 'patient') && (
              <Button
                variant="outline"
                onClick={() => {
                  if (step === 'tests' && !skipPatientStep) setStep('patient');
                  else if (step === 'review') setStep('tests');
                }}
              >
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            {step === 'patient' && (
              <Button onClick={() => setStep('tests')} disabled={!canProceedToTests}>
                Next <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            )}
            {step === 'tests' && (
              <Button onClick={() => setStep('review')} disabled={!canProceedToReview}>
                Review <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            )}
            {step === 'review' && (
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CreditCard className="h-4 w-4 mr-1" />}
                Create Order & Invoice
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    {showAddPatient && (
      <AddPatientDialog
        doctorId={doctorId || userId || ''}
        clinicId={clinicId}
        open={showAddPatient}
        onOpenChange={setShowAddPatient}
        onPatientAdded={async (pid) => {
          const { data: p } = await supabase.from('profiles').select('id, full_name, phone, email').eq('id', pid).maybeSingle();
          setSelectedPatient((p as any) || { id: pid, full_name: 'New patient', phone: null, email: null });
          setShowAddPatient(false);
          setStep('tests');
        }}
      />
    )}
    <QuickCollectSheet
      open={!!collectFor}
      onOpenChange={(o) => { if (!o) { setCollectFor(null); onSuccess?.(); onOpenChange(false); } }}
      patientId={collectFor || undefined}
      onCollected={() => { setCollectFor(null); onSuccess?.(); onOpenChange(false); }}
    />
    </>
  );
};
