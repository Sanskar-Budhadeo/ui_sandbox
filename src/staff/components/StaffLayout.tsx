import React, { createContext, ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  LayoutDashboard,
  LogOut,
  Menu,
  UserPlus,
  Users,
} from 'lucide-react';

import { PortalRouteGate } from '@/components/access/PortalRouteGate';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { SidebarProvider, useSidebar } from '@/components/ui/sidebar';
import { VoiceCommandOverlayShared } from '@/components/voice/VoiceCommandOverlayShared';
import { VoiceNavigationProvider } from '@/contexts/VoiceNavigationContext';
import { useClinicBranding } from '@/hooks/useClinicBranding';
import { useUserRoles } from '@/hooks/useUserRoles';
import { supabase } from '@/integrations/supabase/client';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { resolveRouteTitle } from '@/lib/navigation/routeTitle';
import { cn } from '@/lib/utils';
import { staffVoiceCommands } from '@/staff/config/staffVoiceCommands';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { getRoleLabel } from '../utils/permissions';
import { StaffPageHeader } from './layout/StaffPageHeader';
import { StaffNavDrawerList, StaffSidebar } from './StaffSidebar';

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

const MOBILE_BOTTOM_LINKS = [
  { to: '/staff/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/staff/calendar', label: 'Calendar', icon: Calendar },
  { to: '/staff/quick-register', label: 'Register', icon: UserPlus },
  { to: '/staff/patients', label: 'Patients', icon: Users },
];

const StaffLayoutInner = ({ children }: { children: ReactNode }) => {
  const { staffProfile, logout } = useStaffAuth();
  const { branding } = useClinicBranding(staffProfile?.clinic_id);
  const navigate = useNavigate();
  const { isAdmin: isPlatformAdmin } = useUserRoles();
  const [isClinicAdmin, setIsClinicAdmin] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  // Close mobile drawer when navigating
  useEffect(() => {
    setMobileMenuOpen(false);
    setTitle(resolveRouteTitle(location.pathname));
  }, [location.pathname]);

  const [headerActions, setHeaderActions] = useState<React.ReactNode | null>(null);

  const contextValue = useMemo(() => ({
    setTitle,
    setActions: (node: React.ReactNode) => setHeaderActions(node),
    clearActions: () => setHeaderActions(null),
  }), []);

  const handleSignOut = async () => {
    try {
      await logout();
    } catch {
      await supabase.auth.signOut({ scope: 'local' });
    }
    navigate('/portal-login');
  };

  const isCalendarRoute = location.pathname.startsWith('/staff/calendar');

  return (
    <StaffHeaderActionsContext.Provider value={contextValue}>
      <div className="h-[100dvh] flex flex-col w-full bg-background overflow-hidden">
        {isAdmin && (
          <div className="flex items-center justify-between gap-2 px-3 sm:px-4 min-h-[40px] bg-[#0a0a0a] border-b border-emerald-500/20 text-white text-xs shrink-0">
            <Link
              to="/clinic-admin"
              className="inline-flex min-h-[40px] items-center gap-2 font-medium text-white/90 hover:text-emerald-300 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-emerald-400" />
              <span>Back to Admin Portal</span>
            </Link>
            <span className="hidden sm:inline text-[10px] uppercase tracking-[0.2em] text-emerald-400/80 font-semibold">
              Staff Operations Shell
            </span>
          </div>
        )}

        <div className="flex flex-1 overflow-hidden min-h-0">
          <StaffSidebar />

          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            <StaffPageHeader
              title={title}
              actions={headerActions}
              staffName={staffProfile?.full_name}
              staffRole={staffProfile?.staff_role}
              clinicId={staffProfile?.clinic_id ?? null}
              branchId={staffProfile?.branch_id ?? null}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onSignOut={handleSignOut}
            />

            {/* KAN-106: the calendar fills the screen exactly and scrolls inside itself,
                so its sideways scrollbar is never pushed below the screen edge. */}
            <main className={isCalendarRoute ? 'flex-1 min-h-0 overflow-hidden' : 'flex-1 min-h-0 overflow-auto'}>
              <div
                className={cn(
                  isCalendarRoute
                    ? 'px-3 sm:px-4 pt-2 pb-20 md:pb-2 h-full flex flex-col min-h-0'
                    : 'px-3 sm:px-5 pt-3 pb-24 md:pb-6',
                )}
              >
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

        {/* Mobile Bottom Quick Navigation Bar (< 768px) */}
        <nav
          aria-label="Mobile quick navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-nav bg-[#0a0a0a] border-t border-emerald-500/25 px-2 py-1 flex items-center justify-around safe-area-pb"
        >
          {MOBILE_BOTTOM_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[48px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[10px] font-medium transition-colors',
                  isActive ? 'bg-emerald-500/15 text-emerald-400' : 'text-white/70 hover:text-white',
                )
              }
            >
              <item.icon className="h-4 w-4" />
              <span>{item.label}</span>
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex min-h-[48px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[10px] font-medium text-white/70 hover:text-white transition-colors"
          >
            <Menu className="h-4 w-4 text-emerald-400" />
            <span>Menu</span>
          </button>
        </nav>

        {/* Emerald Noir Mobile Drawer (< 768px) */}
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent
            side="left"
            className="w-[84vw] max-w-xs p-0 bg-[#0a0a0a] text-white border-r border-emerald-500/25 flex flex-col"
          >
            <SheetHeader className="p-4 border-b border-white/10 text-left">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl overflow-hidden bg-white/10 border border-emerald-500/30 p-1 flex items-center justify-center shrink-0">
                  <img
                    src={branding.logoUrl || MEDIKNO_LOGO_URL}
                    alt={branding.name || 'MediKno'}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <SheetTitle className="text-sm font-bold text-white truncate">
                    {branding.name || 'MediKno'}
                  </SheetTitle>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400 font-semibold">
                    Staff Portal
                  </p>
                </div>
              </div>
              {staffProfile && (
                <div className="pt-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-white/80 truncate">{staffProfile.full_name}</span>
                  <Badge
                    variant="outline"
                    className="border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-[10px] shrink-0"
                  >
                    {getRoleLabel(staffProfile.staff_role as any)}
                  </Badge>
                </div>
              )}
            </SheetHeader>

            <div className="flex-1 overflow-y-auto px-2.5 py-2">
              <StaffNavDrawerList collapsed={false} onItemNavigate={() => setMobileMenuOpen(false)} />
            </div>

            <div className="border-t border-white/10 p-3">
              <Button
                type="button"
                variant="ghost"
                onClick={handleSignOut}
                className="min-h-[48px] w-full justify-start rounded-xl text-rose-300 hover:bg-rose-500/15 hover:text-rose-200"
              >
                <LogOut className="h-4 w-4 mr-2" />
                <span>Sign Out</span>
              </Button>
            </div>
          </SheetContent>
        </Sheet>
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
