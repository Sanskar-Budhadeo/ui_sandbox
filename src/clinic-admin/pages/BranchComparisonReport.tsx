import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { Download, Building2, TrendingUp, TrendingDown, Users, DollarSign, Calendar } from 'lucide-react';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { AnalyticsChart } from '@/shared/components/metrics';

interface BranchMetrics {
  branch_id: string;
  branch_name: string;
  branch_code: string;
  patients: number;
  revenue: number;
  procedures: number;
  avgRevenuePerPatient: number;
  avgPatientsPerDay: number;
}

export default function BranchComparisonReport() {
  const { clinicId } = useClinicAdminAuth();
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    from: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    to: format(endOfMonth(new Date()), 'yyyy-MM-dd')
  });
  const [branchMetrics, setBranchMetrics] = useState<BranchMetrics[]>([]);
  const [totals, setTotals] = useState({ patients: 0, revenue: 0, procedures: 0 });

  useEffect(() => {
    if (clinicId) {
      fetchBranchComparison();
    }
  }, [clinicId, dateRange]);

  const fetchBranchComparison = async () => {
    if (!clinicId) return;
    setLoading(true);

    try {
      // Fetch all branches
      const { data: branches } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);

      if (!branches?.length) {
        setBranchMetrics([]);
        setLoading(false);
        return;
      }

      // Fetch tokens grouped by branch
      const { data: tokens } = await supabase
        .from('clinic_tokens')
        .select('branch_id, patient_id, token_date')
        .eq('clinic_id', clinicId)
        .gte('token_date', dateRange.from)
        .lte('token_date', dateRange.to);

      // Fetch invoices grouped by branch
      const { data: invoices } = await supabase
        .from('invoices')
        .select('branch_id, total_amount')
        .eq('clinic_id', clinicId)
        .gte('invoice_date', dateRange.from)
        .lte('invoice_date', dateRange.to);

      // Fetch procedure sessions grouped by branch for accurate procedure counts
      const { data: procedureSessionsData } = await supabase
        .from('procedure_sessions')
        .select('branch_id')
        .eq('status', 'completed')
        .gte('scheduled_date', dateRange.from)
        .lte('scheduled_date', dateRange.to);

      // Count procedures by branch
      const proceduresByBranch = new Map<string, number>();
      procedureSessionsData?.forEach((ps: any) => {
        if (ps.branch_id) {
          proceduresByBranch.set(
            ps.branch_id, 
            (proceduresByBranch.get(ps.branch_id) || 0) + 1
          );
        }
      });

      // Calculate days in range
      const fromDate = new Date(dateRange.from);
      const toDate = new Date(dateRange.to);
      const daysInRange = Math.max(1, Math.ceil((toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24)) + 1);

      // Aggregate by branch
      const branchMap = new Map<string, BranchMetrics>();
      
      branches.forEach(b => {
        branchMap.set(b.id, {
          branch_id: b.id,
          branch_name: b.branch_name,
          branch_code: b.branch_code,
          patients: 0,
          revenue: 0,
          procedures: 0,
          avgRevenuePerPatient: 0,
          avgPatientsPerDay: 0
        });
      });

      // Count patients per branch
      tokens?.forEach(t => {
        if (t.branch_id && branchMap.has(t.branch_id)) {
          branchMap.get(t.branch_id)!.patients++;
        }
      });

      // Sum revenue per branch
      invoices?.forEach(inv => {
        if (inv.branch_id && branchMap.has(inv.branch_id)) {
          branchMap.get(inv.branch_id)!.revenue += inv.total_amount || 0;
        }
      });

      // Count procedures per branch from the map we built
      proceduresByBranch.forEach((count, branchId) => {
        if (branchMap.has(branchId)) {
          branchMap.get(branchId)!.procedures = count;
        }
      });

      // Calculate averages and totals
      let totalPatients = 0, totalRevenue = 0, totalProcedures = 0;
      
      branchMap.forEach(b => {
        b.avgRevenuePerPatient = b.patients > 0 ? Math.round(b.revenue / b.patients) : 0;
        b.avgPatientsPerDay = Math.round((b.patients / daysInRange) * 10) / 10;
        totalPatients += b.patients;
        totalRevenue += b.revenue;
        totalProcedures += b.procedures;
      });

      setTotals({ patients: totalPatients, revenue: totalRevenue, procedures: totalProcedures });
      setBranchMetrics(Array.from(branchMap.values()).sort((a, b) => b.revenue - a.revenue));

    } catch (error) {
      console.error('Error fetching branch comparison:', error);
    } finally {
      setLoading(false);
    }
  };

  const getPerformanceBadge = (value: number, total: number) => {
    if (total === 0) return null;
    const percentage = (value / total) * 100;
    if (percentage >= 30) return <Badge className="bg-scoring-good/10 text-scoring-good border-scoring-good">Top</Badge>;
    if (percentage >= 20) return <Badge variant="outline">Good</Badge>;
    return <Badge variant="secondary">Average</Badge>;
  };

  const exportToCSV = () => {
    if (!branchMetrics.length) return;
    const headers = ['Branch', 'Code', 'Patients', 'Revenue', 'Procedures', 'Avg Revenue/Patient', 'Avg Patients/Day'];
    const rows = branchMetrics.map(b => [
      b.branch_name, b.branch_code, b.patients, b.revenue, b.procedures, b.avgRevenuePerPatient, b.avgPatientsPerDay
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `branch_comparison_${format(new Date(), 'yyyy-MM-dd')}.csv`;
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
        <p className="text-muted-foreground">Compare performance across all branches</p>
        <Button variant="outline" onClick={exportToCSV}>
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Date Range */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex items-center gap-4">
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
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Building2 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Branches</p>
                <p className="text-2xl font-bold">{branchMetrics.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <Users className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Patients</p>
                <p className="text-2xl font-bold">{totals.patients.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <DollarSign className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Revenue</p>
                <p className="text-2xl font-bold">₹{totals.revenue.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Calendar className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Procedures</p>
                <p className="text-2xl font-bold">{totals.procedures.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Chart */}
      {branchMetrics.length > 0 && (
        <AnalyticsChart
          title="Revenue by Branch"
          description="Comparative revenue performance"
          data={branchMetrics.map(b => ({ name: b.branch_code, revenue: b.revenue, patients: b.patients }))}
          type="bar"
          xAxisKey="name"
          dataKeys={[
            { key: 'revenue', color: '#10b981', name: 'Revenue (₹)' }
          ]}
        />
      )}

      {/* Comparison Table */}
      <Card>
        <CardHeader>
          <CardTitle>Branch Performance Comparison</CardTitle>
          <CardDescription>Detailed metrics for each branch</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Branch</TableHead>
                <TableHead>Code</TableHead>
                <TableHead className="text-right">Patients</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
                <TableHead className="text-right">Procedures</TableHead>
                <TableHead className="text-right">Avg ₹/Patient</TableHead>
                <TableHead className="text-right">Patients/Day</TableHead>
                <TableHead>Performance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {branchMetrics.map((branch, idx) => (
                <TableRow key={branch.branch_id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      {idx === 0 && <TrendingUp className="h-4 w-4 text-scoring-good" />}
                      {idx === branchMetrics.length - 1 && branchMetrics.length > 1 && <TrendingDown className="h-4 w-4 text-scoring-poor" />}
                      {branch.branch_name}
                    </div>
                  </TableCell>
                  <TableCell><Badge variant="outline">{branch.branch_code}</Badge></TableCell>
                  <TableCell className="text-right">{branch.patients.toLocaleString()}</TableCell>
                  <TableCell className="text-right font-semibold">₹{branch.revenue.toLocaleString()}</TableCell>
                  <TableCell className="text-right">{branch.procedures}</TableCell>
                  <TableCell className="text-right">₹{branch.avgRevenuePerPatient.toLocaleString()}</TableCell>
                  <TableCell className="text-right">{branch.avgPatientsPerDay}</TableCell>
                  <TableCell>{getPerformanceBadge(branch.revenue, totals.revenue)}</TableCell>
                </TableRow>
              ))}
              {branchMetrics.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No branch data found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Patients Chart */}
      {branchMetrics.length > 0 && (
        <AnalyticsChart
          title="Patient Distribution"
          description="Patient count by branch"
          data={branchMetrics.map(b => ({ name: b.branch_code, patients: b.patients, procedures: b.procedures }))}
          type="bar"
          xAxisKey="name"
          dataKeys={[
            { key: 'patients', color: '#3b82f6', name: 'Patients' },
            { key: 'procedures', color: '#8b5cf6', name: 'Procedures' }
          ]}
        />
      )}
    </div>
  );
}
