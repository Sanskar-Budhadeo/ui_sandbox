import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Download, AlertCircle, Clock, DollarSign, Users } from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { MetricCard } from '@/shared/components/metrics';
import { useDrillDown } from '../components/reports/DrillDownProvider';

interface AgingInvoice {
  id: string;
  invoice_number: string;
  invoice_date: string;
  total_amount: number;
  paid_amount: number;
  outstanding: number;
  days_overdue: number;
  patient_name: string;
  patient_phone: string;
  bucket: 'current' | 'overdue30' | 'overdue60' | 'overdue90';
}

interface AgingBucket {
  label: string;
  count: number;
  amount: number;
  color: string;
}

export default function ARAgingReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<AgingInvoice[]>([]);
  const [buckets, setBuckets] = useState<AgingBucket[]>([
    { label: 'Current (0-30)', count: 0, amount: 0, color: 'bg-scoring-good' },
    { label: '31-60 Days', count: 0, amount: 0, color: 'bg-scoring-average' },
    { label: '61-90 Days', count: 0, amount: 0, color: 'bg-scoring-poor' },
    { label: '90+ Days', count: 0, amount: 0, color: 'bg-scoring-critical' }
  ]);
  const [totalOutstanding, setTotalOutstanding] = useState(0);

  useEffect(() => {
    if (clinicId) {
      fetchAgingData();
    }
  }, [clinicId, selectedBranchId]);

  const fetchAgingData = async () => {
    if (!clinicId) return;
    setLoading(true);

    try {
      let query = supabase
        .from('invoices')
        .select(`
          id, invoice_number, invoice_date, total_amount, paid_amount, payment_status,
          patient:profiles!invoices_patient_id_fkey(full_name, phone)
        `)
        .eq('clinic_id', clinicId)
        .in('payment_status', ['pending', 'partial']);

      if (selectedBranchId) {
        query = (query as any).eq('branch_id', selectedBranchId);
      }

      const { data, error } = await query;
      if (error) throw error;

      const today = new Date();
      const agingInvoices: AgingInvoice[] = [];
      const bucketData = {
        current: { count: 0, amount: 0 },
        overdue30: { count: 0, amount: 0 },
        overdue60: { count: 0, amount: 0 },
        overdue90: { count: 0, amount: 0 }
      };

      data?.forEach(inv => {
        const invoiceDate = new Date(inv.invoice_date);
        const daysOverdue = differenceInDays(today, invoiceDate);
        const outstanding = (inv.total_amount || 0) - (inv.paid_amount || 0);
        
        if (outstanding <= 0) return;

        let bucket: 'current' | 'overdue30' | 'overdue60' | 'overdue90';
        if (daysOverdue <= 30) {
          bucket = 'current';
        } else if (daysOverdue <= 60) {
          bucket = 'overdue30';
        } else if (daysOverdue <= 90) {
          bucket = 'overdue60';
        } else {
          bucket = 'overdue90';
        }

        bucketData[bucket].count++;
        bucketData[bucket].amount += outstanding;

        const patient = inv.patient as any;
        agingInvoices.push({
          id: inv.id,
          invoice_number: inv.invoice_number,
          invoice_date: inv.invoice_date,
          total_amount: inv.total_amount || 0,
          paid_amount: inv.paid_amount || 0,
          outstanding,
          days_overdue: daysOverdue,
          patient_name: patient?.full_name || 'Unknown',
          patient_phone: patient?.phone || '-',
          bucket
        });
      });

      setInvoices(agingInvoices.sort((a, b) => b.days_overdue - a.days_overdue));
      setBuckets([
        { label: 'Current (0-30)', count: bucketData.current.count, amount: bucketData.current.amount, color: 'bg-scoring-good' },
        { label: '31-60 Days', count: bucketData.overdue30.count, amount: bucketData.overdue30.amount, color: 'bg-scoring-average' },
        { label: '61-90 Days', count: bucketData.overdue60.count, amount: bucketData.overdue60.amount, color: 'bg-scoring-poor' },
        { label: '90+ Days', count: bucketData.overdue90.count, amount: bucketData.overdue90.amount, color: 'bg-scoring-critical' }
      ]);
      setTotalOutstanding(
        bucketData.current.amount + bucketData.overdue30.amount + 
        bucketData.overdue60.amount + bucketData.overdue90.amount
      );

    } catch (error) {
      console.error('Error fetching AR aging data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getBucketBadge = (bucket: string) => {
    switch (bucket) {
      case 'current': return <Badge variant="outline" className="border-scoring-good text-scoring-good">0-30 Days</Badge>;
      case 'overdue30': return <Badge variant="outline" className="border-scoring-average text-scoring-average">31-60 Days</Badge>;
      case 'overdue60': return <Badge variant="outline" className="border-scoring-poor text-scoring-poor">61-90 Days</Badge>;
      case 'overdue90': return <Badge variant="destructive">90+ Days</Badge>;
      default: return <Badge variant="outline">Unknown</Badge>;
    }
  };

  const exportToCSV = () => {
    if (!invoices.length) return;
    const headers = ['Invoice #', 'Patient', 'Phone', 'Invoice Date', 'Total', 'Paid', 'Outstanding', 'Days Overdue', 'Bucket'];
    const rows = invoices.map(inv => [
      inv.invoice_number,
      inv.patient_name,
      inv.patient_phone,
      inv.invoice_date,
      inv.total_amount,
      inv.paid_amount,
      inv.outstanding,
      inv.days_overdue,
      inv.bucket
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ar_aging_report_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <p className="text-muted-foreground">Track outstanding payments by age</p>
        <Button variant="outline" onClick={exportToCSV}>
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          title="Total Outstanding"
          value={`₹${totalOutstanding.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
          icon={DollarSign}
          className="lg:col-span-1"
        />
        {buckets.map((bucket, idx) => (
          <Card key={idx}>
            <CardContent className="pt-4">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${bucket.color}/10`}>
                  <Clock className={`h-5 w-5 ${bucket.color.replace('bg-', 'text-')}`} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{bucket.label}</p>
                  <p className="text-xl font-bold">₹{bucket.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                  <p className="text-xs text-muted-foreground">{bucket.count} invoices</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Aging Bar Visualization */}
      <Card>
        <CardHeader>
          <CardTitle>Aging Distribution</CardTitle>
          <CardDescription>Outstanding amount by age bucket</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-1 h-8 rounded-lg overflow-hidden">
            {buckets.map((bucket, idx) => {
              const percentage = totalOutstanding > 0 ? (bucket.amount / totalOutstanding) * 100 : 0;
              if (percentage === 0) return null;
              return (
                <div
                  key={idx}
                  className={`${bucket.color} flex items-center justify-center text-white text-xs font-medium`}
                  style={{ width: `${percentage}%` }}
                  title={`${bucket.label}: ₹${bucket.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })} (${percentage.toFixed(1)}%)`}
                >
                  {percentage > 10 && `${percentage.toFixed(0)}%`}
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-2">
            {buckets.map((bucket, idx) => (
              <div key={idx} className="flex items-center gap-1 text-xs text-muted-foreground">
                <div className={`w-3 h-3 rounded ${bucket.color}`} />
                {bucket.label}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Invoices Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-scoring-poor" />
            Outstanding Invoices ({invoices.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Invoice Date</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead>Age</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map(inv => (
                <TableRow
                  key={inv.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => drill.open({
                    kind: 'payments',
                    title: `Payments • ${inv.invoice_number}`,
                    subtitle: `${inv.patient_name} • Outstanding ₹${inv.outstanding.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
                    filters: { clinicId: clinicId!, extra: { invoice_id: inv.id } },
                  })}
                >
                  <TableCell className="font-medium">{inv.invoice_number}</TableCell>
                  <TableCell>{inv.patient_name}</TableCell>
                  <TableCell>{inv.patient_phone}</TableCell>
                  <TableCell>{format(new Date(inv.invoice_date), 'dd MMM yyyy')}</TableCell>
                  <TableCell className="text-right">₹{inv.total_amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                  <TableCell className="text-right">₹{inv.paid_amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                  <TableCell className="text-right font-semibold">₹{inv.outstanding.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                  <TableCell>{getBucketBadge(inv.bucket)}</TableCell>
                </TableRow>
              ))}
              {invoices.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No outstanding invoices found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
