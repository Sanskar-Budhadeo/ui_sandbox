/**
 * CommercialInvoicePreview — thin shell around the shared
 * `StandardInvoiceDocument`. Preview, print, PDF, email and WhatsApp all come
 * from the same model + markup, so nothing can drift between formats.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Printer, Download, MessageCircle, Mail, Loader2, FileText } from 'lucide-react';
import { sendInvoice } from './invoice/sendInvoice';
import { getDocLanguage, translateElement } from '@/lib/translation/documentTranslate';
import { DocLanguageSelect } from '@/components/shared/DocLanguageSelect';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { BillingInvoice } from './PatientBillingSheet';
import type { PrintFormat } from '@/hooks/useInvoiceSettings';
import { StandardInvoiceDocument } from './invoice/StandardInvoiceDocument';
import { useInvoiceDocument } from './invoice/useInvoiceDocument';
import { printInvoice, downloadInvoicePdf, type InvoicePageSize, type InvoiceOutputOptions } from './invoice/invoiceOutput';
import { printBill, downloadBillPdf } from '@/components/billing/nonGst/billOutput';
import { useClinicTaxMode } from '@/hooks/useClinicTaxMode';
import { useClinicWatermarkSettings } from '@/hooks/useClinicWatermarkSettings';
import {
  fetchClinicInvoicePrintSettings,
  saveClinicInvoicePrintSettings,
  getCachedInvoicePrintSettings,
  type InvoicePrintMode,
  type InvoicePrintSettings,
} from '@/lib/print/invoicePrintSettings';

interface CommercialInvoicePreviewProps {
  invoice: BillingInvoice;
  clinicName: string;
  clinicGstin?: string;
  clinicAddress?: string;
  clinicState?: string;
  clinicLogoUrl?: string;
  /** Default print format from clinic invoice settings */
  defaultPrintFormat?: PrintFormat;
}

const toPageSize = (fmt: PrintFormat): InvoicePageSize => {
  if (fmt === 'thermal_80mm') return 'thermal_80mm';
  if (fmt === 'a4') return 'a4';
  return 'a5';
};

export const CommercialInvoicePreview: React.FC<CommercialInvoicePreviewProps> = ({
  invoice,
  clinicName,
  clinicGstin,
  clinicAddress,
  clinicState,
  clinicLogoUrl,
  defaultPrintFormat = 'a4',
}) => {
  const [printFormat, setPrintFormat] = useState<PrintFormat>(defaultPrintFormat);
  const { model, reconcileNow } = useInvoiceDocument({
    invoice,
    clinic: {
      name: clinicName,
      gstin: clinicGstin,
      address: clinicAddress,
      state: clinicState,
      logoUrl: clinicLogoUrl,
    },
  });

  const clinicId = invoice?.clinic_id;
  const { data: watermarkSettings } = useClinicWatermarkSettings(clinicId);

  const [printSettings, setPrintSettings] = useState<InvoicePrintSettings>(() =>
    getCachedInvoicePrintSettings(clinicId)
  );

  useEffect(() => {
    if (!clinicId) return;
    let active = true;
    fetchClinicInvoicePrintSettings(clinicId).then((s) => {
      if (active) setPrintSettings(s);
    });
    return () => {
      active = false;
    };
  }, [clinicId]);

  const handlePrintModeChange = async (mode: InvoicePrintMode) => {
    const updated = { ...printSettings, invoice_print_mode: mode };
    setPrintSettings(updated);
    if (clinicId) {
      try {
        await saveClinicInvoicePrintSettings(clinicId, updated);
        toast.success(mode === 'letterhead' ? 'Pre-printed letterhead mode enabled' : 'Standard paper mode enabled');
      } catch {
        setPrintSettings(printSettings);
        toast.error('Could not save invoice paper mode');
      }
    }
  };

  const isLetterhead = printSettings.invoice_print_mode === 'letterhead';
  const letterheadTopMm = printSettings.letterhead_top_margin_mm;

  const pageSize = toPageSize(printFormat);

  const { isNoGst } = useClinicTaxMode();
  const [exporting, setExporting] = useState<'print' | 'pdf' | null>(null);

  /** Reconcile first so the printed/exported copy matches the settled totals. */
  const handleExport = async (kind: 'print' | 'pdf') => {
    setExporting(kind);
    try {
      await reconcileNow();
      const exportOptions: InvoiceOutputOptions = {
        isLetterhead,
        letterheadTopMm,
        watermarkSettings,
      };
      if (kind === 'print') printBill(model, isNoGst, pageSize, lang, exportOptions);
      else await downloadBillPdf(model, isNoGst, pageSize, lang, exportOptions);
    } catch {
      toast.error(`Failed to ${kind === 'pdf' ? 'download PDF' : 'print'}`);
    } finally {
      setExporting(null);
    }
  };

  const [sending, setSending] = useState<'email' | 'whatsapp' | null>(null);
  const handleSend = async (channel: 'email' | 'whatsapp') => {
    setSending(channel);
    try { await sendInvoice(channel, invoice, clinicName); } finally { setSending(null); }
  };

  // Language picker translates the on-screen preview (KAN-114).
  const [lang, setLang] = useState(getDocLanguage());
  const [translating, setTranslating] = useState(false);
  const docRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let undo: () => void = () => {};
    let cancelled = false;
    if (docRef.current && lang !== 'en') {
      setTranslating(true);
      translateElement(docRef.current, lang)
        .then((u) => { if (cancelled) u(); else undo = u; })
        .catch(() => toast.error('Translation failed, showing English'))
        .finally(() => !cancelled && setTranslating(false));
    }
    return () => { cancelled = true; undo(); };
  }, [lang, invoice.id, printFormat]);

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold">Commercial Invoice</CardTitle>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <Select value={printFormat} onValueChange={(v) => setPrintFormat(v as PrintFormat)}>
            <SelectTrigger className="h-7 w-[130px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="thermal_80mm">Thermal 80mm</SelectItem>
              <SelectItem value="a4">A4</SelectItem>
              <SelectItem value="a5">A5</SelectItem>
            </SelectContent>
          </Select>
          <Select value={printSettings.invoice_print_mode} onValueChange={(v) => handlePrintModeChange(v as InvoicePrintMode)}>
            <SelectTrigger className="h-7 w-[155px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="standard">Standard Paper</SelectItem>
              <SelectItem value="letterhead">Pre-printed Letterhead</SelectItem>
            </SelectContent>
          </Select>
          <DocLanguageSelect value={lang} onChange={setLang} />
          {translating && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleExport('print')} disabled={!!exporting}>
            <Printer className="h-3 w-3 mr-1" /> Print
          </Button>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleExport('pdf')} disabled={!!exporting}>
            <Download className="h-3 w-3 mr-1" /> PDF
          </Button>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleSend('email')} disabled={!!sending}>
            {sending === 'email' ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Mail className="h-3 w-3 mr-1" />} Email
          </Button>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleSend('whatsapp')} disabled={!!sending}>
            {sending === 'whatsapp' ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <MessageCircle className="h-3 w-3 mr-1" />} WhatsApp
          </Button>
        </div>
      </CardHeader>

      <ScrollArea className="h-[520px]">
        <CardContent>
          {/* KAN-15: vertical scroll only — the document shrinks to fit the width. */}
          <div ref={docRef} key={`${invoice.id}-${lang}-${printFormat}`} className="overflow-x-hidden max-w-full">
            <StandardInvoiceDocument
              model={model}
              variant={printFormat === 'thermal_80mm' ? 'compact' : 'a4'}
              isLetterhead={isLetterhead}
              letterheadTopMm={letterheadTopMm}
              watermarkSettings={watermarkSettings}
              className="max-w-full [&_*]:max-w-full [&_table]:w-full [&_table]:table-fixed [&_td]:break-words [&_th]:break-words"
            />
          </div>
        </CardContent>
      </ScrollArea>
    </Card>
  );
};

export default CommercialInvoicePreview;
