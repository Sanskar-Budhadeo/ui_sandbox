import { lazy, Suspense, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { TabsContent } from '@/components/ui/tabs';
import { StickyHubTabs, HubTab } from '@/clinic-admin/components/StickyHubTabs';
import { Users, UserPlus, KeyRound, Stethoscope } from 'lucide-react';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';

const UnifiedUserManagement = lazy(() => import('./UnifiedUserManagement'));
const StaffOnboarding = lazy(() => import('./StaffOnboarding'));
const RoleAccessGuide = lazy(() => import('./RoleAccessGuide'));
const ClinicDoctorsTabWrapper = lazy(() => import('@/clinic-admin/components/ClinicDoctorsTab').then(m => ({ default: (props: any) => <m.ClinicDoctorsTab {...props} /> })));

const tabs: HubTab[] = [
  { value: 'users', label: 'Users & HR', icon: Users },
  { value: 'onboard', label: 'Onboard Staff', icon: UserPlus },
  { value: 'doctors', label: 'Doctors', icon: Stethoscope },
  { value: 'roles', label: 'Role Access', icon: KeyRound },
];

const TabFallback = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-pulse text-muted-foreground text-sm">Loading…</div>
  </div>
);

export default function UnifiedUsersHub() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'users';
  const [activeTab, setActiveTab] = useState(initialTab);
  const { clinicId } = useClinicAdminAuth();
  const navigate = useNavigate();

  return (
    <StickyHubTabs
      title="Users & HR Hub"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <Suspense fallback={<TabFallback />}>
        <TabsContent value="users" className="mt-0"><UnifiedUserManagement /></TabsContent>
        <TabsContent value="onboard" className="mt-0"><StaffOnboarding /></TabsContent>
        <TabsContent value="doctors" className="mt-0">
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                onClick={() => navigate('/clinic-admin/doctor-onboarding')}
                className="px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors flex items-center gap-2"
              >
                <Stethoscope className="h-4 w-4" />
                Onboard New Doctor
              </button>
            </div>
            {clinicId ? <ClinicDoctorsTabWrapper clinicId={clinicId} /> : <TabFallback />}
          </div>
        </TabsContent>
        <TabsContent value="roles" className="mt-0"><RoleAccessGuide /></TabsContent>
      </Suspense>
    </StickyHubTabs>
  );
}
