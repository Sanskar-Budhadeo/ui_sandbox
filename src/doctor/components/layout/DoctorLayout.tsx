import { doctorClinicId } from '@/lib/doctorClinic';
import React, { createContext, useEffect, useMemo, useState } from 'react';
import { SidebarProvider } from '@/components/ui/sidebar';
import { DoctorSidebar } from './DoctorSidebar';
import { DoctorMobileNavigation } from './DoctorMobileNavigation';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { DoctorBreadcrumb } from './DoctorBreadcrumb';
import { BranchProvider, useBranchContext } from '@/contexts/BranchContext';
import { useTodayBranch } from '@/hooks/useTodayBranch';
import { VoiceControlProvider } from '@/doctor/contexts/VoiceControlContext';
import { VoiceCommandOverlay } from '@/doctor/components/voice/VoiceCommandOverlay';
import { DoctorPageHeader } from './DoctorPageHeader';
import { CallProvider } from '@/doctor/contexts/CallContext';
import { ActiveCallOverlay } from '@/doctor/components/calling/ActiveCallOverlay';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { PortalRouteGate } from '@/components/access/PortalRouteGate';
import { resolveRouteTitle } from '@/lib/navigation/routeTitle';
import { ActivePractitionerProvider, useActivePractitioner } from '@/contexts/ActivePractitionerContext';
import { PractitionerLockOverlay } from '@/components/practitioner/PractitionerLockOverlay';
import { useDoctorPreferences } from '@/doctor/hooks/useDoctorPreferences';

export const DoctorHeaderActionsContext = createContext<{
  setActions: (node: React.ReactNode) => void;
  clearActions: () => void;
}>({ setActions: () => {}, clearActions: () => {} });

export const useDoctorHeaderActions = () => React.useContext(DoctorHeaderActionsContext);

interface DoctorLayoutProps {
  children: React.ReactNode;
  title?: string;
  actions?: React.ReactNode;
  hideHeader?: boolean;
  defaultCollapsed?: boolean;
  /** Full-screen mode: hides the portal side navigation entirely. */
  hideSidebar?: boolean;
}

export const DoctorLayout = ({ children, title, actions, hideHeader = false, defaultCollapsed = true, hideSidebar = false }: DoctorLayoutProps) => {
  const { doctorProfile } = useDoctorAuth();
  const { todayBranchId } = useTodayBranch(
    doctorProfile?.id || null,
    doctorProfile?.clinic_id || null
  );

  return (
    <BranchProvider initialBranchId={todayBranchId}>
      <VoiceControlProvider>
        <CallProvider>
          <ActivePractitionerProvider>
            <DoctorLayoutInner title={title} actions={actions} hideHeader={hideHeader} defaultCollapsed={defaultCollapsed} hideSidebar={hideSidebar}>
              {children}
            </DoctorLayoutInner>
            <PractitionerLockOverlay clinicId={doctorProfile?.clinic_id} />
          </ActivePractitionerProvider>
          <ActiveCallOverlay />
        </CallProvider>
        <VoiceCommandOverlay />
      </VoiceControlProvider>
    </BranchProvider>
  );
};

const DoctorLayoutInner = ({ children, title, actions, hideHeader, defaultCollapsed, hideSidebar }: DoctorLayoutProps) => {
  const { user } = useDoctorAuth();
  const { preferences, saved: hasSavedPreferences } = useDoctorPreferences(user?.id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const resolvedTitle = title || resolveRouteTitle(location.pathname);
  const isEmbed = searchParams.get('embed') === '1';
  const [headerActions, setHeaderActions] = useState<React.ReactNode | null>(actions ?? null);
  const [orientation, setOrientation] = useState<'vertical' | 'horizontal'>('vertical');
  const { layoutMode, isDesktop, isTablet } = useMobileDetection();
  const { selectedBranchId, setSelectedBranchId } = useBranchContext();
  const [branches, setBranches] = useState<Array<{ id: string; branch_name: string }>>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  
  const contextValue = useMemo(() => ({
    setActions: (node: React.ReactNode) => setHeaderActions(node),
    clearActions: () => setHeaderActions(null),
  }), []);

  useEffect(() => {
    if (user) {
      loadBranches();
      loadUnreadCount();
    }
  }, [user]);

  const loadBranches = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('clinic_branches')
      .select('id, branch_name')
      .eq('clinic_id', await doctorClinicId(user.id))
      .eq('is_active', true);

    const branchList = data || [];
    setBranches(branchList);

    const branchIds = branchList.map(branch => branch.id);

    if (branchList.length === 1) {
      if (selectedBranchId !== branchList[0].id) {
        setSelectedBranchId(branchList[0].id);
      }
    } else {
      if (selectedBranchId !== 'all' && !branchIds.includes(selectedBranchId)) {
        setSelectedBranchId('all');
      }
    }
  };

  const loadUnreadCount = async () => {
    if (!user) return;
    const { count } = await supabase
      .from('session_notifications')
      .select('id', { count: 'exact', head: true })
      .eq('doctor_id', user.id)
      .eq('is_read', false);
    setUnreadCount(count || 0);
  };

  // Apply layout mode override
  useEffect(() => {
    if (layoutMode === 'desktop') {
      setOrientation('horizontal');
    } else if (layoutMode === 'mobile') {
      setOrientation('vertical');
    } else {
      // Auto: prefer saved preference, else fall back to device size.
      // Tablets get the horizontal sidebar layout (collapsed by default) so
      // they use screen real estate better than a phone-style bottom nav.
      const saved = hasSavedPreferences ? preferences.displayOrientation : null;
      setOrientation(saved ?? ((isDesktop || isTablet) ? 'horizontal' : 'vertical'));
    }
  }, [layoutMode, isDesktop, isTablet, hasSavedPreferences, preferences.displayOrientation]);

  const handleSignOut = async () => {
    await supabase.auth.signOut({ scope: 'local' });
    navigate('/doctor/login');
  };

  const currentActions = actions || headerActions;

  // Embed mode (?embed=1): strip sidebar/header/nav so the page can be iframed cleanly.
  if (isEmbed) {
    return (
      <DoctorHeaderActionsContext.Provider value={contextValue}>
        <div className="h-[100dvh] w-full overflow-auto bg-background">
          <PortalRouteGate roleKey="doctor" fallbackHref="/doctor">
            {children}
          </PortalRouteGate>
        </div>
      </DoctorHeaderActionsContext.Provider>
    );
  }

  // Vertical orientation: mobile-like layout with bottom navigation
  if (orientation === 'vertical') {
    return (
      <DoctorHeaderActionsContext.Provider value={contextValue}>
        <div className="h-[100dvh] flex flex-col bg-background overflow-hidden">
          {!hideHeader && (
            <DoctorPageHeader
              title={resolvedTitle}
              actions={currentActions}
              breadcrumb={<DoctorBreadcrumb />}
              branches={branches}
              selectedBranchId={selectedBranchId}
              onBranchChange={setSelectedBranchId}
              orientation="vertical"
              onSignOut={handleSignOut}
              unreadCount={unreadCount}
            />
          )}

          <main className={`flex-1 min-h-0 overflow-auto pb-20 ${hideHeader ? '' : 'pt-12 transition-all duration-300'}`}>
            <div className={hideHeader ? "p-0 h-full" : "p-4 min-h-full"}>
              <PortalRouteGate roleKey="doctor" fallbackHref="/doctor">
                {children}
              </PortalRouteGate>
            </div>
          </main>
          <DoctorMobileNavigation />
        </div>
      </DoctorHeaderActionsContext.Provider>
    );
  }

  // Horizontal orientation: desktop-like layout with sidebar navigation.
  // On tablets, always start with the sidebar collapsed to icons so content
  // gets the horizontal real estate it needs.
  const sidebarCollapsed = isTablet ? true : defaultCollapsed;

  return (
    <DoctorHeaderActionsContext.Provider value={contextValue}>
      <SidebarProvider defaultCollapsed={sidebarCollapsed}>
        <div className="flex h-screen w-full bg-background overflow-hidden">
          {!hideSidebar && <DoctorSidebar />}

          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            {!hideHeader && (
              <DoctorPageHeader
                title={resolvedTitle}
                actions={currentActions}
                breadcrumb={<DoctorBreadcrumb />}
                branches={branches}
                selectedBranchId={selectedBranchId}
                onBranchChange={setSelectedBranchId}
                orientation="horizontal"
                onSignOut={handleSignOut}
                unreadCount={unreadCount}
              />
            )}

            <main className="flex-1 overflow-hidden flex flex-col">
              <div className={hideHeader ? "p-0 flex-1 min-h-0 overflow-auto" : "p-2 md:p-3 lg:p-4 flex-1 min-h-0 overflow-auto"}>
                <PortalRouteGate roleKey="doctor" fallbackHref="/doctor">
                  {children}
                </PortalRouteGate>
              </div>
            </main>
          </div>
        </div>
      </SidebarProvider>
    </DoctorHeaderActionsContext.Provider>
  );
};
