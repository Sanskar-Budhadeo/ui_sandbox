import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Calendar, 
  DollarSign, 
  Package,
  FileSpreadsheet,
  Download,
  RefreshCw
} from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, subDays } from 'date-fns';
import { MISServicesTab } from '../components/MISServicesTab';
import { MISInventoryTab } from '../components/MISInventoryTab';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useDoctorNameResolver } from '@/hooks/useDoctorNameResolver';
import { useDrillDown } from '../components/reports/DrillDownProvider';

interface DailyStats {
  date: string;
  patients: number;
  revenue: number;
  procedures: number;
  newPatients: number;
  voucherRedeemed: number;
  walletRedeemed: number;
  membershipRedeemed: number;
  loyaltyPointsRedeemed: number;
  refundAmount: number;
  totalRedeemed: number;
}


interface DoctorPerformance {
  doctor_id: string;
  doctor_name: string;
  patients_seen: number;
  revenue_generated: number;
  procedures_done: number;
}

interface ServiceReport {
  service_name: string;
  count: number;
  revenue: number;
}

interface InventoryReport {
  item_name: string;
  dispensed_qty: number;
  current_stock: number;
  revenue: number;
}

export default function MISReports() {
  const { user } = useAuth();
  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const { resolve: resolveDoctor } = useDoctorNameResolver(clinic?.id);
  const drill = useDrillDown();
  const [activeTab, setActiveTab] = useState('daily');
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    from: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    to: format(endOfMonth(new Date()), 'yyyy-MM-dd')
  });

  const [dailyStats, setDailyStats] = useState<DailyStats[]>([]);
  const [doctorPerformance, setDoctorPerformance] = useState<DoctorPerformance[]>([]);
  const [serviceReports, setServiceReports] = useState<ServiceReport[]>([]);
  const [inventoryReports, setInventoryReports] = useState<InventoryReport[]>([]);
  const [summary, setSummary] = useState({
    totalPatients: 0,
    totalRevenue: 0,
    totalCollected: 0,
    totalProcedures: 0,
    averagePerDay: 0,
    outstandingAmount: 0,
    totalExpenses: 0,
    packageVisits: 0
  });

  useEffect(() => {
    if (clinic?.id) {
      fetchReportData();
    }
  }, [clinic?.id, dateRange, selectedBranchId]);

  const fetchReportData = async () => {
    if (!clinic?.id) return;
    setLoading(true);

    try {
      // All MIS aggregation runs server-side (get_mis_report); browser receives only totals.
      const { data, error } = await (supabase.rpc as any)('get_mis_report', {
        p_clinic_id: clinic.id,
        p_branch_id: selectedBranchId || null,
        p_from: dateRange.from,
        p_to: dateRange.to,
      });
      if (error) throw error;
      const res = (data || {}) as any;
      const num = (v: any) => Number(v || 0);
      setDailyStats(((res.daily || []) as any[]).map(d => ({
        date: String(d.date), patients: num(d.patients), revenue: num(d.revenue), procedures: num(d.procedures),
        newPatients: num(d.newPatients), voucherRedeemed: num(d.voucherRedeemed), walletRedeemed: num(d.walletRedeemed),
        membershipRedeemed: num(d.membershipRedeemed), loyaltyPointsRedeemed: num(d.loyaltyPointsRedeemed),
        refundAmount: num(d.refundAmount), totalRedeemed: num(d.totalRedeemed),
      })));
      const s = res.summary || {};
      const totalRevenue = num(s.totalRevenue);
      const totalCollected = num(s.totalCollected);
      setSummary({
        totalPatients: num(s.totalPatients),
        totalRevenue,
        totalCollected,
        totalProcedures: num(s.totalProcedures),
        totalExpenses: num(s.totalExpenses),
        packageVisits: num(s.packageVisits),
        averagePerDay: num(s.totalPatients) / Math.max(1, num(s.dayCount)),
        outstandingAmount: Math.max(0, totalRevenue - totalCollected),
      });
      setDoctorPerformance(((res.doctors || []) as any[]).map(d => ({
        doctor_id: d.doctor_id,
        doctor_name: resolveDoctor(d.doctor_id),
        patients_seen: num(d.patients_seen),
        revenue_generated: num(d.revenue_generated),
        procedures_done: num(d.procedures_done),
      })));

    } catch (error) {
      console.error('Error fetching reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const setQuickDateRange = (range: 'today' | 'week' | 'month' | 'last30') => {
    const today = new Date();
    switch (range) {
      case 'today':
        setDateRange({
          from: format(today, 'yyyy-MM-dd'),
          to: format(today, 'yyyy-MM-dd')
        });
        break;
      case 'week':
        setDateRange({
          from: format(startOfWeek(today), 'yyyy-MM-dd'),
          to: format(endOfWeek(today), 'yyyy-MM-dd')
        });
        break;
      case 'month':
        setDateRange({
          from: format(startOfMonth(today), 'yyyy-MM-dd'),
          to: format(endOfMonth(today), 'yyyy-MM-dd')
        });
        break;
      case 'last30':
        setDateRange({
          from: format(subDays(today, 30), 'yyyy-MM-dd'),
          to: format(today, 'yyyy-MM-dd')
        });
        break;
    }
  };

  const exportToCSV = async (data: any[], filename: string) => {
    if (!data.length) return;
    const XLSX = await import('xlsx');
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `${filename}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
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

      {/* Date Range Selector */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickDateRange('today')}
              >
                Today
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickDateRange('week')}
              >
                This Week
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickDateRange('month')}
              >
                This Month
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuickDateRange('last30')}
              >
                Last 30 Days
              </Button>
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
      {(() => {
        const inr = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;
        const collPct = summary.totalRevenue > 0 ? (summary.totalCollected / summary.totalRevenue) * 100 : 0;
        const net = summary.totalCollected - summary.totalExpenses;
        const Kpi = ({ icon: Icon, label, value, hint, tone = 'text-primary' }: any) => (
          <Card className="min-w-0">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Icon className={`h-4 w-4 shrink-0 ${tone}`} />
                <p className="text-xs font-medium truncate">{label}</p>
              </div>
              <p className={`mt-2 text-xl font-bold tabular-nums truncate ${tone === 'text-destructive' ? 'text-destructive' : 'text-foreground'}`} title={String(value)}>{value}</p>
              {hint && <p className="text-[11px] text-muted-foreground truncate">{hint}</p>}
            </CardContent>
          </Card>
        );
        return (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-2">Revenue</h3>
              <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
                <Kpi icon={DollarSign} label="Total billed" value={inr(summary.totalRevenue)} hint="Excl. cancelled/refunded" />
                <Kpi icon={DollarSign} label="Collected" value={inr(summary.totalCollected)} hint={`${collPct.toFixed(1)}% of billed`} />
                <Kpi icon={DollarSign} label="Outstanding" value={inr(summary.outstandingAmount)} hint="Billed minus collected" tone="text-destructive" />
                <Kpi icon={TrendingUp} label="Net cash" value={inr(net)} hint="Collected minus expenses" tone={net < 0 ? 'text-destructive' : 'text-primary'} />
              </div>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-2">Operations & costs</h3>
              <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
                <Kpi icon={Users} label="Total patients" value={summary.totalPatients} hint="Unique in range" />
                <Kpi icon={TrendingUp} label="Avg patients/day" value={summary.averagePerDay.toFixed(1)} />
                <Kpi icon={Calendar} label="Procedures done" value={summary.totalProcedures} hint="Completed sessions & procedure visits" />
                <Kpi icon={Package} label="Package visits" value={summary.packageVisits} hint="Covered by a package" />
                <Kpi icon={DollarSign} label="Expenses" value={inr(summary.totalExpenses)} hint="From expense entries" tone="text-destructive" />
              </div>
            </div>
          </div>
        );
      })()}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="daily">
            <Calendar className="h-4 w-4 mr-2" />
            Daily Report
          </TabsTrigger>
          <TabsTrigger value="doctors">
            <Users className="h-4 w-4 mr-2" />
            Doctor Performance
          </TabsTrigger>
          <TabsTrigger value="services">
            <BarChart3 className="h-4 w-4 mr-2" />
            Services
          </TabsTrigger>
          <TabsTrigger value="inventory">
            <Package className="h-4 w-4 mr-2" />
            Inventory Usage
          </TabsTrigger>
        </TabsList>

        <TabsContent value="daily" className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => exportToCSV(dailyStats, 'daily_report')}>
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Patients</TableHead>
                  <TableHead className="text-right">New</TableHead>
                  <TableHead className="text-right">Procedures</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Voucher ₹</TableHead>
                  <TableHead className="text-right">Wallet ₹</TableHead>
                  <TableHead className="text-right">Membership ₹</TableHead>
                  <TableHead className="text-right">Loyalty Pts</TableHead>
                  <TableHead className="text-right">Refund ₹</TableHead>
                  <TableHead className="text-right font-semibold">Total Redeemed ₹</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dailyStats.map(day => (
                  <TableRow
                    key={day.date}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => drill.open({
                      kind: 'appointments',
                      title: `Appointments on ${format(new Date(day.date), 'dd MMM yyyy')}`,
                      filters: { clinicId: clinic!.id, branchId: selectedBranchId || undefined, date: day.date },
                    })}
                  >
                    <TableCell>{format(new Date(day.date), 'dd MMM yyyy')}</TableCell>
                    <TableCell className="text-right">{day.patients}</TableCell>
                    <TableCell className="text-right">{day.newPatients}</TableCell>
                    <TableCell className="text-right">{day.procedures}</TableCell>
                    <TableCell className="text-right">₹{day.revenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                    <TableCell className="text-right">{day.voucherRedeemed ? `₹${day.voucherRedeemed.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '—'}</TableCell>
                    <TableCell className="text-right">{day.walletRedeemed ? `₹${day.walletRedeemed.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '—'}</TableCell>
                    <TableCell className="text-right">{day.membershipRedeemed ? `₹${day.membershipRedeemed.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '—'}</TableCell>
                    <TableCell className="text-right">{day.loyaltyPointsRedeemed || '—'}</TableCell>
                    <TableCell className="text-right">{day.refundAmount ? `₹${day.refundAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '—'}</TableCell>
                    <TableCell className="text-right font-semibold text-scoring-average">{day.totalRedeemed ? `₹${day.totalRedeemed.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '—'}</TableCell>
                  </TableRow>
                ))}
                {dailyStats.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">
                      No data for selected period
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>

            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="doctors" className="space-y-4">
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => exportToCSV(doctorPerformance, 'doctor_performance')}>
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Doctor</TableHead>
                  <TableHead className="text-right">Patients Seen</TableHead>
                  <TableHead className="text-right">Procedures Done</TableHead>
                  <TableHead className="text-right">Revenue Generated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {doctorPerformance.map(doc => (
                  <TableRow
                    key={doc.doctor_id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => drill.open({
                      kind: 'appointments',
                      title: `Appointments — ${doc.doctor_name}`,
                      filters: { clinicId: clinic!.id, branchId: selectedBranchId || undefined, doctorId: doc.doctor_id, dateFrom: dateRange.from, dateTo: dateRange.to },
                    })}
                  >
                    <TableCell className="font-medium">{doc.doctor_name}</TableCell>
                    <TableCell className="text-right">{doc.patients_seen}</TableCell>
                    <TableCell className="text-right">{doc.procedures_done}</TableCell>
                    <TableCell className="text-right">₹{doc.revenue_generated.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</TableCell>
                  </TableRow>
                ))}
                {doctorPerformance.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                      No data for selected period
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="services" className="space-y-4">
          {clinic?.id && (
            <MISServicesTab 
              clinicId={clinic.id} 
              dateFrom={dateRange.from} 
              dateTo={dateRange.to}
              branchId={selectedBranchId || undefined}
            />
          )}
        </TabsContent>

        <TabsContent value="inventory" className="space-y-4">
          {clinic?.id && (
            <MISInventoryTab 
              clinicId={clinic.id} 
              dateFrom={dateRange.from} 
              dateTo={dateRange.to}
              branchId={selectedBranchId || undefined}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
