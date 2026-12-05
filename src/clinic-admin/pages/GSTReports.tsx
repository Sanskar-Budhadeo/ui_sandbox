import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { Download, FileText, Loader2, RefreshCw, Calculator, FileJson } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { useDrillDown } from '../components/reports/DrillDownProvider';
import { useClinicTaxMode } from '@/hooks/useClinicTaxMode';

interface Invoice {
  id: string;
  invoice_number: string;
  invoice_date: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  patient_id: string;
  is_interstate?: boolean;
  cgst_total?: number;
  sgst_total?: number;
  igst_total?: number;
  profiles?: {
    full_name: string;
    phone?: string;
  };
  invoice_items?: InvoiceItem[];
}

interface InvoiceItem {
  id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  discount_amount?: number;
  tax_percent: number;
  tax_amount?: number;
  cgst_amount?: number;
  sgst_amount?: number;
  igst_amount?: number;
  total_amount: number;
  hsn_code?: string;
}

interface GSTR1Data {
  b2b: any[];
  b2cLarge: any[];
  b2cSmall: any[];
  hsnSummary: any[];
  totalTaxableValue: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalTax: number;
}

interface GSTR3BData {
  outwardTaxableSupplies: number;
  outwardZeroRated: number;
  outwardNilRated: number;
  outwardExempt: number;
  inwardReverseCharge: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalCess: number;
}

const getCurrentFinancialYear = () => {
  const now = new Date();
  const year = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${year}-${(year + 1).toString().slice(-2)}`;
};

const getFinancialYears = () => {
  const currentYear = new Date().getFullYear();
  const years: string[] = [];
  for (let i = 0; i < 5; i++) {
    const startYear = currentYear - i;
    years.push(`${startYear}-${(startYear + 1).toString().slice(-2)}`);
  }
  return years;
};

const getMonthsForYear = (fy: string) => {
  const [startYear] = fy.split('-').map(Number);
  const months: { value: string; label: string; start: Date; end: Date }[] = [];
  
  // April to March
  for (let i = 3; i < 15; i++) {
    const monthIndex = i % 12;
    const year = i < 12 ? startYear : startYear + 1;
    const date = new Date(year, monthIndex, 1);
    months.push({
      value: format(date, 'yyyy-MM'),
      label: format(date, 'MMMM yyyy'),
      start: startOfMonth(date),
      end: endOfMonth(date)
    });
  }
  
  return months;
};

function GSTReportsInner() {
  const { clinic } = useClinic();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [financialYear, setFinancialYear] = useState(getCurrentFinancialYear());
  const [selectedMonth, setSelectedMonth] = useState('');
  const [gstr1Data, setGstr1Data] = useState<GSTR1Data | null>(null);
  const [gstr3bData, setGstr3bData] = useState<GSTR3BData | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  const months = getMonthsForYear(financialYear);

  useEffect(() => {
    if (months.length > 0 && !selectedMonth) {
      // Default to current month; fall back to most recent month in FY if current isn't listed.
      const currentMonth = format(new Date(), 'yyyy-MM');
      const validMonth = months.find(m => m.value === currentMonth) || months[months.length - 1];
      setSelectedMonth(validMonth.value);
    }
  }, [financialYear, months]);

  const fetchInvoiceData = async () => {
    if (!clinic?.id || !selectedMonth) return;

    setLoading(true);
    try {
      const monthData = months.find(m => m.value === selectedMonth);
      if (!monthData) return;

      const { data, error } = await supabase
        .from('invoices')
        .select(`
          id,
          invoice_number,
          invoice_date,
          subtotal,
          tax_amount,
          total_amount,
          patient_id,
          is_interstate,
          cgst_total,
          sgst_total,
          igst_total,
          profiles:patient_id(full_name, phone),
          invoice_items(id, item_name, quantity, unit_price, discount_amount, tax_percent, tax_amount, cgst_amount, sgst_amount, igst_amount, total_amount, hsn_code)
        `)
        .eq('clinic_id', clinic.id)
        .in('status', ['paid', 'partially_paid'])
        .gte('invoice_date', monthData.start.toISOString())
        .lte('invoice_date', monthData.end.toISOString())
        .order('invoice_date', { ascending: true });

      if (error) throw error;

      setInvoices((data || []) as unknown as Invoice[]);
      generateReportData((data || []) as unknown as Invoice[]);
    } catch (error) {
      console.error('Error fetching invoices:', error);
      toast.error('Failed to fetch invoice data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedMonth) {
      fetchInvoiceData();
    }
  }, [selectedMonth, clinic?.id]);

  const generateReportData = (invoiceData: Invoice[]) => {
    // GSTR-1 calculations
    const b2b: any[] = [];
    const b2cLarge: any[] = [];
    const b2cSmall: any[] = [];
    const hsnMap = new Map<string, { hsn: string; description: string; quantity: number; value: number; tax: number; cgst: number; sgst: number; igst: number }>();

    let totalTaxableValue = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;

    invoiceData.forEach(invoice => {
      const taxAmount = invoice.tax_amount || 0;
      const taxableValue = (invoice.total_amount || 0) - taxAmount;
      const isInterstate = !!invoice.is_interstate;
      // Use stored CGST/SGST/IGST when available, else split by interstate flag.
      const invCgst = Number(invoice.cgst_total) || (isInterstate ? 0 : taxAmount / 2);
      const invSgst = Number(invoice.sgst_total) || (isInterstate ? 0 : taxAmount / 2);
      const invIgst = Number(invoice.igst_total) || (isInterstate ? taxAmount : 0);

      totalTaxableValue += taxableValue;
      totalCgst += invCgst;
      totalSgst += invSgst;
      totalIgst += invIgst;

      // Categorize based on value (B2C Large > 2.5L, B2C Small <= 2.5L)
      if (invoice.total_amount > 250000) {
        b2cLarge.push({
          invoiceNumber: invoice.invoice_number,
          invoiceDate: invoice.invoice_date,
          customerName: invoice.profiles?.full_name || 'Unknown',
          value: invoice.total_amount,
          taxableValue,
          tax: taxAmount,
          cgst: invCgst,
          sgst: invSgst,
          igst: invIgst,
        });
      } else {
        b2cSmall.push({
          id: invoice.id,
          invoiceNumber: invoice.invoice_number,
          invoiceDate: invoice.invoice_date,
          value: invoice.total_amount,
          taxableValue,
          tax: taxAmount,
          cgst: invCgst,
          sgst: invSgst,
          igst: invIgst,
        });
      }

      // HSN Summary — taxable base = qty*unit_price - discount (matches invoice math).
      invoice.invoice_items?.forEach(item => {
        const hsn = (item.hsn_code && item.hsn_code.trim()) || '9999';
        const qty = Number(item.quantity || 0);
        const unit = Number(item.unit_price || 0);
        const disc = Number(item.discount_amount || 0);
        const taxable = Math.max(0, qty * unit - disc);
        // Prefer stored tax_amount; fall back to taxable * tax_percent / 100.
        const itemTax = Number(item.tax_amount) || (taxable * (item.tax_percent || 0)) / 100;
        const itemCgst = Number(item.cgst_amount) || (isInterstate ? 0 : itemTax / 2);
        const itemSgst = Number(item.sgst_amount) || (isInterstate ? 0 : itemTax / 2);
        const itemIgst = Number(item.igst_amount) || (isInterstate ? itemTax : 0);

        const existing = hsnMap.get(hsn);
        if (existing) {
          existing.quantity += qty;
          existing.value += taxable;
          existing.tax += itemTax;
          existing.cgst += itemCgst;
          existing.sgst += itemSgst;
          existing.igst += itemIgst;
        } else {
          hsnMap.set(hsn, {
            hsn,
            description: item.item_name,
            quantity: qty,
            value: taxable,
            tax: itemTax,
            cgst: itemCgst,
            sgst: itemSgst,
            igst: itemIgst,
          });
        }
      });
    });

    setGstr1Data({
      b2b,
      b2cLarge,
      b2cSmall,
      hsnSummary: Array.from(hsnMap.values()),
      totalTaxableValue,
      totalCgst,
      totalSgst,
      totalIgst,
      totalTax: totalCgst + totalSgst + totalIgst
    });

    // GSTR-3B calculations
    setGstr3bData({
      outwardTaxableSupplies: totalTaxableValue,
      outwardZeroRated: 0,
      outwardNilRated: 0,
      outwardExempt: 0,
      inwardReverseCharge: 0,
      totalCgst,
      totalSgst,
      totalIgst,
      totalCess: 0
    });
  };

  const exportToJson = (reportType: 'gstr1' | 'gstr3b') => {
    const data = reportType === 'gstr1' ? gstr1Data : gstr3bData;
    if (!data) return;

    const monthData = months.find(m => m.value === selectedMonth);
    const fileName = `${reportType.toUpperCase()}_${clinic?.clinic_code}_${selectedMonth}.json`;
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);

    toast.success(`${reportType.toUpperCase()} exported successfully`);
  };

  const exportToCSV = (reportType: 'gstr1' | 'gstr3b') => {
    if (reportType === 'gstr1' && gstr1Data) {
      // Export HSN summary as CSV
      const headers = ['HSN Code', 'Description', 'Quantity', 'Taxable Value', 'CGST', 'SGST', 'Total Tax'];
      const rows = gstr1Data.hsnSummary.map(item => [
        item.hsn,
        item.description,
        item.quantity,
        item.value.toFixed(2),
        item.cgst.toFixed(2),
        item.sgst.toFixed(2),
        item.tax.toFixed(2)
      ]);

      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `GSTR1_HSN_${clinic?.clinic_code}_${selectedMonth}.csv`;
      a.click();
      URL.revokeObjectURL(url);

      toast.success('GSTR-1 HSN Summary exported');
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2
    }).format(value);
  };

  return (
    <div className="space-y-6">

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="space-y-2">
              <label className="text-sm font-medium">Financial Year</label>
              <Select value={financialYear} onValueChange={setFinancialYear}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {getFinancialYears().map(fy => (
                    <SelectItem key={fy} value={fy}>FY {fy}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Month</label>
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {months.map(month => (
                    <SelectItem key={month.value} value={month.value}>
                      {month.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button variant="outline" onClick={fetchInvoiceData} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              <span className="ml-2">Refresh</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Report Tabs */}
      <Tabs defaultValue="gstr1" className="space-y-4">
        <TabsList>
          <TabsTrigger value="gstr1">GSTR-1 (Outward Supplies)</TabsTrigger>
          <TabsTrigger value="gstr3b">GSTR-3B (Summary)</TabsTrigger>
        </TabsList>

        {/* GSTR-1 */}
        <TabsContent value="gstr1" className="space-y-4">
          {!loading && invoices.length === 0 && (
            <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">
              No paid or partially-paid invoices in {months.find(m => m.value === selectedMonth)?.label || 'this period'}. Try a different month.
            </CardContent></Card>
          )}
          {gstr1Data && invoices.length > 0 && (
            <>
              {/* Summary Cards */}
              <div className="grid gap-4 md:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Total Invoices</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold">{invoices.length}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Taxable Value</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold">{formatCurrency(gstr1Data.totalTaxableValue)}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Total Tax</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold">{formatCurrency(gstr1Data.totalTax)}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">CGST / SGST</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-lg font-bold">
                      {formatCurrency(gstr1Data.totalCgst)} / {formatCurrency(gstr1Data.totalSgst)}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* B2C Small */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>B2C Small (≤ ₹2.5 Lakh)</CardTitle>
                    <CardDescription>{gstr1Data.b2cSmall.length} invoices</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Invoice No.</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Taxable Value</TableHead>
                        <TableHead className="text-right">CGST</TableHead>
                        <TableHead className="text-right">SGST</TableHead>
                        <TableHead className="text-right">Total Invoice Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gstr1Data.b2cSmall.slice(0, 10).map((inv, idx) => (
                        <TableRow
                          key={idx}
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => inv.id && drill.open({
                            kind: 'payments',
                            title: `Payments • ${inv.invoiceNumber}`,
                            subtitle: `Invoice ₹${Number(inv.value).toLocaleString()}`,
                            filters: { clinicId: clinic!.id, extra: { invoice_id: inv.id } },
                          })}
                        >
                          <TableCell className="font-medium">{inv.invoiceNumber}</TableCell>
                          <TableCell>{format(new Date(inv.invoiceDate), 'dd MMM yyyy')}</TableCell>
                          <TableCell className="text-right">{formatCurrency(inv.taxableValue)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(inv.cgst)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(inv.sgst)}</TableCell>
                          <TableCell className="text-right font-medium">{formatCurrency(inv.value)}</TableCell>
                        </TableRow>
                      ))}
                      {gstr1Data.b2cSmall.length > 10 && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-muted-foreground">
                            ... and {gstr1Data.b2cSmall.length - 10} more invoices
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {/* HSN Summary */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>HSN Summary</CardTitle>
                    <CardDescription>Grouped by HSN/SAC code</CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => exportToCSV('gstr1')}>
                    <Download className="h-4 w-4 mr-2" />
                    Export CSV
                  </Button>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>HSN Code</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Quantity</TableHead>
                        <TableHead className="text-right">Taxable Value</TableHead>
                        <TableHead className="text-right">CGST</TableHead>
                        <TableHead className="text-right">SGST</TableHead>
                        <TableHead className="text-right">Total Tax</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gstr1Data.hsnSummary.map((item, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-medium">{item.hsn}</TableCell>
                          <TableCell className="max-w-[200px] truncate">{item.description}</TableCell>
                          <TableCell className="text-right">{item.quantity}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.value)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.cgst)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.sgst)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.tax)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {/* Export Button */}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => exportToJson('gstr1')}>
                  <FileJson className="h-4 w-4 mr-2" />
                  Export JSON for GST Portal
                </Button>
              </div>
            </>
          )}
        </TabsContent>

        {/* GSTR-3B */}
        <TabsContent value="gstr3b" className="space-y-4">
          {gstr3bData && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>3.1 - Details of Outward Supplies</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nature of Supplies</TableHead>
                        <TableHead className="text-right">Taxable Value</TableHead>
                        <TableHead className="text-right">IGST</TableHead>
                        <TableHead className="text-right">CGST</TableHead>
                        <TableHead className="text-right">SGST</TableHead>
                        <TableHead className="text-right">Cess</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell>(a) Outward taxable supplies (other than zero rated, nil rated and exempted)</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.outwardTaxableSupplies)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.totalIgst)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.totalCgst)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.totalSgst)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.totalCess)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>(b) Outward taxable supplies (zero rated)</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.outwardZeroRated)}</TableCell>
                        <TableCell className="text-right">-</TableCell>
                        <TableCell className="text-right">-</TableCell>
                        <TableCell className="text-right">-</TableCell>
                        <TableCell className="text-right">-</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>(c) Other outward supplies (nil rated, exempted)</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.outwardNilRated + gstr3bData.outwardExempt)}</TableCell>
                        <TableCell className="text-right">-</TableCell>
                        <TableCell className="text-right">-</TableCell>
                        <TableCell className="text-right">-</TableCell>
                        <TableCell className="text-right">-</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>6.1 - Payment of Tax</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Tax Payable</TableHead>
                        <TableHead className="text-right">Paid through ITC</TableHead>
                        <TableHead className="text-right">Cash Payment</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell>Integrated Tax</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.totalIgst)}</TableCell>
                        <TableCell className="text-right">-</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(gstr3bData.totalIgst)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Central Tax</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.totalCgst)}</TableCell>
                        <TableCell className="text-right">-</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(gstr3bData.totalCgst)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>State/UT Tax</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.totalSgst)}</TableCell>
                        <TableCell className="text-right">-</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(gstr3bData.totalSgst)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Cess</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.totalCess)}</TableCell>
                        <TableCell className="text-right">-</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(gstr3bData.totalCess)}</TableCell>
                      </TableRow>
                      <TableRow className="bg-muted/50 font-bold">
                        <TableCell>Total</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.totalCgst + gstr3bData.totalSgst + gstr3bData.totalIgst + gstr3bData.totalCess)}</TableCell>
                        <TableCell className="text-right">-</TableCell>
                        <TableCell className="text-right">{formatCurrency(gstr3bData.totalCgst + gstr3bData.totalSgst + gstr3bData.totalIgst + gstr3bData.totalCess)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => exportToJson('gstr3b')}>
                  <FileJson className="h-4 w-4 mr-2" />
                  Export JSON
                </Button>
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  );
}

export default function GSTReports() {
  const { isNoGst } = useClinicTaxMode();
  if (isNoGst) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">GST not enabled for this clinic</CardTitle>
          <CardDescription>
            This clinic is set up without GST, so bills are Receipts with no tax. Turn on "GST registered" in Settings to use GST reports.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }
  return <GSTReportsInner />;
}
