import { lazy, Suspense, useState } from 'react';
import { TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { StickyHubTabs, HubTab, HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';
import { ModernPatientsHubView } from '@/clinic-admin/components/patients/ModernPatientsHubView';
import { useClinicPatientsViewMode } from '@/clinic-admin/hooks/useClinicPatientsViewMode';
import {
  Users,
  PieChart,
  LayoutDashboard,
  MessageSquare,
  GitMerge,
  Upload,
  FileText,
  ShieldCheck,
  History,
  Sparkles,
} from 'lucide-react';

const PatientRegistry = lazy(() => import('./PatientRegistry'));
const PatientDemographics = lazy(() => import('./PatientDemographics').then(m => ({ default: m.PatientDemographics })));
const PatientDashboard = lazy(() => import('./PatientDashboard'));
const PatientFeedbackManagement = lazy(() => import('./PatientFeedbackManagement'));
const MergePatients = lazy(() => import('./MergePatients'));
const PatientImportWizard = lazy(() => import('./PatientImportWizard'));
const HistoricalPrescriptionsImport = lazy(() => import('./HistoricalPrescriptionsImport'));
const PatientDataIntegrity = lazy(() => import('./PatientDataIntegrity'));
const HistoricalReconcileTab = lazy(() => import('./HistoricalReconcileTab'));

const tabGroups: HubTabGroup[] = [
  {
    group: 'Patients & Insights',
    tabs: [
      { value: 'registry', label: 'Patient Registry', icon: Users },
      { value: 'dashboard', label: 'Patient Dashboard', icon: LayoutDashboard },
      { value: 'demographics', label: 'Demographics', icon: PieChart },
      { value: 'feedback', label: 'Feedback', icon: MessageSquare },
    ],
  },
  {
    group: 'Import & Cleanup',
    tabs: [
      { value: 'import', label: 'Import Patients', icon: Upload },
      { value: 'merge', label: 'Merge Duplicates', icon: GitMerge },
      { value: 'data-integrity', label: 'Data Integrity', icon: ShieldCheck },
    ],
  },
  {
    group: 'Historical Docs',
    tabs: [
      { value: 'historical-rx', label: 'Historical Prescriptions', icon: FileText },
      { value: 'historical-reconcile', label: 'Historical Reconcile', icon: History },
    ],
  },
];

const flatTabs: HubTab[] = tabGroups.flatMap((g) => g.tabs);

const TabFallback = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-pulse text-muted-foreground text-sm">Loading…</div>
  </div>
);

export default function UnifiedPatientsHub() {
  const { isModern, setViewMode } = useClinicPatientsViewMode();
  const [activeGroup, setActiveGroup] = useState('Patients & Insights');
  const [activeTab, setActiveTab] = useState('registry');

  const handleSelectTab = (group: string, tab: string) => {
    setActiveGroup(group);
    setActiveTab(tab);
  };

  const patientTabsContent = (
    <Suspense fallback={<TabFallback />}>
      <TabsContent value="registry" className="mt-0"><PatientRegistry /></TabsContent>
      <TabsContent value="demographics" className="mt-0"><PatientDemographics /></TabsContent>
      <TabsContent value="dashboard" className="mt-0"><PatientDashboard /></TabsContent>
      <TabsContent value="feedback" className="mt-0"><PatientFeedbackManagement /></TabsContent>
      <TabsContent value="merge" className="mt-0"><MergePatients /></TabsContent>
      <TabsContent value="import" className="mt-0"><PatientImportWizard /></TabsContent>
      <TabsContent value="data-integrity" className="mt-0"><PatientDataIntegrity /></TabsContent>
      <TabsContent value="historical-rx" className="mt-0"><HistoricalPrescriptionsImport /></TabsContent>
      <TabsContent value="historical-reconcile" className="mt-0"><HistoricalReconcileTab /></TabsContent>
    </Suspense>
  );

  if (isModern) {
    return (
      <ModernPatientsHubView
        tabGroups={tabGroups}
        activeGroup={activeGroup}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onSwitchToClassic={() => setViewMode('classic')}
      >
        {patientTabsContent}
      </ModernPatientsHubView>
    );
  }

  return (
    <StickyHubTabs
      title="Patients Hub"
      tabs={flatTabs}
      activeTab={activeTab}
      onTabChange={(tab) => {
        const owner = tabGroups.find((g) => g.tabs.some((t) => t.value === tab));
        if (owner) setActiveGroup(owner.group);
        setActiveTab(tab);
      }}
      headerRight={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setViewMode('modern')}
          className="h-8 px-2.5 text-xs gap-1.5"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Switch to Optimized View
        </Button>
      }
    >
      {patientTabsContent}
    </StickyHubTabs>
  );
}
