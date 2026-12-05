import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Lock,
  AlertCircle,
  CreditCard,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Printer,
  Calculator,
  Building2,
  Calendar,
  User,
  ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';

interface DenominationCounts {
  [key: string]: number;
}

const DENOMINATIONS = [
  { value: 500, label: '₹500 Note' },
  { value: 200, label: '₹200 Note' },
  { value: 100, label: '₹100 Note' },
  { value: 50, label: '₹50 Note' },
  { value: 20, label: '₹20 Note' },
  { value: 10, label: '₹10 Note' },
  { value: 5, label: '₹5 Coin / Note' },
  { value: 2, label: '₹2 Coin' },
  { value: 1, label: '₹1 Coin' },
];

export const CashRegisterClose: React.FC = () => {
  const { staffProfile } = useStaffAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [register, setRegister] = useState<any>(null);
  const [branchInfo, setBranchInfo] = useState<{ branch_name: string; clinic_name?: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Closeout Phase
  const [isReconciled, setIsReconciled] = useState(false);
  const [reconciliationResult, setReconciliationResult] = useState<{
    expected_closing_balance: number;
    counted_cash: number;
    cash_variance: number;
    total_counted: number;
    has_variance: boolean;
    closed_at: string;
  } | null>(null);

  // Denominations & Physical Counts
  const [denominations, setDenominations] = useState<DenominationCounts>({
    '500': 0,
    '200': 0,
    '100': 0,
    '50': 0,
    '20': 0,
    '10': 0,
    '5': 0,
    '2': 0,
    '1': 0,
  });
  const [manualCashOverride, setManualCashOverride] = useState<string>('');
  const [useDenominationCalculator, setUseDenominationCalculator] = useState<boolean>(true);

  const [countedCard, setCountedCard] = useState<string>('');
  const [countedUpi, setCountedUpi] = useState<string>('');
  const [countedOther, setCountedOther] = useState<string>('');
  const [closingNotes, setClosingNotes] = useState<string>('');
  const [discrepancyReason, setDiscrepancyReason] = useState<string>('');

  useEffect(() => {
    if (staffProfile) {
      fetchTodayRegister();
    }
  }, [staffProfile]);

  const fetchTodayRegister = async () => {
    if (!staffProfile) {
      setLoading(false);
      return;
    }
    setLoading(true);

    try {
      let branchId = staffProfile.branch_id || null;
      let clinicId = staffProfile.clinic_id || null;

      if (!branchId && clinicId) {
        const { data: b } = await supabase
          .from('clinic_branches')
          .select('id, branch_name, clinic_id, clinics(clinic_name)')
          .eq('clinic_id', clinicId)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();
        if (b?.id) {
          branchId = b.id;
          setBranchInfo({
            branch_name: b.branch_name,
            clinic_name: (b as any).clinics?.clinic_name || 'Clinic',
          });
        }
      } else if (branchId) {
        const { data: branch } = await supabase
          .from('clinic_branches')
          .select('id, branch_name, clinic_id, clinics(clinic_name)')
          .eq('id', branchId)
          .maybeSingle();

        if (branch) {
          setBranchInfo({
            branch_name: branch.branch_name,
            clinic_name: (branch as any).clinics?.clinic_name || 'Clinic',
          });
          if (!clinicId && branch.clinic_id) clinicId = branch.clinic_id;
        }
      }

      const today = new Date().toISOString().split('T')[0];

      let query = supabase
        .from('cash_registers')
        .select('*')
        .eq('register_date', today);

      if (branchId) {
        query = query.eq('branch_id', branchId);
      } else if (clinicId) {
        query = query.eq('clinic_id', clinicId);
      }

      const { data: reg, error } = await query.maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching register:', error);
      }

      setRegister(reg);

      // If already closed, set reconciled state
      if (reg && reg.status === 'closed') {
        setIsReconciled(true);
        setReconciliationResult({
          expected_closing_balance: reg.expected_closing_balance || 0,
          counted_cash: reg.counted_cash || 0,
          cash_variance: reg.cash_variance || 0,
          total_counted: reg.total_counted || 0,
          has_variance: (reg.cash_variance || 0) !== 0,
          closed_at: reg.closed_at || new Date().toISOString(),
        });
      }
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to load register state');
    } finally {
      setLoading(false);
    }
  };

  // Calculate cash from denominations
  const denominationTotal = useMemo(() => {
    return Object.entries(denominations).reduce((sum, [denom, count]) => {
      return sum + Number(denom) * (Number(count) || 0);
    }, 0);
  }, [denominations]);

  const totalPhysicalCash = useMemo(() => {
    if (useDenominationCalculator) {
      return denominationTotal;
    }
    return parseFloat(manualCashOverride) || 0;
  }, [useDenominationCalculator, denominationTotal, manualCashOverride]);

  const totalAllCounted = useMemo(() => {
    return (
      totalPhysicalCash +
      (parseFloat(countedCard) || 0) +
      (parseFloat(countedUpi) || 0) +
      (parseFloat(countedOther) || 0)
    );
  }, [totalPhysicalCash, countedCard, countedUpi, countedOther]);

  const handleDenominationChange = (value: number, countStr: string) => {
    const count = parseInt(countStr, 10) || 0;
    setDenominations((prev) => ({
      ...prev,
      [String(value)]: Math.max(0, count),
    }));
  };

  const handleBlindSubmit = async () => {
    if (!register) return;

    if (totalPhysicalCash <= 0 && !confirm('Your counted cash is ₹0. Are you sure your cash drawer is completely empty?')) {
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc('submit_blind_closeout', {
        p_register_id: register.id,
        p_counted_cash: totalPhysicalCash,
        p_counted_card: parseFloat(countedCard) || 0,
        p_counted_upi: parseFloat(countedUpi) || 0,
        p_counted_other: parseFloat(countedOther) || 0,
        p_denominations: useDenominationCalculator ? denominations : { manual_total: totalPhysicalCash },
        p_notes: closingNotes.trim() || null,
        p_discrepancy_reason: discrepancyReason.trim() || null,
      });

      if (error) throw error;

      if (data && (data as any).success) {
        setReconciliationResult(data as any);
        setIsReconciled(true);
        toast.success('Cash register closed and blind count verified.');
      } else {
        throw new Error((data as any)?.message || 'Failed to close register');
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Failed to submit blind closeout');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateDiscrepancyReason = async () => {
    if (!register || !discrepancyReason.trim()) {
      toast.error('Please enter an explanation for the discrepancy.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('cash_registers')
        .update({ discrepancy_reason: discrepancyReason.trim() })
        .eq('id', register.id);

      if (error) throw error;
      toast.success('Discrepancy explanation recorded in audit trail.');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update reason');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintSlip = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!register || (register.status !== 'open' && !isReconciled)) {
    return (
      <div className="max-w-md mx-auto mt-12 p-4">
        <Card className="border-border shadow-sm">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center mb-3 text-amber-600">
              <AlertCircle className="h-6 w-6" />
            </div>
            <CardTitle>No Active Open Till</CardTitle>
            <CardDescription>
              {register?.status === 'closed'
                ? "Today's register has already been closed and sealed."
                : "No register is open for today. Please open the cash register first to record transactions."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {register?.status !== 'closed' && (
              <Button className="w-full" onClick={() => navigate('/staff/cash-register/open')}>
                Open Cash Register
              </Button>
            )}
            <Button variant="outline" className="w-full" onClick={() => navigate('/staff/calendar')}>
              Back to Calendar
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ==========================================
  // VIEW 2: RECONCILED RESULTS & DISCREPANCY REVEAL
  // ==========================================
  if (isReconciled && reconciliationResult) {
    const variance = reconciliationResult.cash_variance;
    const isExact = variance === 0;
    const isOverage = variance > 0;
    const isShortage = variance < 0;

    return (
      <div className="max-w-xl mx-auto my-8 p-4 print:p-0 print:my-0">
        <Card className="border shadow-md print:border-none print:shadow-none">
          <CardHeader className="text-center border-b pb-4 print:pb-2">
            <div
              className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center mb-3 ${
                isExact
                  ? 'bg-emerald-500/10 text-emerald-600'
                  : isOverage
                  ? 'bg-blue-500/10 text-blue-600'
                  : 'bg-rose-500/10 text-rose-600'
              }`}
            >
              {isExact ? <CheckCircle2 className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-center gap-2">
                <Badge variant="outline" className="text-xs uppercase tracking-wider">
                  Cryptographically Audited EOD
                </Badge>
              </div>
              <CardTitle className="text-xl font-bold">End of Day (EOD) Reconciliation</CardTitle>
              <CardDescription className="text-xs">
                {branchInfo?.clinic_name} · {branchInfo?.branch_name} · {format(new Date(), 'dd MMMM yyyy, hh:mm a')}
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-5 pt-5">
            {/* Variance Highlight Callout */}
            <div
              className={`p-4 rounded-lg border ${
                isExact
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-950 dark:text-emerald-200'
                  : isOverage
                  ? 'bg-blue-500/10 border-blue-500/30 text-blue-950 dark:text-blue-200'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-950 dark:text-rose-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider block opacity-80">
                    Cash Drawer Variance
                  </span>
                  <span className="text-2xl font-bold">
                    {variance > 0 ? `+₹${variance.toLocaleString('en-IN')}` : `₹${variance.toLocaleString('en-IN')}`}
                  </span>
                </div>
                <Badge
                  className={
                    isExact
                      ? 'bg-emerald-600'
                      : isOverage
                      ? 'bg-blue-600'
                      : 'bg-rose-600'
                  }
                >
                  {isExact ? 'Balanced (Exact Match)' : isOverage ? 'Cash Overage (+)' : 'Cash Shortage (-)'}
                </Badge>
              </div>
              <p className="text-xs mt-2 opacity-90">
                {isExact
                  ? 'Physical cash drawer matches software totals exactly. Shift sealed successfully.'
                  : isOverage
                  ? 'There is surplus physical cash in the drawer compared to software billed collections.'
                  : 'Physical cash counted is less than software recorded collections. Immediate explanation required.'}
              </p>
            </div>

            {/* Reconciliation Comparison Table */}
            <div className="rounded-lg border bg-card overflow-hidden">
              <div className="p-3 bg-muted/40 border-b font-medium text-xs text-muted-foreground uppercase tracking-wider">
                Reconciliation Comparison
              </div>
              <div className="divide-y text-sm">
                <div className="flex justify-between p-3">
                  <span className="text-muted-foreground">Software Expected Cash:</span>
                  <span className="font-semibold text-foreground">
                    ₹{reconciliationResult.expected_closing_balance?.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between p-3">
                  <span className="text-muted-foreground">Your Physical Cash Count:</span>
                  <span className="font-semibold text-foreground">
                    ₹{reconciliationResult.counted_cash?.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between p-3 bg-muted/20">
                  <span className="font-medium">Calculated Cash Discrepancy:</span>
                  <span
                    className={`font-bold ${
                      isExact ? 'text-emerald-600' : isOverage ? 'text-blue-600' : 'text-rose-600'
                    }`}
                  >
                    {variance >= 0 ? '+' : ''}₹{variance?.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            {/* Non-Cash Channels Summary */}
            <div className="rounded-lg border p-3.5 space-y-2 bg-muted/20">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Other Payment Channels Counted
              </span>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2 rounded bg-background border">
                  <span className="text-muted-foreground block">Card Slips</span>
                  <span className="font-bold">₹{register.counted_card?.toLocaleString('en-IN') || '0'}</span>
                </div>
                <div className="p-2 rounded bg-background border">
                  <span className="text-muted-foreground block">UPI / QR</span>
                  <span className="font-bold">₹{register.counted_upi?.toLocaleString('en-IN') || '0'}</span>
                </div>
                <div className="p-2 rounded bg-background border">
                  <span className="text-muted-foreground block">Other</span>
                  <span className="font-bold">₹{register.counted_other?.toLocaleString('en-IN') || '0'}</span>
                </div>
              </div>
              <div className="flex justify-between text-xs pt-1 border-t text-muted-foreground">
                <span>Total Combined Settlements Counted:</span>
                <span className="font-bold text-foreground">
                  ₹{reconciliationResult.total_counted?.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Mandatory Discrepancy Explanation Field if Variance exists */}
            {!isExact && (
              <div className="space-y-2 pt-2">
                <Label htmlFor="discrepancy" className="text-xs font-semibold text-rose-600 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Mandatory Discrepancy Explanation & Root Cause *
                </Label>
                <Textarea
                  id="discrepancy"
                  placeholder="Explain why this variance occurred (e.g. ₹50 change error with patient Sharma, pending voucher, unrecorded petty cash)..."
                  value={discrepancyReason}
                  onChange={(e) => setDiscrepancyReason(e.target.value)}
                  rows={2}
                  className="text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleUpdateDiscrepancyReason}
                  disabled={submitting || !discrepancyReason.trim()}
                  className="w-full text-xs"
                >
                  Save Explanation to Audit Trail
                </Button>
              </div>
            )}

            {/* Actions / Buttons */}
            <div className="flex gap-2 pt-3 print:hidden">
              <Button variant="outline" className="flex-1 flex items-center gap-2" onClick={handlePrintSlip}>
                <Printer className="h-4 w-4" />
                Print EOD Slip
              </Button>
              <Button className="flex-1" onClick={() => navigate('/staff/calendar')}>
                Return to Calendar
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ==========================================
  // VIEW 1: STRICT BLIND CASH DRAWER COUNT
  // ==========================================
  return (
    <div className="max-w-2xl mx-auto my-8 p-4">
      <Card className="border shadow-md">
        <CardHeader className="text-center border-b pb-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-3 text-primary">
            <Lock className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl font-bold">End of Day (EOD) Blind Closeout</CardTitle>
          <CardDescription className="text-xs">
            Shift reconciliation for {branchInfo?.branch_name || 'Clinic'} · {format(new Date(), 'dd MMMM yyyy')}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5 pt-5">
          {/* Strict Compliance Notice */}
          <Alert className="bg-primary/5 border-primary/20">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <AlertDescription className="text-xs leading-relaxed">
              <strong>Blind Closeout Protocol:</strong> To ensure compliance and prevent financial tampering, software
              expected totals are sealed and hidden. Count the physical cash, card slips, and UPI settlements present in your drawer.
              The system will reveal variances immediately upon submission.
            </AlertDescription>
          </Alert>

          {/* Denomination Counter Toggle */}
          <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/20">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Cash Denomination Breakdown</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setUseDenominationCalculator(!useDenominationCalculator)}
              className="text-xs h-7"
            >
              {useDenominationCalculator ? 'Switch to Single Total' : 'Use Currency Calculator'}
            </Button>
          </div>

          {/* Currency Denominations Grid */}
          {useDenominationCalculator ? (
            <div className="border rounded-lg p-3.5 space-y-3 bg-card">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Denomination
                </span>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Count × Multiplier
                </span>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Subtotal
                </span>
              </div>

              <div className="space-y-2">
                {DENOMINATIONS.map((d) => {
                  const count = denominations[String(d.value)] || 0;
                  const subtotal = d.value * count;

                  return (
                    <div key={d.value} className="flex items-center justify-between gap-3 text-sm">
                      <div className="w-28 font-medium">{d.label}</div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">×</span>
                        <Input
                          type="number"
                          min={0}
                          value={count || ''}
                          onChange={(e) => handleDenominationChange(d.value, e.target.value)}
                          placeholder="0"
                          className="h-8 w-20 text-center font-mono"
                        />
                      </div>
                      <div className="w-24 text-right font-mono font-medium">
                        ₹{subtotal.toLocaleString('en-IN')}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="border-t pt-2.5 flex justify-between items-center bg-muted/30 p-2.5 rounded">
                <span className="text-sm font-semibold text-foreground">Total Physical Cash in Drawer:</span>
                <span className="text-base font-bold font-mono text-primary">
                  ₹{denominationTotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-2 p-3.5 rounded-lg border bg-card">
              <Label htmlFor="manualCash" className="text-sm font-medium">
                Total Physical Cash Amount (₹) *
              </Label>
              <Input
                id="manualCash"
                type="number"
                min={0}
                step={0.01}
                placeholder="Enter physical cash count in drawer"
                value={manualCashOverride}
                onChange={(e) => setManualCashOverride(e.target.value)}
                className="text-lg font-mono"
              />
            </div>
          )}

          <Separator />

          {/* Non-Cash Channels */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Other Payment Methods Counted
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="card" className="text-xs flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5 text-muted-foreground" /> Card Slips (₹)
                </Label>
                <Input
                  id="card"
                  type="number"
                  min={0}
                  step={0.01}
                  placeholder="POS Batch Total"
                  value={countedCard}
                  onChange={(e) => setCountedCard(e.target.value)}
                  className="font-mono text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="upi" className="text-xs flex items-center gap-1.5">
                  <Smartphone className="h-3.5 w-3.5 text-muted-foreground" /> UPI Settlements (₹)
                </Label>
                <Input
                  id="upi"
                  type="number"
                  min={0}
                  step={0.01}
                  placeholder="UPI App / QR Total"
                  value={countedUpi}
                  onChange={(e) => setCountedUpi(e.target.value)}
                  className="font-mono text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="other" className="text-xs">
                  Other / Cheque (₹)
                </Label>
                <Input
                  id="other"
                  type="number"
                  min={0}
                  step={0.01}
                  placeholder="Cheque / Vouchers"
                  value={countedOther}
                  onChange={(e) => setCountedOther(e.target.value)}
                  className="font-mono text-sm"
                />
              </div>
            </div>
          </div>

          {/* Total Counted Summary */}
          <div className="p-3.5 rounded-lg border bg-muted/40 flex justify-between items-center">
            <div>
              <span className="text-xs text-muted-foreground block">Combined Physical Settlements</span>
              <span className="text-sm font-semibold">Total Handover Amount</span>
            </div>
            <span className="text-xl font-bold text-foreground font-mono">
              ₹{totalAllCounted.toLocaleString('en-IN')}
            </span>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="notes" className="text-xs">
              Closing Handover Notes (Optional)
            </Label>
            <Textarea
              id="notes"
              placeholder="Any shift remarks, handovers to manager, or comments..."
              value={closingNotes}
              onChange={(e) => setClosingNotes(e.target.value)}
              rows={2}
              className="text-xs"
            />
          </div>

          {/* Submit Button */}
          <Button
            className="w-full"
            size="lg"
            onClick={handleBlindSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
            ) : (
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4" />
                <span>Submit & Seal Blind Count</span>
                <ArrowRight className="h-4 w-4 ml-1" />
              </div>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default CashRegisterClose;
