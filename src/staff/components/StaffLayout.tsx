import { ReminderBell } from '@/components/team/ReminderBell';
import React, { createContext, ReactNode, useState, useEffect, useMemo } from 'react';
import { SidebarProvider, useSidebar } from '@/components/ui/sidebar';
import { StaffSidebar } from './StaffSidebar';
import { VoiceNavigationProvider } from '@/contexts/VoiceNavigationContext';
import { VoiceCommandOverlayShared } from '@/components/voice/VoiceCommandOverlayShared';
import { staffVoiceCommands } from '@/staff/config/staffVoiceCommands';
import { StaffPageHeader } from './layout/StaffPageHeader';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useUserRoles } from '@/hooks/useUserRoles';
import { ArrowLeft } from 'lucide-react';
import { PortalRouteGate } from '@/components/access/PortalRouteGate';
import { resolveRouteTitle } from '@/lib/navigation/routeTitle';

// ── Context for pages to inject title + actions into the header ──
export const StaffHeaderActionsContext = createContext<{
  setTitle: (title: string) => void;
  setActions: (node: React.ReactNode) => void;
  clearActions: () => void;
}>({ setTitle: () => {}, setActions: () => {}, clearActions: () => {} });

export const useStaffHeaderActions = () => React.useContext(StaffHeaderActionsContext);

// ── Layout ──
interface StaffLayoutProps {
  children: ReactNode;
}

const SIDEBAR_KEY = 'staff_sidebar_collapsed';

const staffVoiceConfig = {
  commands: staffVoiceCommands,
  role: 'staff',
  signOutRoute: '/login',
  settingsKey: 'voiceSettings_staff',
};

export const StaffLayout = ({ children }: StaffLayoutProps) => {
  const [defaultCollapsed] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_KEY);
    return saved !== null ? saved === 'true' : true;
  });

  return (
    <VoiceNavigationProvider config={staffVoiceConfig}>
      <SidebarProvider defaultCollapsed={defaultCollapsed}>
        <StaffLayoutInner>{children}</StaffLayoutInner>
        <PersistCollapse storageKey={SIDEBAR_KEY} />
      </SidebarProvider>
      <VoiceCommandOverlayShared />
    </VoiceNavigationProvider>
  );
};

const StaffLayoutInner = ({ children }: { children: ReactNode }) => {
  const { staffProfile } = useStaffAuth();
  const navigate = useNavigate();
  const { isAdmin: isPlatformAdmin } = useUserRoles();
  const [isClinicAdmin, setIsClinicAdmin] = useState(false);
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from('clinic_admins').select('id').eq('user_id', user.id).limit(1);
      if (alive) setIsClinicAdmin(!!data?.length);
    })();
    return () => { alive = false; };
  }, []);
  const isAdmin = isPlatformAdmin || isClinicAdmin;
  const location = useLocation();
  const [title, setTitle] = useState(() => resolveRouteTitle(location.pathname));

  // Each route falls back to its catalog name; pages may override via setTitle.
  useEffect(() => {
    setTitle(resolveRouteTitle(location.pathname));
  }, [location.pathname]);
  const [headerActions, setHeaderActions] = useState<React.ReactNode | null>(null);

  const contextValue = useMemo(() => ({
    setTitle,
    setActions: (node: React.ReactNode) => setHeaderActions(node),
    clearActions: () => setHeaderActions(null),
  }), []);

  const handleSignOut = async () => {
    await supabase.auth.signOut({ scope: 'local' });
    navigate('/login');
  };

  return (
    <StaffHeaderActionsContext.Provider value={contextValue}>
      <div className="h-screen flex flex-col w-full bg-background overflow-hidden">
        {isAdmin && (
          <div className="flex items-center gap-2 px-4 py-1.5 bg-foreground text-background text-xs shrink-0">
            <ArrowLeft className="h-3 w-3" />
            <Link to="/clinic-admin" className="hover:underline font-medium">
              Back to Admin Portal
            </Link>
          </div>
        )}
        <div className="flex flex-1 overflow-hidden">
          <StaffSidebar />
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            <StaffPageHeader
              title={title}
              actions={<div className="flex items-center gap-1">{headerActions}<ReminderBell /></div>}
              staffName={staffProfile?.full_name}
              staffRole={staffProfile?.staff_role}
              clinicId={staffProfile?.clinic_id ?? null}
              branchId={staffProfile?.branch_id ?? null}
              onSignOut={handleSignOut}
            />
            {/* KAN-106: the calendar fills the screen exactly and scrolls inside itself,
                so its sideways scrollbar is never pushed below the screen edge. */}
            <main className={location.pathname.startsWith('/staff/calendar') ? 'flex-1 min-h-0 overflow-hidden' : 'flex-1 min-h-0 overflow-auto'}>
              <div className={location.pathname.startsWith('/staff/calendar') ? 'px-4 pt-2 pb-2 h-full flex flex-col min-h-0' : 'px-4 pt-2 pb-4'}>
                <PortalRouteGate
                  roleKey={staffProfile?.staff_role ?? null}
                  fallbackHref="/staff/calendar"
                >
                  {children}
                </PortalRouteGate>
              </div>
            </main>
          </div>
        </div>
      </div>
    </StaffHeaderActionsContext.Provider>
  );
};

/** Syncs sidebar collapsed state to localStorage */
function PersistCollapse({ storageKey }: { storageKey: string }) {
  const { collapsed } = useSidebar();
  useEffect(() => {
    localStorage.setItem(storageKey, String(collapsed));
  }, [collapsed, storageKey]);
  return null;
}
