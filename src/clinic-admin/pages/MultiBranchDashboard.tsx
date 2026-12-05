import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { 
  Building2, 
  IndianRupee, 
  Users, 
  Calendar, 
  Package, 
  AlertTriangle,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Download,
  Loader2,
} from 'lucide-react';
import { format, subDays, startOfMonth, endOfMonth, startOfWeek, endOfWeek } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

interface BranchStats {
  branch_id: string;
  branch_name: string;
  branch_code: string;
  revenue: number;
  appointments: number;
  patients: number;
  inventory_value: number;
  low_stock_count: number;
}

interface DateRange {
  label: string;
  value: string;
  start: Date;
  end: Date;
}

const CHART_COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

export default function MultiBranchDashboard() {
  const { clinic } = useClinic();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState<any[]>([]);
  const [branchStats, setBranchStats] = useState<BranchStats[]>([]);
  const [dateRangeValue, setDateRangeValue] = useState('today');
  
  const getDateRange = (value: string): { start: Date; end: Date } => {
    const now = new Date();
    switch (value) {
      case 'today':
        return { start: new Date(now.setHours(0, 0, 0, 0)), end: new Date() };
      case 'week':
        return { start: startOfWeek(now), end: endOfWeek(now) };
      case 'month':
        return { start: startOfMonth(now), end: endOfMonth(now) };
      case 'last30':
        return { start: subDays(now, 30), end: now };
      default:
        return { start: new Date(now.setHours(0, 0, 0, 0)), end: new Date() };
    }
  };

  useEffect(() => {
    setActions(
      <div className="flex items-center gap-2">
        <Select value={dateRangeValue} onValueChange={setDateRangeValue}>
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="week">This Week</SelectItem>
            <SelectItem value="month">This Month</SelectItem>
            <SelectItem value="last30">Last 30 Days</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={() => fetchData()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>
    );
    return () => clearActions();
  }, [dateRangeValue, setActions, clearActions]);

  useEffect(() => {
    if (clinic?.id) {
      fetchData();
      const interval = setInterval(fetchData, 120_000);
      return () => clearInterval(interval);
    }
  }, [clinic?.id, dateRangeValue]);

  const fetchData = async () => {
    if (!clinic?.id) return;
    setLoading(true);

    try {
      const { start, end } = getDateRange(dateRangeValue);
      const startStr = format(start, 'yyyy-MM-dd');
      const endStr = format(end, 'yyyy-MM-dd');

      // Fetch branches
      const { data: branchData } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code, is_active')
        .eq('clinic_id', clinic.id)
        .eq('is_active', true)
        .order('branch_name');

      setBranches(branchData || []);

      if (!branchData || branchData.length === 0) {
        setBranchStats([]);
        setLoading(false);
        return;
      }

      // Fetch stats for each branch
      const stats: BranchStats[] = [];

      for (const branch of branchData) {
        // Revenue from invoices
        const { data: invoices } = await supabase
          .from('invoices')
          .select('total_amount, paid_amount')
          .eq('clinic_id', clinic.id)
          .eq('branch_id', branch.id)
          .gte('invoice_date', startStr)
          .lte('invoice_date', endStr);

        const revenue = invoices?.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0) || 0;

        // Appointments count
        const { count: appointmentCount } = await supabase
          .from('clinic_tokens')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinic.id)
          .eq('branch_id', branch.id)
          .gte('token_date', startStr)
          .lte('token_date', endStr);

        // Unique patients
        const { data: patientData } = await supabase
          .from('clinic_tokens')
          .select('patient_id')
          .eq('clinic_id', clinic.id)
          .eq('branch_id', branch.id)
          .gte('token_date', startStr)
          .lte('token_date', endStr);

        const uniquePatients = new Set(patientData?.map(p => p.patient_id)).size;

        // Inventory value
        const { data: inventory } = await supabase
          .from('inventory_items')
          .select('current_stock, selling_price, minimum_stock')
          .eq('clinic_id', clinic.id)
          .eq('branch_id', branch.id)
          .eq('is_active', true);

        const inventoryValue = inventory?.reduce((sum, item: any) => 
          sum + (Number(item.current_stock || 0) * Number(item.selling_price || 0)), 0
        ) || 0;

        const lowStockCount = inventory?.filter((item: any) => 
          Number(item.current_stock || 0) <= Number(item.minimum_stock || 10)
        ).length || 0;

        stats.push({
          branch_id: branch.id,
          branch_name: branch.branch_name,
          branch_code: branch.branch_code,
          revenue,
          appointments: appointmentCount || 0,
          patients: uniquePatients,
          inventory_value: inventoryValue,
          low_stock_count: lowStockCount,
        });
      }

      setBranchStats(stats);
    } catch (error) {
      console.error('Error fetching multi-branch data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Totals
  const totalRevenue = branchStats.reduce((sum, b) => sum + b.revenue, 0);
  const totalAppointments = branchStats.reduce((sum, b) => sum + b.appointments, 0);
  const totalPatients = branchStats.reduce((sum, b) => sum + b.patients, 0);
  const totalInventoryValue = branchStats.reduce((sum, b) => sum + b.inventory_value, 0);
  const totalLowStock = branchStats.reduce((sum, b) => sum + b.low_stock_count, 0);

  // Chart data
  const revenueChartData = branchStats.map(b => ({
    name: b.branch_name,
    value: b.revenue,
  }));

  const appointmentsChartData = branchStats.map(b => ({
    name: b.branch_name,
    appointments: b.appointments,
    patients: b.patients,
  }));

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (branches.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
        <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
        <h2 className="text-xl font-semibold mb-2">No Branches Found</h2>
        <p className="text-muted-foreground">Set up branches to view multi-location analytics.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Total Revenue', value: `₹${totalRevenue.toLocaleString('en-IN')}`, sub: `Across ${branches.length} branches`, icon: IndianRupee, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
          { label: 'Appointments', value: totalAppointments, sub: 'Total tokens generated', icon: Calendar, gradient: 'from-category-cosmetic/15 to-category-cosmetic/5', border: 'border-t-category-cosmetic', iconBg: 'bg-category-cosmetic/15', iconColor: 'text-category-cosmetic' },
          { label: 'Unique Patients', value: totalPatients, sub: 'Across all locations', icon: Users, gradient: 'from-category-medicine/15 to-category-medicine/5', border: 'border-t-category-medicine', iconBg: 'bg-category-medicine/15', iconColor: 'text-category-medicine' },
          { label: 'Inventory Value', value: `₹${totalInventoryValue.toLocaleString('en-IN')}`, sub: 'At selling price', icon: Package, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
          { label: 'Low Stock Alerts', value: totalLowStock, sub: 'Items need reordering', icon: AlertTriangle, gradient: 'from-scoring-poor/15 to-scoring-poor/5', border: 'border-t-scoring-poor', iconBg: 'bg-scoring-poor/15', iconColor: 'text-scoring-poor' },
        ].map((card, i) => (
          <motion.div key={card.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className={cn('border-t-2 overflow-hidden', card.border)}>
              <div className={cn('bg-gradient-to-br p-3', card.gradient)}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', card.iconBg)}>
                    <card.icon className={cn('h-3.5 w-3.5', card.iconColor)} />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                </div>
                <p className="text-xl font-bold text-foreground">{card.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{card.sub}</p>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Revenue by Branch */}
        <Card>
          <CardHeader>
            <CardTitle>Revenue by Branch</CardTitle>
            <CardDescription>Paid amount distribution</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueChartData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}K`} />
                  <YAxis type="category" dataKey="name" width={100} />
                  <Tooltip 
                    formatter={(value: number) => [`₹${value.toLocaleString('en-IN')}`, 'Revenue']}
                  />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Appointments & Patients by Branch */}
        <Card>
          <CardHeader>
            <CardTitle>Activity by Branch</CardTitle>
            <CardDescription>Appointments and unique patients</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={appointmentsChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="appointments" fill="hsl(var(--primary))" name="Appointments" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="patients" fill="hsl(var(--primary) / 0.5)" name="Patients" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Branch Details Table */}
      <Card>
        <CardHeader>
          <CardTitle>Branch Performance Details</CardTitle>
          <CardDescription>
            Detailed breakdown for {dateRangeValue === 'today' ? 'today' : 
              dateRangeValue === 'week' ? 'this week' :
              dateRangeValue === 'month' ? 'this month' : 'last 30 days'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Branch</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
                <TableHead className="text-right">Appointments</TableHead>
                <TableHead className="text-right">Patients</TableHead>
                <TableHead className="text-right">Inventory Value</TableHead>
                <TableHead className="text-right">Low Stock</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {branchStats.map((branch) => (
                <TableRow key={branch.branch_id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{branch.branch_name}</p>
                      <p className="text-xs text-muted-foreground">{branch.branch_code}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    ₹{branch.revenue.toLocaleString('en-IN')}
                  </TableCell>
                  <TableCell className="text-right">{branch.appointments}</TableCell>
                  <TableCell className="text-right">{branch.patients}</TableCell>
                  <TableCell className="text-right">
                    ₹{branch.inventory_value.toLocaleString('en-IN')}
                  </TableCell>
                  <TableCell className="text-right">
                    {branch.low_stock_count > 0 ? (
                      <Badge variant="destructive">{branch.low_stock_count}</Badge>
                    ) : (
                      <Badge variant="outline">0</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {/* Totals Row */}
              <TableRow className="bg-muted/50 font-medium">
                <TableCell>Total</TableCell>
                <TableCell className="text-right">₹{totalRevenue.toLocaleString('en-IN')}</TableCell>
                <TableCell className="text-right">{totalAppointments}</TableCell>
                <TableCell className="text-right">{totalPatients}</TableCell>
                <TableCell className="text-right">₹{totalInventoryValue.toLocaleString('en-IN')}</TableCell>
                <TableCell className="text-right">
                  <Badge variant={totalLowStock > 0 ? 'destructive' : 'outline'}>
                    {totalLowStock}
                  </Badge>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
