import { useClinic } from '@/hooks/useClinic';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Users, Activity, IndianRupee } from 'lucide-react';
import { DateRange } from 'react-day-picker';
import { startOfDay, endOfDay, subDays } from 'date-fns';
import { motion } from 'framer-motion';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useDoctorDashboardMetrics } from '@/hooks/useDoctorDashboardMetrics';
import { InteractiveStatCard } from './dashboard-widgets/InteractiveStatCard';
import { PremiumGreetingBanner } from '@/components/shared/PremiumGreetingBanner';
import { RevenueOverviewCard } from './dashboard-widgets/RevenueOverviewCard';
// TodayAtAGlance moved to /doctor/appointments
import { ActionItemsCard } from './dashboard-widgets/ActionItemsCard';
import { AnalyticsSnapshotCard } from './dashboard-widgets/AnalyticsSnapshotCard';
import { PatientMilestones } from './dashboard-widgets/PatientMilestones';
import { RevenueTrendChart } from './dashboard-widgets/RevenueTrendChart';
import { PatientFlowChart } from './dashboard-widgets/PatientFlowChart';
import { MonthlyComparisonChart } from './dashboard-widgets/MonthlyComparisonChart';
import { QuickActionFAB } from '@/doctor/components/QuickActionFAB';
import { DashboardDateFilter } from './dashboard-widgets/DashboardDateFilter';
import { RecentScansWidget } from './dashboard-widgets/RecentScansWidget';

interface EnhancedDashboardProps {
  selectedBranchId?: string;
}

const formatCurrency = (value: number): string => {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
  return `₹${value.toLocaleString('en-IN')}`;
};

const SectionHeader: React.FC<{ title: string; delay?: number }> = ({ title, delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, x: -10 }}
    animate={{ opacity: 1, x: 0 }}
    transition={{ delay }}
    className="flex items-center gap-3"
  >
    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h3>
    <div className="flex-1 h-px bg-gradient-to-r from-border/60 to-transparent" />
  </motion.div>
);

export const EnhancedDashboard = ({ selectedBranchId = 'all' }: EnhancedDashboardProps) => {
  const { clinic } = useClinic();
  const { user, doctorProfile } = useDoctorAuth();
  const navigate = useNavigate();

  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: startOfDay(subDays(new Date(), 29)),
    to: endOfDay(new Date()),
  });
  const [activePreset, setActivePreset] = useState('30d');

  const effectiveDateRange = dateRange?.from && dateRange?.to
    ? { from: dateRange.from, to: dateRange.to }
    : undefined;

  const { data: metrics, isLoading } = useDoctorDashboardMetrics(
    user?.id,
    selectedBranchId,
    effectiveDateRange,
    clinic?.id
  );

  const isToday = activePreset === 'today';

  const getStatLabel = (todayLabel: string, periodLabel: string) =>
    isToday ? todayLabel : periodLabel;

  const calculateChange = (current: number, previous: number) => {
    if (previous === 0) return current > 0 ? '+100%' : '0%';
    const change = ((current - previous) / previous) * 100;
    return change >= 0 ? `+${change.toFixed(0)}%` : `${change.toFixed(0)}%`;
  };

  const getChangeType = (current: number, previous: number): 'positive' | 'negative' | 'neutral' => {
    if (current > previous) return 'positive';
    if (current < previous) return 'negative';
    return 'neutral';
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-20 bg-muted rounded-2xl animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-32 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 h-56 bg-muted rounded-xl animate-pulse" />
          <div className="h-56 bg-muted rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  const sessionsChange = calculateChange(metrics?.todaysSessions || 0, metrics?.yesterdaySessions || 0);
  const sessionsChangeType = getChangeType(metrics?.todaysSessions || 0, metrics?.yesterdaySessions || 0);
  const revenueChange = calculateChange(metrics?.monthlyRevenue || 0, metrics?.lastMonthRevenue || 0);
  const revenueChangeType = getChangeType(metrics?.monthlyRevenue || 0, metrics?.lastMonthRevenue || 0);

  return (
    <div className="space-y-5 pb-20 md:pb-4 animate-fade-in tablet-safe-surface tab-container tab-dense">
      {/* Greeting Banner with inline Date Filter */}
      <PremiumGreetingBanner userName={user?.user_metadata?.full_name || 'Doctor'}>
        <DashboardDateFilter
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          activePreset={activePreset}
          onPresetChange={setActivePreset}
        />
      </PremiumGreetingBanner>

      {/* === TODAY SECTION === */}
      <SectionHeader title="Today" delay={0.05} />

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <InteractiveStatCard
          title={getStatLabel("Today's Sessions", "Sessions")}
          value={metrics?.todaysSessions || 0}
          sparklineData={metrics?.sparklineData?.sessions || [0,0,0,0,0,0,0]}
          trend={sessionsChange}
          trendType={sessionsChangeType}
          icon={Calendar}
          onClick={() => navigate('/doctor/sessions')}
          color="primary"
        />
        <InteractiveStatCard
          title="Active Patients"
          value={metrics?.activePatients || 0}
          sparklineData={metrics?.sparklineData?.sessions || [0,0,0,0,0,0,0]}
          icon={Users}
          onClick={() => navigate('/doctor/patients')}
          color="category-medicine"
        />
        <InteractiveStatCard
          title={getStatLabel("Procedures Today", "Procedures")}
          value={metrics?.todaysProcedures || 0}
          sparklineData={metrics?.sparklineData?.sessions || [0,0,0,0,0,0,0]}
          icon={Activity}
          onClick={() => navigate('/doctor/calendar')}
          color="category-cosmetic"
        />
        <InteractiveStatCard
          title={getStatLabel("Today's Revenue", "Revenue")}
          value={metrics?.todaysRevenue || 0}
          formattedValue={formatCurrency(metrics?.todaysRevenue || 0)}
          sparklineData={metrics?.sparklineData?.revenue || [0,0,0,0,0,0,0]}
          trend={revenueChange}
          trendType={revenueChangeType}
          icon={IndianRupee}
          onClick={() => navigate('/doctor/reports')}
          color="scoring-average"
        />
      </div>

      {/* Revenue (Today's schedule moved to /doctor/appointments) */}
      <div className="grid md:grid-cols-1 gap-4">
        <RevenueOverviewCard
          dailyRevenue={metrics?.dailyRevenue || []}
          collectionBreakdown={metrics?.collectionBreakdown || { paid: 0, pending: 0, overdue: 0 }}
          monthlyRevenue={metrics?.monthlyRevenue || 0}
          revenueChange={revenueChange}
          revenueChangeType={revenueChangeType}
        />
      </div>

      {/* === INSIGHTS SECTION === */}
      <SectionHeader title="Insights" delay={0.15} />

      {/* Action Items + Analytics Snapshot */}
      <div className="grid md:grid-cols-2 gap-4">
        <ActionItemsCard
          followUpsDue={metrics?.followUpsDue || 0}
          incompleteSessions={metrics?.incompleteSessions || 0}
          topSessionType={metrics?.topSessionType || 'N/A'}
          upcomingProcedures={metrics?.upcomingProcedures || []}
        />
        <AnalyticsSnapshotCard
          sessionTypeData={metrics?.sessionTypeDistribution || []}
          procedureStats={metrics?.procedureCompletionStats || { total: 0, completed: 0, inProgress: 0 }}
        />
      </div>

      {/* Milestones */}
      <PatientMilestones
        milestones={metrics?.milestones || []}
      />

      {/* Recent Scans + Charts */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <RecentScansWidget
          doctorId={user?.id}
          clinicId={clinic?.id}
          branchId={selectedBranchId}
        />
        <RevenueTrendChart data={metrics?.dailyRevenue || []} />
        <PatientFlowChart data={metrics?.weeklyHeatmap || []} />
      </div>

      <div className="grid md:grid-cols-1 gap-4">
        <MonthlyComparisonChart data={metrics?.monthlyComparison || []} />
      </div>

      <QuickActionFAB />
    </div>
  );
};
