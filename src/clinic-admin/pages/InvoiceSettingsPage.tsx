import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Loader2, Save, Receipt, Printer, Settings as SettingsIcon, CreditCard } from 'lucide-react';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useInvoiceSettings, type InvoiceSettings, type PrintFormat, DEFAULT_INVOICE_SETTINGS } from '@/hooks/useInvoiceSettings';
import { InvoiceLayoutPreview } from '../components/settings/InvoiceLayoutPreview';

const PRINT_FORMATS: { value: PrintFormat; label: string; desc: string }[] = [
  { value: 'thermal_80mm', label: 'Thermal (80mm)', desc: 'Receipt printer roll' },
  { value: 'a4', label: 'A4', desc: 'Standard invoice (210×297mm)' },
  { value: 'a5', label: 'A5', desc: 'Compact (148×210mm)' },
  { value: 'a6', label: 'A6', desc: 'Handheld (105×148mm)' },
  { value: 'a7', label: 'A7', desc: 'Mini (74×105mm)' },
];

const PAYMENT_METHODS = [
  { id: 'cash', label: 'Cash' },
  { id: 'card', label: 'Card' },
  { id: 'upi', label: 'UPI' },
  { id: 'online', label: 'Online' },
  { id: 'wallet', label: 'Wallet' },
  { id: 'bank_transfer', label: 'Bank Transfer' },
  { id: 'cheque', label: 'Cheque' },
  { id: 'petty_cash', label: 'Petty Cash' },
  { id: 'custom', label: 'Custom' },
  { id: 'due', label: 'Due (Balance)' },
  { id: 'points', label: 'Loyalty Points' },
  { id: 'voucher', label: 'Voucher' },
  { id: 'gift_card', label: 'Gift Card' },
];

const InvoiceSettingsPage: React.FC = () => {
  const { clinicId } = useClinicAdminAuth();
  const { data, isLoading, save } = useInvoiceSettings(clinicId);
  const [draft, setDraft] = useState<InvoiceSettings | null>(null);
  const [tipInput, setTipInput] = useState('');

  useEffect(() => {
    if (data) {
      setDraft(data);
      setTipInput((data.default_tip_suggestions || []).join(', '));
    }
  }, [data]);

  if (isLoading || !draft) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const update = <K extends keyof InvoiceSettings>(key: K, value: InvoiceSettings[K]) => {
    setDraft(prev => (prev ? { ...prev, [key]: value } : prev));
  };

  const togglePaymentMethod = (id: string) => {
    const set = new Set(draft.enabled_payment_methods);
    if (set.has(id)) {
      set.delete(id);
    } else {
      set.add(id);
    }
    update('enabled_payment_methods', Array.from(set));
  };

  const handleSave = () => {
    const tips = tipInput
      .split(',')
      .map(s => parseFloat(s.trim()))
      .filter(n => !isNaN(n) && n > 0);
    save.mutate({ ...draft, default_tip_suggestions: tips });
  };

  const handleReset = () => {
    setDraft({ ...draft, ...DEFAULT_INVOICE_SETTINGS });
    setTipInput(DEFAULT_INVOICE_SETTINGS.default_tip_suggestions.join(', '));
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="sr-only">
          <Receipt className="h-6 w-6 text-primary" />
          Invoice Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure default behavior, print formats, and payment options for invoices across this clinic.
        </p>
      </div>

      {clinicId && <InvoiceLayoutPreview clinicId={clinicId} terms={draft.invoice_terms} />}
      {/* Print Format */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Printer className="h-4 w-4" /> Default Print Format
          </CardTitle>
          <CardDescription>The format used when printing invoices by default.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            {PRINT_FORMATS.map(f => (
              <button
                key={f.value}
                type="button"
                onClick={() => update('default_print_format', f.value)}
                className={`p-3 rounded-lg border text-left transition-all ${
                  draft.default_print_format === f.value
                    ? 'border-primary bg-primary/10 ring-1 ring-primary'
                    : 'border-border hover:border-muted-foreground'
                }`}
              >
                <div className="font-medium text-sm">{f.label}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{f.desc}</div>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Invoice notes / refund terms — printed on every invoice copy */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Receipt className="h-4 w-4" /> Invoice Notes & Refund Terms
          </CardTitle>
          <CardDescription>
            Shown at the bottom of the invoice preview, PDF, print copy, email and WhatsApp message.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Label htmlFor="invoice-terms" className="text-sm">Terms text</Label>
          <Textarea
            id="invoice-terms"
            rows={4}
            className="mt-1.5"
            placeholder="e.g. Refunds and cancellations are handled at the clinic's discretion. Packages once availed are non-refundable."
            value={(draft as any).invoice_terms || ''}
            onChange={(e) => update('invoice_terms' as any, e.target.value)}
          />
        </CardContent>
      </Card>



      {/* Display & Tax */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <SettingsIcon className="h-4 w-4" /> Display & Tax
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ToggleRow
            label="Apply tax by default"
            desc="Newly created invoices will calculate GST automatically."
            checked={draft.apply_tax_default}
            onCheckedChange={v => update('apply_tax_default', v)}
          />
          <ToggleRow
            label="Show price next to item names"
            desc="Display the unit price inline with the service/product name on the invoice."
            checked={draft.show_price_with_names}
            onCheckedChange={v => update('show_price_with_names', v)}
          />
          <ToggleRow
            label="Apply flat discount on subtotal"
            desc="Discounts apply to the order subtotal rather than per-line."
            checked={draft.flat_discount_on_subtotal}
            onCheckedChange={v => update('flat_discount_on_subtotal', v)}
          />
          <ToggleRow
            label="Show customer state on invoice"
            desc="Useful for inter-state GST (IGST vs CGST/SGST) determination."
            checked={draft.show_customer_state}
            onCheckedChange={v => update('show_customer_state', v)}
          />
          <ToggleRow
            label="Enable barcode scan to add items"
            desc="Show a scan button in the billing screen to add items by barcode."
            checked={draft.scan_items_enabled}
            onCheckedChange={v => update('scan_items_enabled', v)}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Send invoice */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Send Invoice on Checkout</CardTitle>
            <CardDescription>Default state of the email/SMS checkbox at checkout. Staff can override per invoice.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <ToggleRow
              label="Send via Email by default"
              checked={draft.send_invoice_email_default}
              onCheckedChange={v => update('send_invoice_email_default', v)}
            />
            <ToggleRow
              label="Send via SMS by default"
              checked={draft.send_invoice_sms_default}
              onCheckedChange={v => update('send_invoice_sms_default', v)}
            />
          </CardContent>
        </Card>

        {/* Security */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Security</CardTitle>
            <CardDescription>Extra verification for sensitive checkout actions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <ToggleRow
              label="Redeem OTP"
              desc="Require an OTP from the customer when redeeming prepaid balance, vouchers, or packages."
              checked={draft.require_redeem_otp}
              onCheckedChange={v => update('require_redeem_otp', v)}
            />
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="h-4 w-4" /> Enabled Payment Methods
          </CardTitle>
          <CardDescription>Choose which payment methods are visible at checkout.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {PAYMENT_METHODS.map(pm => (
              <label
                key={pm.id}
                className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-muted/40"
              >
                <Checkbox
                  checked={draft.enabled_payment_methods.includes(pm.id)}
                  onCheckedChange={() => togglePaymentMethod(pm.id)}
                />
                <span className="text-sm">{pm.label}</span>
              </label>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-1">
            {draft.enabled_payment_methods.map(m => (
              <Badge key={m} variant="secondary" className="text-xs">{m}</Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Custom Payment Labels */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Custom Payment Methods</CardTitle>
          <CardDescription>
            Labels shown when staff picks "Custom" at checkout (e.g. Razorpay, PayPal, Cheque #).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {(draft.custom_payment_labels || []).map((row, idx) => (
            <div key={idx} className="flex gap-2 items-center">
              <Input
                placeholder="Key (e.g. razorpay)"
                value={row.key}
                onChange={e => {
                  const next = [...(draft.custom_payment_labels || [])];
                  next[idx] = { ...next[idx], key: e.target.value };
                  update('custom_payment_labels', next);
                }}
                className="max-w-[180px]"
              />
              <Input
                placeholder="Display label"
                value={row.label}
                onChange={e => {
                  const next = [...(draft.custom_payment_labels || [])];
                  next[idx] = { ...next[idx], label: e.target.value };
                  update('custom_payment_labels', next);
                }}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  const next = (draft.custom_payment_labels || []).filter((_, i) => i !== idx);
                  update('custom_payment_labels', next);
                }}
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              update('custom_payment_labels', [...(draft.custom_payment_labels || []), { key: '', label: '' }])
            }
          >
            + Add custom label
          </Button>
        </CardContent>
      </Card>

      {/* Tip suggestions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Default Tip Suggestions</CardTitle>
          <CardDescription>Comma-separated percentages shown as quick-pick chips at checkout.</CardDescription>
        </CardHeader>
        <CardContent>
          <Input
            value={tipInput}
            onChange={e => setTipInput(e.target.value)}
            placeholder="5, 10, 15"
            className="max-w-xs"
          />
          <div className="mt-2 flex gap-2">
            {tipInput
              .split(',')
              .map(s => parseFloat(s.trim()))
              .filter(n => !isNaN(n) && n > 0)
              .map((n, i) => (
                <Badge key={i} variant="outline">{n}%</Badge>
              ))}
          </div>
        </CardContent>
      </Card>

      {/* Auto-consume trigger */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Inventory Auto-Consumption</CardTitle>
          <CardDescription>When should service-mapped products be deducted from stock?</CardDescription>
        </CardHeader>
        <CardContent>
          <Select
            value={draft?.auto_consume_trigger ?? 'mark_done'}
            onValueChange={(v) => draft && setDraft({ ...draft, auto_consume_trigger: v as any })}
          >
            <SelectTrigger className="max-w-md">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mark_done">On Mark Done (appointment completed)</SelectItem>
              <SelectItem value="invoice_finalize">On Invoice Finalize</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FEFEFD] px-5 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <p className="text-xs text-stone-600">
          Review invoice numbering, tax display, and checkout delivery defaults.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleReset} className="border-stone-200 bg-white">Reset</Button>
          <Button onClick={handleSave} disabled={save.isPending} className="bg-slate-900 hover:bg-slate-800 text-white">
            {save.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            {save.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>
    </div>
  );
};

const ToggleRow: React.FC<{
  label: string;
  desc?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}> = ({ label, desc, checked, onCheckedChange }) => (
  <div className="flex items-center justify-between gap-3 rounded-md border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5">
    <div className="min-w-0 flex-1">
      <Label className="text-sm font-medium text-slate-800">{label}</Label>
      {desc && <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>}
    </div>
    <Switch checked={checked} onCheckedChange={onCheckedChange} className="shrink-0" />
  </div>
);

export default InvoiceSettingsPage;
