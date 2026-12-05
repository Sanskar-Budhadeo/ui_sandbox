import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { Download, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { serviceStats as buildServiceStats } from '@/lib/reports/serviceStats';
import { fetchAllRows, fetchAllRowsIn } from '@/lib/supabase/fetchAllRows';
import { format } from 'date-fns';

interface ServiceStats {
  procedure_name: string;
  procedure_category: string;
  total_bookings: number;
  completed: number;
  cancelled: number;
  total_revenue: number;
  avg_revenue: number;
}

interface Props {
  clinicId: string;
  dateFrom: string;
  dateTo: string;
  branchId?: string;
}

export function MISServicesTab({ clinicId, dateFrom, dateTo, branchId }: Props) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [serviceStats, setServiceStats] = useState<ServiceStats[]>([]);
  const [summary, setSummary] = useState({
    totalProcedures: 0,
    completedProcedures: 0,
    totalRevenue: 0,
    topCategory: '',
  });

  useEffect(() => {
    fetchServiceData();
  }, [clinicId, dateFrom, dateTo, branchId]);

  const fetchServiceData = async () => {
    setLoading(true);
    setLoadError(null);
    if (!clinicId) { setServiceStats([]); setLoading(false); return; }
    try {
      // Fetch procedure bookings with invoice items
      let bookingsQuery = supabase
        .from('procedure_bookings')
        .select(`
          id,
          booking_status,
          procedure_id,
          start_date,
          branch_id,
          clinic_procedures!inner(
            procedure_name,
            procedure_category
          )
        `)
        .eq('clinic_id', clinicId)
        .gte('start_date', dateFrom)
        .lte('start_date', dateTo);

      if (branchId) {
        bookingsQuery = bookingsQuery.eq('branch_id', branchId);
      }

      const { data: bookings, error: bookingError } = await fetchAllRows(bookingsQuery.order('id'));
      if (bookingError) throw bookingError;
      let invoicesQuery = supabase.from('invoices').select('id')
        .eq('clinic_id', clinicId).neq('status', 'cancelled')
        .gte('invoice_date', dateFrom).lte('invoice_date', dateTo).order('id');
      if (branchId) invoicesQuery = invoicesQuery.eq('branch_id', branchId);
      const { data: invoices, error: invoiceError } = await fetchAllRows(invoicesQuery);
      if (invoiceError) throw invoiceError;
      const { data: lines, error: lineError } = await fetchAllRowsIn(ids => supabase.from('invoice_items')
        .select('ref_id, item_id, total_amount').in('invoice_id', ids)
        .eq('item_type', 'procedure').order('id'), (invoices || []).map(row => row.id));
      if (lineError) throw lineError;
      const stats = buildServiceStats(bookings || [], lines || []);

      setServiceStats(stats);

      // Calculate summary
      const totalProcedures = stats.reduce((sum, s) => sum + s.total_bookings, 0);
      const completedProcedures = stats.reduce((sum, s) => sum + s.completed, 0);
      const totalRevenue = stats.reduce((sum, s) => sum + s.total_revenue, 0);
      
      // Find top category
      const categoryRevenue = new Map<string, number>();
      stats.forEach(s => {
        const current = categoryRevenue.get(s.procedure_category) || 0;
        categoryRevenue.set(s.procedure_category, current + s.total_revenue);
      });
      const topCategory = Array.from(categoryRevenue.entries())
        .sort((a, b) => b[1] - a[1])[0]?.[0] || '-';

      setSummary({
        totalProcedures,
        completedProcedures,
        totalRevenue,
        topCategory,
      });
    } catch (error) {
      console.error('Error fetching service data:', error);
      setServiceStats([]);
      setLoadError('Could not load service report. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = () => {
    if (!serviceStats.length) return;
    
    const headers = ['Procedure', 'Category', 'Total Bookings', 'Completed', 'Cancelled', 'Revenue', 'Avg Revenue'];
    const rows = serviceStats.map(s => [
      s.procedure_name,
      s.procedure_category,
      s.total_bookings,
      s.completed,
      s.cancelled,
      s.total_revenue,
      s.avg_revenue.toFixed(2),
    ]);
    
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `services_report_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loadError) return <div role="alert" className="space-y-2"><p>{loadError}</p><Button onClick={fetchServiceData}>Retry</Button></div>;

  const maxRevenue = Math.max(...serviceStats.map(s => s.total_revenue), 1);

  if (loading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Total Procedures</p>
            <p className="text-2xl font-bold">{summary.totalProcedures}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Completed</p>
            <p className="text-2xl font-bold text-scoring-excellent">{summary.completedProcedures}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Revenue from Services</p>
            <p className="text-2xl font-bold">₹{summary.totalRevenue.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Top Category</p>
            <p className="text-2xl font-bold">{summary.topCategory}</p>
          </CardContent>
        </Card>
      </div>

      {/* Services Table */}
      <div className="flex justify-end">
        <Button variant="outline" onClick={exportToCSV}>
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Procedure-wise Breakdown</CardTitle>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Procedure</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Bookings</TableHead>
              <TableHead className="text-right">Completed</TableHead>
              <TableHead className="text-right">Cancelled</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
              <TableHead className="w-[200px]">Revenue Share</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {serviceStats.map((service, idx) => (
              <TableRow key={idx}>
                <TableCell className="font-medium">{service.procedure_name}</TableCell>
                <TableCell>
                  <span className="px-2 py-1 rounded-full text-xs bg-muted">
                    {service.procedure_category}
                  </span>
                </TableCell>
                <TableCell className="text-right">{service.total_bookings}</TableCell>
                <TableCell className="text-right text-scoring-excellent">{service.completed}</TableCell>
                <TableCell className="text-right text-scoring-poor">{service.cancelled}</TableCell>
                <TableCell className="text-right font-medium">₹{service.total_revenue.toLocaleString()}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Progress 
                      value={(service.total_revenue / maxRevenue) * 100} 
                      className="h-2"
                    />
                    <span className="text-xs text-muted-foreground w-12">
                      {((service.total_revenue / summary.totalRevenue) * 100 || 0).toFixed(0)}%
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {serviceStats.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  No procedure data for selected period
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
