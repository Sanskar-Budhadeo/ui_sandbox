import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Download, CreditCard, Banknote, Smartphone, Building2, DollarSign } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subDays } from 'date-fns';
import { MetricCard } from '@/shared/components/metrics';
import { AnalyticsChart } from '@/shared/components/metrics';
import { useDrillDown } from '../components/reports/DrillDownProvider';

interface PaymentMethodData {
  method: string;
  count: number;
  amount: number;
  percentage: number;
}

interface DailyPayment {
  date: string;
  cash: number;
  card: number;
  upi: number;
  other: number;
}

export default function PaymentMethodReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    from: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    to: format(endOfMonth(new Date()), 'yyyy-MM-dd')
  });
  const [methodData, setMethodData] = useState<PaymentMethodData[]>([]);
  const [dailyData, setDailyData] = useState<DailyPayment[]>([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [transactionCount, setTransactionCount] = useState(0);

  useEffect(() => {
    if (clinicId) {
      fetchPaymentData();
    }
  }, [clinicId, selectedBranchId, dateRange]);

  const fetchPaymentData = async () => {
    if (!clinicId) return;
    setLoading(true);

    try {
      let query = supabase
        .from('payments')
        .select('*')
        .eq('clinic_id', clinicId)
        .gte('payment_date', dateRange.from)
        .lte('payment_date', dateRange.to);

      if (selectedBranchId) {
        query = (query as any).eq('branch_id', selectedBranchId);
      }

      const { data: payments, error } = await query;
      if (error) throw error;

      // Aggregate by payment method
      const methodMap = new Map<string, { count: number; amount: number }>();
      const dailyMap = new Map<string, { cash: number; card: number; upi: number; other: number }>();

      let total = 0;
      payments?.forEach(p => {
        const method = (p.payment_method || 'other').toLowerCase();
        const amount = p.amount || 0;
        total += amount;

        // Method aggregation
        if (!methodMap.has(method)) {
          methodMap.set(method, { count: 0, amount: 0 });
        }
        methodMap.get(method)!.count++;
        methodMap.get(method)!.amount += amount;

        // Daily aggregation
        const date = p.payment_date;
        if (!dailyMap.has(date)) {
          dailyMap.set(date, { cash: 0, card: 0, upi: 0, other: 0 });
        }
        const day = dailyMap.get(date)!;
        if (method === 'cash') day.cash += amount;
        else if (method === 'card') day.card += amount;
        else if (method === 'upi') day.upi += amount;
        else day.other += amount;
      });

      setTotalRevenue(total);
      setTransactionCount(payments?.length || 0);

      // Convert to array with percentages
      const methodArray: PaymentMethodData[] = Array.from(methodMap.entries())
        .map(([method, data]) => ({
          method: method.charAt(0).toUpperCase() + method.slice(1),
          count: data.count,
          amount: data.amount,
          percentage: total > 0 ? Math.round((data.amount / total) * 100) : 0
        }))
        .sort((a, b) => b.amount - a.amount);

      setMethodData(methodArray);

      // Convert daily map to array
      const dailyArray: DailyPayment[] = Array.from(dailyMap.entries())
        .map(([date, data]) => ({
          date: format(new Date(date), 'dd MMM'),
          ...data
        }))
        .sort((a, b) => a.date.localeCompare(b.date));

      setDailyData(dailyArray);

    } catch (error) {
      console.error('Error fetching payment data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getMethodIcon = (method: string) => {
    switch (method.toLowerCase()) {
      case 'cash': return <Banknote className="h-5 w-5 text-green-600" />;
      case 'card': return <CreditCard className="h-5 w-5 text-blue-600" />;
      case 'upi': return <Smartphone className="h-5 w-5 text-purple-600" />;
      default: return <Building2 className="h-5 w-5 text-gray-600" />;
    }
  };

  const getMethodColor = (method: string) => {
    switch (method.toLowerCase()) {
      case 'cash': return 'bg-green-100';
      case 'card': return 'bg-blue-100';
      case 'upi': return 'bg-purple-100';
      default: return 'bg-gray-100';
    }
  };

  const setQuickDateRange = (range: 'today' | 'week' | 'month' | 'last30') => {
    const today = new Date();
    switch (range) {
      case 'today':
        setDateRange({ from: format(today, 'yyyy-MM-dd'), to: format(today, 'yyyy-MM-dd') });
        break;
      case 'week':
        setDateRange({ from: format(subDays(today, 7), 'yyyy-MM-dd'), to: format(today, 'yyyy-MM-dd') });
        break;
      case 'month':
        setDateRange({ from: format(startOfMonth(today), 'yyyy-MM-dd'), to: format(endOfMonth(today), 'yyyy-MM-dd') });
        break;
      case 'last30':
        setDateRange({ from: format(subDays(today, 30), 'yyyy-MM-dd'), to: format(today, 'yyyy-MM-dd') });
        break;
    }
  };

  const exportToCSV = () => {
    if (!methodData.length) return;
    const headers = ['Payment Method', 'Transactions', 'Amount', 'Percentage'];
    const rows = methodData.map(m => [m.method, m.count, m.amount, `${m.percentage}%`]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payment_methods_${format(new Date(), 'yyyy-MM-dd')}.csv`;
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
        <p className="text-muted-foreground">Analyze revenue by payment type</p>
        <Button variant="outline" onClick={exportToCSV}>
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Date Range Selector */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setQuickDateRange('today')}>Today</Button>
              <Button variant="outline" size="sm" onClick={() => setQuickDateRange('week')}>This Week</Button>
              <Button variant="outline" size="sm" onClick={() => setQuickDateRange('month')}>This Month</Button>
              <Button variant="outline" size="sm" onClick={() => setQuickDateRange('last30')}>Last 30 Days</Button>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <div>
                <Label className="text-xs">From</Label>
                <Input
                  type="date"
                  value={dateRange.from}
                  onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
                  className="w-36"
                />
              </div>
              <div>
                <Label className="text-xs">To</Label>
                <Input
                  type="date"
                  value={dateRange.to}
                  onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })}
                  className="w-36"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Revenue"
          value={`₹${totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
          icon={DollarSign}
        />
        <MetricCard
          title="Total Transactions"
          value={transactionCount}
          icon={CreditCard}
        />
        <MetricCard
          title="Avg Transaction"
          value={`₹${transactionCount > 0 ? Math.round(totalRevenue / transactionCount).toLocaleString('en-IN', { maximumFractionDigits: 0 }) : 0}`}
          icon={DollarSign}
        />
        <MetricCard
          title="Payment Methods"
          value={methodData.length}
          icon={Banknote}
        />
      </div>

      {/* Payment Method Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {methodData.map((method, idx) => (
          <Card
            key={idx}
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => drill.open({
              kind: 'payments',
              title: `${method.method} payments`,
              subtitle: `${method.count} txns • ₹${method.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
              filters: {
                clinicId: clinicId!,
                branchId: selectedBranchId ?? null,
                dateFrom: dateRange.from,
                dateTo: dateRange.to,
                paymentMode: method.method,
              },
            })}
          >
            <CardContent className="pt-4">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${getMethodColor(method.method)}`}>
                  {getMethodIcon(method.method)}
                </div>
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">{method.method}</p>
                  <p className="text-xl font-bold">₹{method.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                  <p className="text-xs text-muted-foreground">{method.count} transactions • {method.percentage}%</p>
                </div>
              </div>
              {/* Progress bar */}
              <div className="mt-3 h-2 bg-muted rounded-full overflow-hidden">
                <div 
                  className={`h-full ${method.method.toLowerCase() === 'cash' ? 'bg-scoring-good' : 
                    method.method.toLowerCase() === 'card' ? 'bg-blue-500' : 
                    method.method.toLowerCase() === 'upi' ? 'bg-purple-500' : 'bg-gray-500'}`}
                  style={{ width: `${method.percentage}%` }}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Daily Trend Chart */}
      {dailyData.length > 0 && (
        <AnalyticsChart
          title="Daily Payment Trends"
          description="Revenue breakdown by payment method per day"
          data={dailyData}
          type="bar"
          xAxisKey="date"
          dataKeys={[
            { key: 'cash', color: '#10b981', name: 'Cash' },
            { key: 'card', color: '#3b82f6', name: 'Card' },
            { key: 'upi', color: '#8b5cf6', name: 'UPI' },
            { key: 'other', color: '#6b7280', name: 'Other' }
          ]}
        />
      )}

      {/* Pie Chart Visualization */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Distribution</CardTitle>
          <CardDescription>Share of revenue by payment method</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-8 items-center justify-center">
            {/* Simple visual distribution */}
            <div className="flex gap-1 h-12 rounded-lg overflow-hidden w-full max-w-xl">
              {methodData.map((method, idx) => (
                <div
                  key={idx}
                  className={`flex items-center justify-center text-white text-sm font-medium ${
                    method.method.toLowerCase() === 'cash' ? 'bg-scoring-good' : 
                    method.method.toLowerCase() === 'card' ? 'bg-blue-500' : 
                    method.method.toLowerCase() === 'upi' ? 'bg-purple-500' : 'bg-gray-500'
                  }`}
                  style={{ width: `${method.percentage}%` }}
                  title={`${method.method}: ₹${method.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })} (${method.percentage}%)`}
                >
                  {method.percentage > 10 && `${method.percentage}%`}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-6">
              {methodData.map((method, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded ${
                    method.method.toLowerCase() === 'cash' ? 'bg-scoring-good' : 
                    method.method.toLowerCase() === 'card' ? 'bg-blue-500' : 
                    method.method.toLowerCase() === 'upi' ? 'bg-purple-500' : 'bg-gray-500'
                  }`} />
                  <span className="text-sm">{method.method}: {method.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
