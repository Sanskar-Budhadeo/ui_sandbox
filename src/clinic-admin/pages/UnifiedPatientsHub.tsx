import { lazy, Suspense, useState } from 'react';
import { TabsContent } from '@/components/ui/tabs';
import { StickyHubTabs, HubTab } from '@/clinic-admin/components/StickyHubTabs';
import { Users, PieChart, LayoutDashboard, MessageSquare, GitMerge, Upload, FileText, ShieldCheck, History } from 'lucide-react';

const PatientRegistry = lazy(() => import('./PatientRegistry'));
const PatientDemographics = lazy(() => import('./PatientDemographics').then(m => ({ default: m.PatientDemographics })));
const PatientDashboard = lazy(() => import('./PatientDashboard'));
const PatientFeedbackManagement = lazy(() => import('./PatientFeedbackManagement'));
const MergePatients = lazy(() => import('./MergePatients'));
const PatientImportWizard = lazy(() => import('./PatientImportWizard'));
const HistoricalPrescriptionsImport = lazy(() => import('./HistoricalPrescriptionsImport'));
const PatientDataIntegrity = lazy(() => import('./PatientDataIntegrity'));
const HistoricalReconcileTab = lazy(() => import('./HistoricalReconcileTab'));

const tabs: HubTab[] = [
  { value: 'registry', label: 'Patient Registry', icon: Users },
  { value: 'demographics', label: 'Demographics', icon: PieChart },
  { value: 'dashboard', label: 'Patient Dashboard', icon: LayoutDashboard },
  { value: 'feedback', label: 'Feedback', icon: MessageSquare },
  { value: 'merge', label: 'Merge Duplicates', icon: GitMerge },
  { value: 'import', label: 'Import Patients', icon: Upload },
  { value: 'data-integrity', label: 'Data Integrity', icon: ShieldCheck },
  { value: 'historical-rx', label: 'Historical Prescriptions', icon: FileText },
  { value: 'historical-reconcile', label: 'Historical Reconcile', icon: History },
];

const TabFallback = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-pulse text-muted-foreground text-sm">Loading…</div>
  </div>
);

export default function UnifiedPatientsHub() {
  const [activeTab, setActiveTab] = useState('registry');

  return (
    <StickyHubTabs
      title="Patients Hub"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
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
    </StickyHubTabs>
  );
}
