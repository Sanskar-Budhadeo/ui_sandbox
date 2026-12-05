import { useEffect, useState, useRef } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { StandardInvoiceDocument } from '@/components/billing/invoice/StandardInvoiceDocument';
import type { InvoiceDocumentModel } from '@/components/billing/invoice/invoiceDocument';
import { DEFAULT_INVOICE_PRINT_SETTINGS, saveClinicInvoicePrintSettings, type InvoicePrintSettings } from '@/lib/print/invoicePrintSettings';

export function InvoiceLayoutPreview({ clinicId, terms }: { clinicId: string; terms?: string | null }) {
  const { clinic, refetch } = useClinic();
  const [layout, setLayout] = useState<InvoicePrintSettings>(DEFAULT_INVOICE_PRINT_SETTINGS);
  const [showLogo, setShowLogo] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewWidth, setPreviewWidth] = useState(794);
  useEffect(() => {
    const element = previewRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setPreviewWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [loading, error]);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    supabase.rpc('get_clinic_invoice_print_settings', { p_clinic_id: clinicId }).then(({ data, error }) => {
      if (!active) return;
      if (error) setError('Unable to load invoice layout');
      else {
        const record = data as Record<string, unknown> | null;
        setLayout({ invoice_print_mode: record?.invoice_print_mode === 'letterhead' ? 'letterhead' : 'standard',
          letterhead_top_margin_mm: Number(record?.letterhead_top_margin_mm ?? 45) });
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [clinicId, retry]);
  const savedLogo = (clinic?.settings as Record<string, unknown> | null)?.invoice_show_logo !== false;
  useEffect(() => { setShowLogo(savedLogo); }, [clinic?.id, savedLogo]);
  const save = async () => {
    if (!clinic || clinic.id !== clinicId) return;
    setSaving(true);
    try {
      await saveClinicInvoicePrintSettings(clinicId, layout);
      // Read again after the layout write so unrelated settings are never replaced by a stale copy.
      const { data: latest, error: readError } = await supabase.from('clinics').select('settings').eq('id', clinicId).single();
      if (readError) throw readError;
      const { error: writeError } = await supabase.from('clinics').update({
        settings: { ...(latest.settings as Record<string, any> || {}), invoice_show_logo: showLogo },
      }).eq('id', clinicId);
      if (writeError) throw writeError;
      await refetch();
      toast.success('Invoice layout saved');
    } catch { toast.error('Unable to save all invoice layout settings; please retry'); }
    finally { setSaving(false); }
  };
  const model: InvoiceDocumentModel = {
    clinic: { id: clinicId, name: clinic?.clinic_name || '', address: clinic?.address, phone: clinic?.phone,
      gstin: clinic?.gstin, logoUrl: showLogo ? clinic?.clinic_logo_url : null },
    invoice: { number: 'PREVIEW-001', date: '23 Nov 2026', status: 'draft', terms },
    patient: { name: 'Sample Patient', patientId: 'SAMPLE-001' },
    items: [{ name: 'Consultation', quantity: 1, unitPrice: 1000, discountAmount: 0, taxPercent: 0, taxAmount: 0, totalAmount: 1000 }],
    totals: { subtotal: 1000, discount: 0, taxableValue: 1000, isInterstate: false, gstPercent: 0,
      cgst: 0, sgst: 0, igst: 0, total: 1000, paid: 0, balance: 1000 }, payments: [],
  };
  return <section className="space-y-4 border-b border-border pb-6" aria-label="Invoice A4 layout">
    <h2 className="text-base font-semibold">Invoice Layout · A4</h2>
    {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : error ?
      <div className="flex items-center gap-3 text-destructive">{error}<Button variant="outline" onClick={() => setRetry(v => v + 1)}>Retry</Button></div> :
      <div className="grid gap-5 xl:grid-cols-[220px_minmax(0,1fr)]">
        <div className="space-y-5">
          <div className="space-y-2"><Label>Paper</Label>
            <Select value={layout.invoice_print_mode} onValueChange={v => setLayout({ ...layout, invoice_print_mode: v === 'letterhead' ? 'letterhead' : 'standard' })}>
              <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
                <SelectItem value="standard">Plain paper</SelectItem><SelectItem value="letterhead">Pre-printed letterhead</SelectItem>
              </SelectContent></Select></div>
          <div className="flex items-center justify-between gap-3"><Label htmlFor="invoice-logo">Clinic logo</Label>
            <Switch id="invoice-logo" checked={showLogo} onCheckedChange={setShowLogo} /></div>
          <div className="space-y-3"><Label>Letterhead clearance · {layout.letterhead_top_margin_mm} mm</Label>
            <Slider aria-label="Letterhead top margin" min={0} max={120} step={1} value={[layout.letterhead_top_margin_mm]}
              disabled={layout.invoice_print_mode !== 'letterhead'} onValueChange={([mm]) => setLayout({ ...layout, letterhead_top_margin_mm: mm })} /></div>
          <Button onClick={save} disabled={saving} className="w-full">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} Save layout
          </Button>
        </div>
        <div className="min-w-0"><p className="mb-2 text-xs text-muted-foreground">A4 · Sample invoice</p>
          <div ref={previewRef} className="aspect-[210/297] overflow-hidden border border-border bg-background">
            <div style={{ width: 794, minHeight: 1123, transform: `scale(${previewWidth / 794})`, transformOrigin: 'top left' }}>
              <StandardInvoiceDocument model={model} isLetterhead={layout.invoice_print_mode === 'letterhead'} letterheadTopMm={layout.letterhead_top_margin_mm} />
            </div>
          </div>
        </div>
      </div>}
  </section>;
}