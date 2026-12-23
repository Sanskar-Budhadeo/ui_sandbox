import { lazy, Suspense, useState } from 'react';
import { TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';

import { StickyHubTabs, HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';
import { BranchSelect } from '@/clinic-admin/components/BranchSelect';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { DrillDownProvider } from '@/clinic-admin/components/reports/DrillDownProvider';
import { CompareProvider } from '@/clinic-admin/components/CompareToggle';
import { AnomalyBell } from '@/clinic-admin/components/AnomalyBell';
import { ReportCatalogue, type CatalogueEntry } from '@/clinic-admin/components/reports/ReportCatalogue';
import { ModernReportsHubView } from '@/clinic-admin/components/reports/ModernReportsHubView';
import { useClinicReportsViewMode } from '@/clinic-admin/hooks/useClinicReportsViewMode';

import {
  BarChart3, Calendar, TrendingUp, Globe, Activity, Calculator, Package,
  DollarSign, CreditCard, Ticket, Clock, Users, Heart,
  Stethoscope, AlertTriangle, ShoppingCart, ArrowLeftRight,
  FolderTree, Building2, Trophy, MessageSquare, UserCheck, LineChart, Award,
  CalendarDays, Receipt, Wallet, Crown, Briefcase, ShieldCheck, Search, UserX, Sparkles,
} from 'lucide-react';

// Executive
const CEODashboard = lazy(() => import('./CEODashboard'));
const CFODashboard = lazy(() => import('./CFODashboard'));
const ClinicalQualityDashboard = lazy(() => import('./ClinicalQualityDashboard'));
const PatientEconomicsDashboard = lazy(() => import('./PatientEconomicsDashboard'));
const PackageLiabilityDashboard = lazy(() => import('./PackageLiabilityDashboard'));

// Financial
const MISReports = lazy(() => import('./MISReports'));
const GSTReports = lazy(() => import('./GSTReports'));
const BranchPLReport = lazy(() => import('./BranchPLReport'));
const TaxSummaryReport = lazy(() => import('./TaxSummaryReport'));
const ARAgingReport = lazy(() => import('./ARAgingReport'));
const PaymentMethodReport = lazy(() => import('./PaymentMethodReport'));
const AverageTicketSizeReport = lazy(() => import('./AverageTicketSizeReport'));
// Clinical
const TreatmentCompletionReport = lazy(() => import('./TreatmentCompletionReport'));
const ComplicationRateReport = lazy(() => import('./ComplicationRateReport'));
const TreatmentSuccessReport = lazy(() => import('./TreatmentSuccessReport'));
const ClinicalOutcomesDashboard = lazy(() => import('./ClinicalOutcomesDashboard'));
const ProcedureDurationReport = lazy(() => import('./ProcedureDurationReport'));
// Operational
const AppointmentReports = lazy(() => import('./AppointmentReports').then(m => ({ default: m.AppointmentReports })));
const NoShowReport = lazy(() => import('./NoShowReport'));
const StaffProductivityReport = lazy(() => import('./StaffProductivityReport'));
const ResourceUtilization = lazy(() => import('./ResourceUtilization'));
const PeakHoursHeatmap = lazy(() => import('./PeakHoursHeatmap'));
const PatientRetentionReport = lazy(() => import('./PatientRetentionReport'));
const LeadConversionReport = lazy(() => import('./LeadConversionReport'));
// Inventory
const StockSummaryReport = lazy(() => import('./StockSummaryReport'));
const ConsumptionReport = lazy(() => import('./ConsumptionReport'));
const COGSReport = lazy(() => import('./COGSReport'));
const StockAgingReport = lazy(() => import('./StockAgingReport'));
const InventoryExpiryReport = lazy(() => import('./InventoryExpiryReport'));
const InventoryValuationReport = lazy(() => import('./InventoryValuationReport'));
const InventoryProfitabilityReport = lazy(() => import('./InventoryProfitabilityReport'));
const PurchaseReport = lazy(() => import('./PurchaseReport'));
const WastageReport = lazy(() => import('./WastageReport'));
const StockTransferReport = lazy(() => import('./StockTransferReport'));
const CategoryPerformanceReport = lazy(() => import('./CategoryPerformanceReport'));
const VendorPerformanceReport = lazy(() => import('./VendorPerformanceReport'));
const ProcedureCostingReport = lazy(() => import('./ProcedureCostingReport'));
// Multi-Branch
const MultiBranchDashboard = lazy(() => import('./MultiBranchDashboard'));
const BranchComparisonReport = lazy(() => import('./BranchComparisonReport'));
const BranchRankingDashboard = lazy(() => import('./BranchRankingDashboard'));
// DINGG-style additions
const SalesSummaryReport = lazy(() => import('./SalesSummaryReport'));
const ProductSalesReport = lazy(() => import('./ProductSalesReport'));
const SalesTrendReport = lazy(() => import('./SalesTrendReport'));
const MembershipSalesReport = lazy(() => import('./MembershipSalesReport'));
const PackageSalesReport = lazy(() => import('./PackageSalesReport'));
const SmsLogReport = lazy(() => import('./SmsLogReport'));
const AttendanceReport = lazy(() => import('./AttendanceReport'));
const DailySalesReport = lazy(() => import('./DailySalesReport'));
const ServiceSalesReport = lazy(() => import('./ServiceSalesReport'));
const ExpenseReport = lazy(() => import('./ExpenseReport'));
const CustomerLedgerReport = lazy(() => import('./CustomerLedgerReport'));
const VoucherSalesReport = lazy(() => import('./VoucherSalesReport'));
const FeedbackAnalyticsReport = lazy(() => import('./FeedbackAnalyticsReport'));
const PrepaidSalesReport = lazy(() => import('./PrepaidSalesReport'));

/**
 * Reports grouped the way a clinic thinks about them: Overview, Money,
 * Patients, Treatments, Stock, Team. Every report is still here — only the
 * grouping and labels changed.
 */
const tabGroups: HubTabGroup[] = [
  {
    group: 'Catalogue',
    tabs: [
      { value: 'catalogue', label: 'All reports', icon: Search },
    ],
  },
  {
    group: 'Overview',
    tabs: [
      { value: 'ceo', label: 'Business overview', icon: Crown },
      { value: 'cfo', label: 'Finance overview', icon: Briefcase },
      { value: 'quality', label: 'Clinical quality', icon: ShieldCheck },
      { value: 'economics', label: 'Patient value', icon: Heart },
      { value: 'multibranch', label: 'All branches', icon: Globe },
      { value: 'branchcomp', label: 'Branch comparison', icon: BarChart3 },
      { value: 'branchrank', label: 'Branch ranking', icon: Trophy },
    ],
  },

  {
    group: 'Money',
    tabs: [
      { value: 'daily-sales', label: 'Daily sales', icon: CalendarDays },
      { value: 'sales-summary', label: 'Sales summary', icon: DollarSign },
      { value: 'sales-trend', label: 'Sales trend', icon: LineChart },
      { value: 'mis', label: 'MIS', icon: BarChart3 },
      { value: 'gst', label: 'GST', icon: TrendingUp },
      { value: 'tax', label: 'Tax summary', icon: DollarSign },
      { value: 'branchpl', label: 'Branch P&L', icon: TrendingUp },
      { value: 'araging', label: 'Money owed to us', icon: CreditCard },
      { value: 'payment', label: 'Payment methods', icon: Ticket },
      { value: 'avgticket', label: 'Average bill value', icon: Calculator },
      { value: 'expense-report', label: 'Expenses', icon: Receipt },
      { value: 'customer-ledger', label: 'Patient ledger', icon: Users },
      { value: 'liability', label: 'Unused package value', icon: Wallet },
      { value: 'prepaid-sales', label: 'Wallet / prepaid', icon: Wallet },
      { value: 'voucher-sales', label: 'Vouchers', icon: Ticket },
    ],
  },
  {
    group: 'Patients',
    tabs: [
      { value: 'appointments', label: 'Appointments', icon: Calendar },
      { value: 'noshow', label: 'No-Show Report', icon: UserX },
      { value: 'retention', label: 'Repeat visits', icon: Heart },
      { value: 'leadconv', label: 'Enquiry to patient', icon: TrendingUp },
      { value: 'feedback', label: 'Feedback & NPS', icon: MessageSquare },
      { value: 'sms-log', label: 'SMS / WhatsApp log', icon: MessageSquare },
      { value: 'peak', label: 'Busiest hours', icon: Clock },
      { value: 'membership-sales', label: 'Memberships sold', icon: Award },
      { value: 'package-sales', label: 'Packages sold', icon: Package },
    ],
  },
  {
    group: 'Treatments',
    tabs: [
      { value: 'service-sales', label: 'Treatments billed', icon: Stethoscope },
      { value: 'treatcomp', label: 'Treatments completed', icon: Heart },
      { value: 'treatsuccess', label: 'Treatment success', icon: Stethoscope },
      { value: 'outcomes', label: 'Clinical outcomes', icon: Activity },
      { value: 'complication', label: 'Complications', icon: AlertTriangle },
      { value: 'procduration', label: 'Time per procedure', icon: Clock },
      { value: 'proccosting', label: 'Procedure cost', icon: Calculator },
    ],
  },
  {
    group: 'Stock',
    tabs: [
      { value: 'stock', label: 'Stock on hand', icon: Package },
      { value: 'product-sales', label: 'Products sold', icon: Package },
      { value: 'consumption', label: 'Consumption', icon: Activity },
      { value: 'expiry', label: 'Expiring soon', icon: AlertTriangle },
      { value: 'stockaging', label: 'Slow-moving stock', icon: Clock },
      { value: 'valuation', label: 'Stock value', icon: DollarSign },
      { value: 'cogs', label: 'Cost of goods', icon: Calculator },
      { value: 'profitability', label: 'Product profit', icon: TrendingUp },
      { value: 'purchase', label: 'Purchases', icon: ShoppingCart },
      { value: 'wastage', label: 'Wastage', icon: AlertTriangle },
      { value: 'transfers', label: 'Branch transfers', icon: ArrowLeftRight },
      { value: 'catperf', label: 'Category performance', icon: FolderTree },
      { value: 'vendorperf', label: 'Vendor performance', icon: Building2 },
    ],
  },
  {
    group: 'Team',
    tabs: [
      { value: 'staff', label: 'Staff productivity', icon: TrendingUp },
      { value: 'attendance', label: 'Attendance', icon: UserCheck },
      { value: 'resource', label: 'Room & machine use', icon: Users },
    ],
  },
];



const TabFallback = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-pulse text-muted-foreground text-sm">Loading…</div>
  </div>
);

const FAVOURITES_KEY = 'clinicAdminReportFavourites';
const RECENTS_KEY = 'clinicAdminReportRecents';

const readList = (key: string): string[] => {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
};

const writeList = (key: string, value: string[]) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — favourites are a convenience only */
  }
};

/** Flat catalogue of every report, excluding the catalogue screen itself. */
const catalogueEntries: CatalogueEntry[] = tabGroups
  .filter((g) => g.group !== 'Catalogue')
  .flatMap((g) => g.tabs.map((t) => ({ value: t.value, label: t.label, group: g.group, icon: t.icon })));

export default function UnifiedReportsHub() {
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const { isModern, setViewMode } = useClinicReportsViewMode();
  const [activeGroup, setActiveGroup] = useState('Catalogue');
  const [activeTab, setActiveTab] = useState('catalogue');
  const [finderOpen, setFinderOpen] = useState(false);
  const [favourites, setFavourites] = useState<string[]>(() => readList(FAVOURITES_KEY));
  const [recents, setRecents] = useState<string[]>(() => readList(RECENTS_KEY));

  const handleGroupChange = (group: string) => {
    setActiveGroup(group);
    const firstTab = tabGroups.find(g => g.group === group)?.tabs[0];
    if (firstTab) setActiveTab(firstTab.value);
  };

  const rememberRecent = (value: string) => {
    if (value === 'catalogue') return;
    setRecents((prev) => {
      const next = [value, ...prev.filter((v) => v !== value)].slice(0, 6);
      writeList(RECENTS_KEY, next);
      return next;
    });
  };

  const toggleFavourite = (value: string) => {
    setFavourites((prev) => {
      const next = prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value];
      writeList(FAVOURITES_KEY, next);
      return next;
    });
  };

  /** Jump straight to any report by name, without hunting through groups. */
  const openReport = (value: string) => {
    const owner = tabGroups.find((g) => g.tabs.some((t) => t.value === value));
    if (owner) setActiveGroup(owner.group);
    setActiveTab(value);
    rememberRecent(value);
    setFinderOpen(false);
  };

  const reportTabsContent = (
    <Suspense fallback={<TabFallback />}>

        <TabsContent value="ceo" className="mt-0"><CEODashboard /></TabsContent>
        <TabsContent value="cfo" className="mt-0"><CFODashboard /></TabsContent>
        <TabsContent value="quality" className="mt-0"><ClinicalQualityDashboard /></TabsContent>
        <TabsContent value="economics" className="mt-0"><PatientEconomicsDashboard /></TabsContent>
        <TabsContent value="liability" className="mt-0"><PackageLiabilityDashboard /></TabsContent>
        {/* Financial */}
        <TabsContent value="mis" className="mt-0"><MISReports /></TabsContent>
        <TabsContent value="gst" className="mt-0"><GSTReports /></TabsContent>
        <TabsContent value="branchpl" className="mt-0"><BranchPLReport /></TabsContent>
        <TabsContent value="tax" className="mt-0"><TaxSummaryReport /></TabsContent>
        <TabsContent value="araging" className="mt-0"><ARAgingReport /></TabsContent>
        <TabsContent value="payment" className="mt-0"><PaymentMethodReport /></TabsContent>
        <TabsContent value="avgticket" className="mt-0"><AverageTicketSizeReport /></TabsContent>
        {/* Clinical */}
        <TabsContent value="treatcomp" className="mt-0"><TreatmentCompletionReport /></TabsContent>
        <TabsContent value="complication" className="mt-0"><ComplicationRateReport /></TabsContent>
        <TabsContent value="treatsuccess" className="mt-0"><TreatmentSuccessReport /></TabsContent>
        <TabsContent value="outcomes" className="mt-0"><ClinicalOutcomesDashboard /></TabsContent>
        <TabsContent value="procduration" className="mt-0"><ProcedureDurationReport /></TabsContent>
        {/* Operational */}
        <TabsContent value="appointments" className="mt-0"><div className="space-y-6"><AppointmentReports /><NoShowReport /></div></TabsContent>
        <TabsContent value="noshow" className="mt-0"><NoShowReport /></TabsContent>
        <TabsContent value="staff" className="mt-0"><StaffProductivityReport /></TabsContent>
        <TabsContent value="resource" className="mt-0"><ResourceUtilization /></TabsContent>
        <TabsContent value="peak" className="mt-0"><PeakHoursHeatmap /></TabsContent>
        <TabsContent value="retention" className="mt-0"><PatientRetentionReport /></TabsContent>
        <TabsContent value="leadconv" className="mt-0"><LeadConversionReport /></TabsContent>
        {/* Inventory */}
        <TabsContent value="stock" className="mt-0"><StockSummaryReport /></TabsContent>
        <TabsContent value="consumption" className="mt-0"><ConsumptionReport /></TabsContent>
        <TabsContent value="cogs" className="mt-0"><COGSReport /></TabsContent>
        <TabsContent value="stockaging" className="mt-0"><StockAgingReport /></TabsContent>
        <TabsContent value="expiry" className="mt-0"><InventoryExpiryReport /></TabsContent>
        <TabsContent value="valuation" className="mt-0"><InventoryValuationReport /></TabsContent>
        <TabsContent value="profitability" className="mt-0"><InventoryProfitabilityReport /></TabsContent>
        <TabsContent value="purchase" className="mt-0"><PurchaseReport /></TabsContent>
        <TabsContent value="wastage" className="mt-0"><WastageReport /></TabsContent>
        <TabsContent value="transfers" className="mt-0"><StockTransferReport /></TabsContent>
        <TabsContent value="catperf" className="mt-0"><CategoryPerformanceReport /></TabsContent>
        <TabsContent value="vendorperf" className="mt-0"><VendorPerformanceReport /></TabsContent>
        <TabsContent value="proccosting" className="mt-0"><ProcedureCostingReport /></TabsContent>
        {/* Sales & Comms */}
        <TabsContent value="daily-sales" className="mt-0"><DailySalesReport /></TabsContent>
        <TabsContent value="sales-summary" className="mt-0"><SalesSummaryReport /></TabsContent>
        <TabsContent value="sales-trend" className="mt-0"><SalesTrendReport /></TabsContent>
        <TabsContent value="service-sales" className="mt-0"><ServiceSalesReport /></TabsContent>
        <TabsContent value="product-sales" className="mt-0"><ProductSalesReport /></TabsContent>
        <TabsContent value="membership-sales" className="mt-0"><MembershipSalesReport /></TabsContent>
        <TabsContent value="package-sales" className="mt-0"><PackageSalesReport /></TabsContent>
        <TabsContent value="voucher-sales" className="mt-0"><VoucherSalesReport /></TabsContent>
        <TabsContent value="prepaid-sales" className="mt-0"><PrepaidSalesReport /></TabsContent>
        <TabsContent value="customer-ledger" className="mt-0"><CustomerLedgerReport /></TabsContent>
        <TabsContent value="expense-report" className="mt-0"><ExpenseReport /></TabsContent>
        <TabsContent value="feedback" className="mt-0"><FeedbackAnalyticsReport /></TabsContent>
        <TabsContent value="sms-log" className="mt-0"><SmsLogReport /></TabsContent>
        <TabsContent value="attendance" className="mt-0"><AttendanceReport /></TabsContent>
        {/* Multi-Branch */}
        <TabsContent value="multibranch" className="mt-0"><MultiBranchDashboard /></TabsContent>
        <TabsContent value="branchcomp" className="mt-0"><BranchComparisonReport /></TabsContent>
        <TabsContent value="branchrank" className="mt-0"><BranchRankingDashboard /></TabsContent>
      </Suspense>
  );

  return (
    <DrillDownProvider>
    <CompareProvider>
    {isModern ? (
      <ModernReportsHubView
        tabGroups={tabGroups}
        entries={catalogueEntries}
        activeGroup={activeGroup}
        activeTab={activeTab}
        favourites={favourites}
        recents={recents}
        onOpenReport={openReport}
        onSelectCatalogue={() => {
          setActiveGroup('Catalogue');
          setActiveTab('catalogue');
        }}
        onToggleFavourite={toggleFavourite}
        onSwitchToClassic={() => setViewMode('classic')}
        headerRight={
          <>
            <AnomalyBell />
            <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          </>
        }
      >
        {reportTabsContent}
      </ModernReportsHubView>
    ) : (
      <StickyHubTabs
        title="Reports"
        tabs={tabGroups}
        activeTab={activeTab}
        onTabChange={(value) => { setActiveTab(value); rememberRecent(value); }}
        activeGroup={activeGroup}
        onGroupChange={handleGroupChange}
        headerRight={
          <div className="flex items-center gap-2">
            <Popover open={finderOpen} onOpenChange={setFinderOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
                  <Search className="h-3.5 w-3.5" />
                  Find a report
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <Command>
                  <CommandInput placeholder="Search reports…" />
                  <CommandList>
                    <CommandEmpty>No report matches.</CommandEmpty>
                    {tabGroups.map((g) => (
                      <CommandGroup key={g.group} heading={g.group}>
                        {g.tabs.map((t) => (
                          <CommandItem
                            key={t.value}
                            value={`${t.label} ${g.group}`}
                            onSelect={() => openReport(t.value)}
                          >
                            {t.label}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    ))}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            <AnomalyBell />
            <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setViewMode('modern')}
              className="h-9 px-2.5 text-xs gap-1.5"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Switch to Optimized View
            </Button>
          </div>
        }
      >
        <TabsContent value="catalogue" className="mt-0">
          <ReportCatalogue
            entries={catalogueEntries}
            favourites={favourites}
            recents={recents}
            onOpen={openReport}
            onToggleFavourite={toggleFavourite}
          />
        </TabsContent>
        {reportTabsContent}
      </StickyHubTabs>
    )}
    </CompareProvider>
    </DrillDownProvider>
  );
}

