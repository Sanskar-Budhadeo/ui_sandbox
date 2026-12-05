import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Download, Users, TrendingUp, TrendingDown, RefreshCw, UserCheck, UserX } from 'lucide-react';
import { format, subMonths, differenceInDays, startOfMonth, endOfMonth } from 'date-fns';
import { MetricCard } from '@/shared/components/metrics';
import { AnalyticsChart } from '@/shared/components/metrics';
import { Badge } from '@/components/ui/badge';

interface RetentionMetrics {
  totalPatients: number;
  newPatients: number;
  repeatPatients: number;
  retentionRate: number;
  churnedPatients: number;
  avgDaysBetweenVisits: number;
  avgVisitsPerPatient: number;
}

interface MonthlyRetention {
  month: string;
  newPatients: number;
  repeatPatients: number;
  retention: number;
}

export default function PatientRetentionReport() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    from: format(subMonths(new Date(), 6), 'yyyy-MM-dd'),
    to: format(new Date(), 'yyyy-MM-dd')
  });
  const [metrics, setMetrics] = useState<RetentionMetrics>({
    totalPatients: 0,
    newPatients: 0,
    repeatPatients: 0,
    retentionRate: 0,
    churnedPatients: 0,
    avgDaysBetweenVisits: 0,
    avgVisitsPerPatient: 0
  });
  const [monthlyData, setMonthlyData] = useState<MonthlyRetention[]>([]);
  const [churnRiskPatients, setChurnRiskPatients] = useState<any[]>([]);

  useEffect(() => {
    if (clinicId) {
      fetchRetentionData();
    }
  }, [clinicId, selectedBranchId, dateRange]);

  const fetchRetentionData = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      // Computed in the database from calendar visits (get_clinic_retention_report).
      const { data, error } = await (supabase.rpc as any)('get_clinic_retention_report', {
        p_clinic_id: clinicId, p_branch_id: selectedBranchId || null, p_from: dateRange.from, p_to: dateRange.to,
      });
      if (error) throw error;
      const m = (data as any)?.metrics || {};
      setMetrics({
        totalPatients: Number(m.totalPatients) || 0,
        newPatients: Number(m.newPatients) || 0,
        repeatPatients: Number(m.repeatPatients) || 0,
        retentionRate: Number(m.retentionRate) || 0,
        churnedPatients: Number(m.churnedPatients) || 0,
        avgDaysBetweenVisits: Number(m.avgDaysBetweenVisits) || 0,
        avgVisitsPerPatient: Number(m.avgVisitsPerPatient) || 0,
      });
      setMonthlyData(((data as any)?.monthly || []) as MonthlyRetention[]);
      setChurnRiskPatients((data as any)?.churnRisk || []);
    } catch (error) {
      console.error('Error fetching retention data:', error);
    } finally {
      setLoading(false);
    }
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
        <p className="text-muted-foreground">Analyze patient loyalty and churn patterns</p>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Label className="text-xs">From</Label>
            <Input
              type="date"
              value={dateRange.from}
              onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
              className="w-36"
            />
          </div>
          <div className="flex items-center gap-2">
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

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Patients"
          value={metrics.totalPatients}
          icon={Users}
        />
        <MetricCard
          title="New Patients"
          value={metrics.newPatients}
          icon={UserCheck}
          description={`${Math.round((metrics.newPatients / Math.max(metrics.totalPatients, 1)) * 100)}% of total`}
        />
        <MetricCard
          title="Repeat Patients"
          value={metrics.repeatPatients}
          icon={RefreshCw}
          description={`${metrics.retentionRate}% retention rate`}
        />
        <MetricCard
          title="At-Risk (90+ days)"
          value={metrics.churnedPatients}
          icon={UserX}
          description="Not visited in 90+ days"
        />
      </div>

      {/* Additional Metrics */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <TrendingUp className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Retention Rate</p>
                <p className="text-2xl font-bold">{metrics.retentionRate}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <RefreshCw className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Avg Days Between Visits</p>
                <p className="text-2xl font-bold">{metrics.avgDaysBetweenVisits} days</p>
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
                <p className="text-sm text-muted-foreground">Avg Visits Per Patient</p>
                <p className="text-2xl font-bold">{metrics.avgVisitsPerPatient}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Trend Chart */}
      {monthlyData.length > 0 && (
        <AnalyticsChart
          title="Monthly Retention Trend"
          description="New vs repeat patients by month"
          data={monthlyData}
          type="bar"
          xAxisKey="month"
          dataKeys={[
            { key: 'newPatients', color: '#3b82f6', name: 'New Patients' },
            { key: 'repeatPatients', color: '#10b981', name: 'Repeat Patients' }
          ]}
        />
      )}

      {/* Churn Risk Patients */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingDown className="h-5 w-5 text-scoring-poor" />
            Churn Risk Patients
          </CardTitle>
          <CardDescription>Patients not seen in 90+ days who had multiple previous visits</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-3">Patient</th>
                  <th className="text-left py-2 px-3">Phone</th>
                  <th className="text-center py-2 px-3">Total Visits</th>
                  <th className="text-left py-2 px-3">Last Visit</th>
                  <th className="text-center py-2 px-3">Days Since</th>
                </tr>
              </thead>
              <tbody>
                {churnRiskPatients.map((patient, idx) => (
                  <tr key={idx} className="border-b hover:bg-muted/50">
                    <td className="py-2 px-3 font-medium">{patient.name}</td>
                    <td className="py-2 px-3">{patient.phone}</td>
                    <td className="py-2 px-3 text-center">{patient.totalVisits}</td>
                    <td className="py-2 px-3">{patient.lastVisit}</td>
                    <td className="py-2 px-3 text-center">
                      <Badge variant={patient.daysSinceLastVisit > 180 ? 'destructive' : 'secondary'}>
                        {patient.daysSinceLastVisit} days
                      </Badge>
                    </td>
                  </tr>
                ))}
                {churnRiskPatients.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-muted-foreground">
                      No at-risk patients found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
