import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { 
  LayoutDashboard, 
  Calendar, 
  CalendarDays,
  Settings,
  Plus,
  ClipboardList,
  LogOut,
  Monitor,
  Stethoscope,
  Box,
  ArrowRightLeft,
  BarChart3,
  Brain,
  UserCheck,
  Microscope,
  BookOpen,
  Video,
  TrendingUp,
  ChevronDown,
} from 'lucide-react';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { useAuth } from '@/shared/hooks';
import { useClinic } from '@/hooks/useClinic';
import { useKioskManagement } from '@/hooks/useKioskManagement';
import { useRouteAccess } from '@/hooks/useRouteAccess';
import { usePortalAccess } from '@/doctor/hooks/usePortalAccess';
import { adminPortalRoutes, doctorPortalRoutesV2 } from '@/config/portalRouteCatalog';

const routeKeyByHref = new Map(
  [...doctorPortalRoutesV2, ...adminPortalRoutes].map((r) => [r.href, r.key])
);
const keyFor = (href: string) => routeKeyByHref.get(href);

const dashboardItem = {
  title: 'Today',
  href: '/doctor',
  icon: Calendar,
  exact: true,
  group: 'home',
};

/** Doctor day-to-day navigation: Today · Patients · Case Sheet · Reports (Settings sits in the footer). */
const primaryNavigation = [
  { title: 'Follow-ups', href: '/doctor/follow-ups', icon: CalendarDays },
  { title: 'Patients', href: '/doctor/patients', icon: UserCheck },
  { title: 'Case Sheet', href: '/doctor/dermasheet', icon: Stethoscope },
  { title: 'Reports', href: '/doctor/reports', icon: BarChart3 },
];

/**
 * Routes already reachable from the pinned items / footer / dedicated blocks, or
 * that only make sense when opened from inside a patient or session (they need
 * context passed in and would land on an empty screen from a menu click).
 */
const excludedFromAllFeatures = new Set<string>([
  'doctor:calendar',
  'doctor:patients',
  'doctor:dermasheet',
  'doctor:reports',
  'doctor:user-guide',
  'doctor:kiosk',
  'doctor:scan',
  'doctor:scan-selection',
  'doctor:session-scan-selection',
  'doctor:session-report',
  'doctor:report-enhanced-targeted-skin',
  'doctor:workflow-session-scan',
  // Duplicates: Workflow Schedule == Calendar tab, Workflow Approvals == Approvals
  'doctor:workflow-schedule',
  // Workflow group retired — duplicates Calendar/Patients/Sessions
  'doctor:workflow-activity',
  'doctor:workflow-priorities',
  'doctor:workflow-sessions',
  // Admin-only pages that just redirect to Clinic Admin
  'doctor:procedures-manage','doctor:packages','doctor:insurance','doctor:loyalty','doctor:marketing',
  'doctor:recall','doctor:referrals','doctor:staff','doctor:settings-branches','doctor:settings-kiosks','doctor:settings-sms',
]);

/** Order in which the "All features" groups are listed. */
const allFeaturesGroupOrder = [
  'Home',
  'Appointments',
  'Patients',
  'Clinical',
  'Procedures',
  'Reports',
  'Analytics & AI',
  'Master Data',
  'Marketing & Growth',
  'Billing',
  'Staff & HR',
  'Settings',
];

const groupIcons: Record<string, React.ElementType> = {
  Home: LayoutDashboard,
  'Clinical Practice': Stethoscope,
  'Diagnostics & AI': Brain,
  'Doctor Account': Settings,
  Appointments: CalendarDays,
  Patients: UserCheck,
  Clinical: Stethoscope,
  Reports: BarChart3,
  'Analytics & AI': Brain,
  Workflow: ClipboardList,
  'Master Data': Box,
  'Marketing & Growth': TrendingUp,
  Billing: TrendingUp,
  'Staff & HR': UserCheck,
  Settings: Settings,
};

const iconForGroup = (group: string) => groupIcons[group] || Microscope;



const groupColors: Record<string, string> = {
  home: 'bg-primary',
  clinical: 'bg-[hsl(var(--sidebar-group-clinical))]',
  patients: 'bg-[hsl(var(--sidebar-group-patients))]',
  analytics: 'bg-[hsl(var(--sidebar-group-analytics))]',
  docs: 'bg-[hsl(var(--sidebar-group-docs))]',
  kiosk: 'bg-[hsl(var(--sidebar-group-kiosk))]',
  settings: 'bg-[hsl(var(--sidebar-group-settings))]',
};

const activeClasses: Record<string, string> = {
  home: 'sidebar-item-active-home',
  clinical: 'sidebar-item-active-clinical',
  patients: 'sidebar-item-active-patients',
  analytics: 'sidebar-item-active-analytics',
  docs: 'sidebar-item-active-docs',
  kiosk: 'sidebar-item-active-kiosk',
  settings: 'sidebar-item-active-settings',
};

export function DoctorSidebar() {
  const { collapsed, setCollapsed } = useSidebar();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useDoctorAuth();
  const { signOut } = useAuth();
  const { clinic, isClinicOwner, isClinicAdmin } = useClinic();
  const { enterKioskMode, loading: kioskLoading } = useKioskManagement();
  const { isRouteEnabled } = useRouteAccess('doctor');
  const { isClinicAdminPortalLinkEnabled } = usePortalAccess();

  const filterEnabled = <T extends { href: string }>(items: T[]): T[] =>
    items.filter((it) => {
      const k = keyFor(it.href);
      return !k || isRouteEnabled(k);
    });

  // Admin routes shown on doctor portal — visible only when the
  // viewer is also a clinic admin/owner AND the route is enabled
  // for the `doctor` role in the access matrix.
  const enabledAdminRoutes = adminPortalRoutes.filter(
    (r) => r.group !== 'Home' && isRouteEnabled(r.key)
  );

  /**
   * Everything the doctor role can open, grouped by area. Built from the route
   * catalog itself so a screen can never become unreachable just because it is
   * not pinned to the top of the sidebar.
   */
  const allFeatureGroups = React.useMemo(() => {
    // Collapse the many catalog groups into 3 clinical pillars.
    // Admin/ERP groups are hidden — owners reach them via "Administration".
    const pillarFor: Record<string, string | null> = {
      Home: 'Clinical Practice',
      Appointments: 'Clinical Practice',
      Procedures: 'Clinical Practice',
      Patients: 'Clinical Practice',
      Clinical: 'Diagnostics & AI',
      Reports: 'Diagnostics & AI',
      'Analytics & AI': 'Diagnostics & AI',
      Settings: 'Doctor Account',
      'Master Data': null,
      'Marketing & Growth': null,
      Billing: null,
      'Staff & HR': null,
    };
    const pillarOrder = ['Clinical Practice', 'Diagnostics & AI', 'Doctor Account'];
    const buckets = new Map<string, Array<{ title: string; href: string }>>();
    doctorPortalRoutesV2.forEach((r) => {
      if (excludedFromAllFeatures.has(r.key)) return;
      if (!isRouteEnabled(r.key)) return;
      const pillar = r.group in pillarFor ? pillarFor[r.group] : 'Diagnostics & AI';
      if (!pillar) return;
      const list = buckets.get(pillar) || [];
      if (!list.some((i) => i.href === r.href)) list.push({ title: r.label, href: r.href });
      buckets.set(pillar, list);
    });
    return pillarOrder
      .filter((g) => buckets.has(g))
      .map((group) => ({
        group,
        items: (buckets.get(group) || []).sort((a, b) => a.title.localeCompare(b.title)),
      }));
  }, [isRouteEnabled]);

  const activeFeatureGroup = allFeatureGroups.find((g) =>
    g.items.some((it) => location.pathname === it.href || location.pathname.startsWith(`${it.href}/`))
  )?.group;



  const handleSignOut = async () => {
    await signOut();
    navigate('/doctor/login');
  };

  const renderNavItems = (
    items: Array<{ title: string; href: string; icon: React.ElementType; exact?: boolean }>,
    group: string
  ) => (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.title}>
          <SidebarMenuButton asChild>
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <NavLink
                    to={item.href}
                    className={({ isActive }) => cn(
                      "sidebar-item-modern justify-center !px-0",
                      isActive && activeClasses[group]
                    )}
                    end={item.exact}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                  </NavLink>
                </TooltipTrigger>
                <TooltipContent side="right" className="font-medium text-xs">
                  {item.title}
                </TooltipContent>
              </Tooltip>
            ) : (
              <NavLink
                to={item.href}
                className={({ isActive }) => cn(
                  "sidebar-item-modern",
                  isActive && activeClasses[group]
                )}
                end={item.exact}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span>{item.title}</span>
              </NavLink>
            )}
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );

  const GroupLabel = ({ label, group }: { label: string; group: string }) => (
    <SidebarGroupLabel>
      <div className="flex items-center gap-2">
        <div className={cn("sidebar-group-dot", groupColors[group])} />
        <span>{label}</span>
      </div>
    </SidebarGroupLabel>
  );

  return (
    <TooltipProvider delayDuration={0}>
      <Sidebar
        className="sidebar-modern"
        onMouseEnter={() => collapsed && setCollapsed(false)}
        onMouseLeave={() => setCollapsed(true)}
      >
        <SidebarContent className="px-2 py-3">
          {/* Header — clinic branding first, Medikno as the platform mark */}
          <div className="flex items-center gap-2 px-2 mb-4">
            <div className="w-7 h-7 rounded-xl overflow-hidden bg-primary/10 p-0.5 flex-shrink-0 ring-1 ring-primary/20">
              <img
                src={clinic?.clinic_logo_url || MEDIKNO_LOGO_URL}
                alt={clinic?.clinic_name ? `${clinic.clinic_name} logo` : 'Medikno logo'}
                className="w-full h-full object-contain"
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = MEDIKNO_LOGO_URL; }}
              />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block text-xs font-bold text-foreground tracking-tight truncate">
                  {clinic?.clinic_name || 'Medikno'}
                </span>
                <div className="text-[9px] text-muted-foreground uppercase tracking-widest truncate">
                  {clinic?.clinic_name ? 'Doctor · Medikno' : 'Doctor'}
                </div>
              </div>
            )}
          </div>


          {/* Calendar, Patients, DermaSheet and Reports live in the top-bar tabs */}

          {/* All features — every screen the doctor role can open, grouped */}
          {!collapsed && allFeatureGroups.length > 0 && (
            <SidebarGroup>
              <GroupLabel label="All features" group="clinical" />
              <SidebarGroupContent>
                <div className="space-y-0.5">
                  {allFeatureGroups.map(({ group, items }) => {
                    const GroupIcon = iconForGroup(group);
                    return (
                      <Collapsible key={group} defaultOpen={group === activeFeatureGroup}>
                        <CollapsibleTrigger className="sidebar-item-modern w-full justify-between text-left">
                          <span className="flex items-center gap-2 min-w-0">
                            <GroupIcon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{group}</span>
                          </span>
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform data-[state=open]:rotate-180" />
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <div className="ml-4 border-l border-border/40 pl-2 py-0.5">
                            {items.map((item) => (
                              <NavLink
                                key={item.href}
                                to={item.href}
                                className={({ isActive }) => cn(
                                  'sidebar-item-modern text-xs',
                                  isActive && activeClasses['clinical']
                                )}
                              >
                                <span className="truncate">{item.title}</span>
                              </NavLink>
                            ))}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    );
                  })}
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          )}


          {/* Documentation */}
          {isRouteEnabled('doctor:user-guide') && (
            <SidebarGroup>
              <GroupLabel label="Docs" group="docs" />
              <SidebarGroupContent>
                {renderNavItems([
                  { title: 'User Guide', href: '/doctor/user-guide', icon: BookOpen },
                ], 'docs')}
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Kiosk */}
          {isRouteEnabled('doctor:kiosk') && (
            <SidebarGroup>
              <GroupLabel label="Kiosk" group="kiosk" />
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild={false}>
                      {collapsed ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              onClick={enterKioskMode}
                              disabled={kioskLoading}
                              className="sidebar-item-modern w-full justify-center !px-0"
                            >
                              <Monitor className="h-4 w-4 shrink-0" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="right" className="font-medium text-xs">
                            Kiosk Mode
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        <Button
                          variant="ghost"
                          onClick={enterKioskMode}
                          disabled={kioskLoading}
                          className="sidebar-item-modern w-full justify-start"
                        >
                          <Monitor className="h-4 w-4 shrink-0" />
                          <span>{kioskLoading ? 'Loading...' : 'Kiosk Mode'}</span>
                        </Button>
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Administration — one collapsible entry at the bottom, owners/admins only */}
          {(isClinicOwner || isClinicAdmin) && (
            <SidebarGroup>
              <SidebarGroupContent>
                {collapsed ? (
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <NavLink
                              to="/clinic-admin"
                              className="sidebar-item-modern justify-center !px-0 !text-primary"
                            >
                              <Settings className="h-4 w-4 shrink-0" />
                            </NavLink>
                          </TooltipTrigger>
                          <TooltipContent side="right" className="font-medium text-xs">
                            Administration
                          </TooltipContent>
                        </Tooltip>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                ) : (
                  <NavLink
                    to="/clinic-admin"
                    className="sidebar-item-modern w-full"
                  >
                    <Settings className="h-4 w-4 shrink-0" />
                    <span className="truncate">Administration</span>
                  </NavLink>
                )}
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Spacer */}
          <div className="flex-1" />

        </SidebarContent>
      </Sidebar>
    </TooltipProvider>
  );
}
