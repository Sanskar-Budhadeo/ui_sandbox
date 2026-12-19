import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useClinicBranding } from '@/hooks/useClinicBranding';
import { useRouteAccess } from '@/hooks/useRouteAccess';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { getVisibleStaffNavigation, StaffNavItem } from '../lib/staffNavigation';
import { getRoleLabel } from '../utils/permissions';

/** Shared role-grouped Emerald Noir nav list for both the desktop rail and mobile drawer. */
export function StaffNavDrawerList({
  collapsed = false,
  onItemNavigate,
}: {
  collapsed?: boolean;
  onItemNavigate?: () => void;
}) {
  const { staffProfile } = useStaffAuth();
  const { isRouteEnabled } = useRouteAccess(staffProfile?.staff_role);

  if (!staffProfile) return null;

  const { quick, stations, utilities, docs } = getVisibleStaffNavigation(
    staffProfile.staff_role,
    isRouteEnabled,
  );

  const sections: Array<{ title: string; dotColor: string; items: StaffNavItem[] }> = [
    { title: 'Quick Actions', dotColor: 'bg-emerald-400', items: quick },
    { title: 'Your Station', dotColor: 'bg-cyan-400', items: stations },
    { title: 'Utilities', dotColor: 'bg-amber-400', items: utilities },
    { title: 'Docs', dotColor: 'bg-white/50', items: docs },
  ].filter((sec) => sec.items.length > 0);

  return (
    <>
      {sections.map((section) => (
        <SidebarGroup key={section.title} className="mb-1">
          {!collapsed && (
            <SidebarGroupLabel className="px-2.5 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
              <div className="flex items-center gap-2">
                <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', section.dotColor)} />
                <span>{section.title}</span>
              </div>
            </SidebarGroupLabel>
          )}
          <SidebarGroupContent>
            <SidebarMenu className="space-y-1">
              {section.items.map((item) => (
                <SidebarMenuItem key={item.path}>
                  {collapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <NavLink
                          to={item.path}
                          onClick={onItemNavigate}
                          aria-label={item.label}
                          className={({ isActive }) =>
                            cn(
                              'mx-auto flex min-h-[44px] w-11 items-center justify-center rounded-xl transition-colors',
                              isActive
                                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                                : 'text-white/65 hover:bg-white/10 hover:text-white',
                            )
                          }
                        >
                          <item.icon className="h-4 w-4 shrink-0" />
                        </NavLink>
                      </TooltipTrigger>
                      <TooltipContent side="right" className="font-medium text-xs bg-[#0a0a0a] text-white border-emerald-500/30">
                        {item.label}
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    <NavLink
                      to={item.path}
                      onClick={onItemNavigate}
                      className={({ isActive }) =>
                        cn(
                          'flex min-h-[48px] lg:min-h-[40px] items-center gap-2.5 rounded-xl px-3 text-xs font-medium transition-colors',
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-300 border-l-2 border-emerald-400 font-semibold'
                            : 'text-white/75 hover:bg-white/10 hover:text-white',
                        )
                      }
                    >
                      <item.icon className="h-4 w-4 shrink-0 text-emerald-400" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}

export const StaffSidebar = () => {
  const { staffProfile, logout } = useStaffAuth();
  const { collapsed, setCollapsed } = useSidebar();
  const navigate = useNavigate();
  const { branding } = useClinicBranding(staffProfile?.clinic_id);

  if (!staffProfile) return null;

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      console.warn('Sign out request failed, clearing local session');
      localStorage.clear();
      sessionStorage.clear();
      window.location.href = '/login';
    } finally {
      navigate('/portal-login');
    }
  };

  return (
    <TooltipProvider delayDuration={0}>
      <Sidebar
        className={cn(
          'hidden md:flex bg-[#0a0a0a] text-white border-r border-emerald-500/20',
          collapsed ? 'w-16' : 'w-64',
        )}
        onMouseEnter={() => collapsed && setCollapsed(false)}
        onMouseLeave={() => setCollapsed(true)}
      >
        <SidebarContent className="flex flex-col px-2 py-3">
          {/* Header */}
          <div className={cn('flex items-center gap-2.5 px-1.5 mb-3', collapsed && 'justify-center')}>
            <div className="h-9 w-9 rounded-xl overflow-hidden bg-white/10 border border-emerald-500/30 p-1 flex-shrink-0 flex items-center justify-center">
              <img
                src={branding.logoUrl || MEDIKNO_LOGO_URL}
                alt={branding.name || 'Clinic'}
                className="w-full h-full object-contain"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallbackApplied) {
                    img.dataset.fallbackApplied = '1';
                    img.src = MEDIKNO_LOGO_URL;
                  }
                }}
              />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="text-xs font-bold text-white tracking-tight truncate block" title={branding.name || 'Clinic'}>
                  {branding.name || 'MediKno'}
                </span>
                <div className="text-[10px] text-emerald-400 font-semibold uppercase tracking-[0.18em]">
                  Staff Portal
                </div>
              </div>
            )}
          </div>

          {/* Role Badge */}
          {!collapsed ? (
            <div className="px-1.5 mb-2">
              <Badge
                variant="outline"
                className="w-full justify-center border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-[10px] py-1"
              >
                {getRoleLabel(staffProfile.staff_role as any)}
              </Badge>
            </div>
          ) : (
            <div className="flex justify-center mb-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-4 ring-emerald-500/15" />
                </TooltipTrigger>
                <TooltipContent side="right" className="text-xs bg-[#0a0a0a] text-white border-emerald-500/30">
                  {getRoleLabel(staffProfile.staff_role as any)}
                </TooltipContent>
              </Tooltip>
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-1">
            <StaffNavDrawerList collapsed={collapsed} />
          </div>

          {/* User info + Logout */}
          <div className="border-t border-white/10 pt-3 mt-3">
            {!collapsed && (
              <p className="text-[11px] text-white/60 truncate px-2.5 mb-2">
                {staffProfile.full_name}
              </p>
            )}
            <Button
              variant="ghost"
              aria-label="Logout"
              className={cn(
                'min-h-[44px] w-full rounded-xl text-rose-300 hover:bg-rose-500/15 hover:text-rose-200',
                collapsed ? 'justify-center px-0' : 'justify-start px-3',
              )}
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="ml-2 text-xs font-medium">Logout</span>}
            </Button>
          </div>
        </SidebarContent>
      </Sidebar>
    </TooltipProvider>
  );
};
