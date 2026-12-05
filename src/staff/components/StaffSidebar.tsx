import { rolesForStaffRouteKey } from '@/shared/lib/roles/staffRoleScreens';
import { NavLink, useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { useClinicBranding } from '@/hooks/useClinicBranding';
import { getPermissions, getRoleLabel } from '../utils/permissions';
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
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Users,
  Calendar,
  Activity,
  FlaskConical,
  ScanLine,
  ClipboardList,
  Pill,
  Receipt,
  Settings,
  LogOut,
  Building2,
  BookOpen,
  Headphones,
  ListChecks,
  ClipboardSignature,
  MessageCircle,
  Layers,
  Clock,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { useRouteAccess } from '@/hooks/useRouteAccess';
import { staffPortalRoutes } from '@/config/portalRouteCatalog';

const staffKeyByHref = new Map(staffPortalRoutes.map((r) => [r.href, r.key]));

const stationItems = [
  { path: '/staff/front-desk', label: 'Front Desk', icon: Users, permission: 'canCheckInPatients' },
  { path: '/staff/support', label: 'Customer Support', icon: Headphones, permission: 'canViewSupportDashboard' },
  { path: '/staff/whatsapp-inbox', label: 'WhatsApp Hub', icon: MessageCircle },
  { path: '/staff/paramedic', label: 'Paramedic', icon: Activity, permission: 'canRecordVitals' },
  { path: '/staff/nurse', label: 'Vitals Station', icon: Activity, permission: 'canEditCaseSheets' },
  { path: '/staff/lab', label: 'Lab Portal', icon: FlaskConical, permission: 'canViewLabOrders' },
  { path: '/staff/pharmacy', label: 'Pharmacy', icon: Pill, permission: 'canDispenseMedications' },
  { path: '/staff/billing', label: 'Billing', icon: Receipt, permission: 'canViewInvoices' },
  { path: '/staff/marketing', label: 'Marketing & CRM', icon: Users, permission: 'canViewMarketingDashboard' },
  { path: '/staff/counsellor', label: 'Counsellor Station', icon: Users, permission: 'canViewAIReport' },
  { path: '/staff/branch-admin', label: 'Branch Admin', icon: Building2, permission: 'canManageStaff' },
];

const quickActionItems = [
  { path: '/staff/calendar', label: 'Calendar', icon: Calendar },
  { path: '/staff/follow-ups', label: 'Follow-up Calendar', icon: Calendar },
  { path: '/staff/overview', label: 'Dashboard', icon: Activity },
  { path: '/staff/quick-register', label: 'Quick Register', icon: Users },
  { path: '/staff/tasks', label: 'Daily Tasks', icon: Activity },
  { path: '/staff/task-board', label: 'Task Board', icon: ListChecks },
  { path: '/staff/team-chat', label: 'Team Chat & Reminders', icon: MessageCircle },
  { path: '/staff/handover', label: 'Shift Handover', icon: ClipboardSignature },
  { path: '/staff/casesheet-scan', label: 'Scan Case Sheet', icon: ScanLine },
  { path: '/staff/case-sheets', label: 'Case Sheets', icon: ClipboardList },
  // KAN-133: Direct clinical access links for therapists and nurses
  { path: '/staff/patients', label: 'Patients', icon: Users },
  { path: '/staff/dermasheet', label: 'DermaSheet', icon: Layers },
  { path: '/staff/my-attendance', label: 'My Attendance', icon: Clock },
];

const utilityItems = [
  { path: '/staff/cash-register/open', label: 'Open Cash Register', icon: Receipt, roles: ['billing_staff', 'branch_admin'] },
  { path: '/staff/cash-register/close', label: 'Close & Reconcile', icon: Receipt, roles: ['billing_staff', 'branch_admin'] },
  { path: '/staff/petty-cash', label: 'Petty Cash', icon: Receipt, roles: ['billing_staff', 'branch_admin'] },
  { path: '/staff/cash-register/audit', label: 'Cash Audit Log', icon: Receipt, roles: ['billing_staff', 'branch_admin'] },
  { path: '/staff/wallet-topup', label: 'Wallet Top-up', icon: Receipt },
  { path: '/staff/redeem', label: 'Redemption', icon: Receipt },
];

const groupColors: Record<string, string> = {
  quick: 'bg-primary',
  stations: 'bg-[hsl(var(--sidebar-group-stations))]',
  utilities: 'bg-[hsl(var(--sidebar-group-utilities))]',
  docs: 'bg-[hsl(var(--sidebar-group-docs))]',
};

const activeClasses: Record<string, string> = {
  quick: 'sidebar-item-active-quick',
  stations: 'sidebar-item-active-stations',
  utilities: 'sidebar-item-active-utilities',
  docs: 'sidebar-item-active-docs',
};

export const StaffSidebar = () => {
  const { staffProfile, logout } = useStaffAuth();
  const { collapsed, setCollapsed } = useSidebar();
  const navigate = useNavigate();
  const { branding } = useClinicBranding(staffProfile?.clinic_id);
  // Call hooks unconditionally (Rules of Hooks); tolerate missing profile.
  const { isRouteEnabled } = useRouteAccess(staffProfile?.staff_role);

  if (!staffProfile) return null;

  const permissions = getPermissions(staffProfile.staff_role as any);
  const isItemEnabled = (path: string) => {
    const k = staffKeyByHref.get(path);
    return !k || isRouteEnabled(k);
  };
  const visibleStationItems = stationItems
    .filter((item) => (permissions as any)[item.permission])
    .filter((item) => isItemEnabled(item.path));
  // Hide links the role's page guard would bounce back to the calendar (e.g. Wallet Top-up for a therapist).
  const roleCanOpen = (path: string) => {
    const def = staffPortalRoutes.find((r) => r.href === path);
    if (!def) return true;
    const allowed = rolesForStaffRouteKey(def.key);
    return allowed.length === 0 || allowed.includes(staffProfile.staff_role as any);
  };
  const visibleQuickItems = quickActionItems.filter((i) => isItemEnabled(i.path) && roleCanOpen(i.path));
  const visibleUtilityItems = utilityItems
    .filter((i) => !(i as any).roles || (i as any).roles.includes(staffProfile.staff_role))
    .filter((i) => isItemEnabled(i.path) && roleCanOpen(i.path));

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.warn('Sign out request failed, clearing local session');
      localStorage.clear();
      sessionStorage.clear();
      window.location.href = '/login';
    } finally {
      navigate('/portal-login');
    }
  };

  const renderItems = (
    items: Array<{ path: string; label: string; icon: any }>,
    group: string
  ) => (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.path}>
          <SidebarMenuButton asChild>
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <NavLink
                    to={item.path}
                    className={({ isActive }) => cn(
                      'sidebar-item-modern justify-center !px-0',
                      isActive && activeClasses[group]
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                  </NavLink>
                </TooltipTrigger>
                <TooltipContent side="right" className="font-medium text-xs">
                  {item.label}
                </TooltipContent>
              </Tooltip>
            ) : (
              <NavLink
                to={item.path}
                className={({ isActive }) => cn(
                  'sidebar-item-modern',
                  isActive && activeClasses[group]
                )}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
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
          {/* Header */}
          <div className="flex items-center gap-2 px-2 mb-4">
            <div className="w-7 h-7 rounded-lg overflow-hidden bg-primary/10 p-0.5 flex-shrink-0 flex items-center justify-center">
              <img
                src={branding.logoUrl || MEDIKNO_LOGO_URL}
                alt={branding.name || 'Clinic'}
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = MEDIKNO_LOGO_URL;
                }}
              />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="text-xs font-bold text-foreground tracking-tight truncate block" title={branding.name || 'Clinic'}>
                  {branding.name || 'Medikno'}
                </span>
                <div className="text-[9px] text-muted-foreground uppercase tracking-widest">Staff Portal</div>
              </div>
            )}
          </div>

          {/* Role Badge */}
          {!collapsed && (
            <div className="px-2 mb-3">
              <Badge variant="outline" className="text-[10px] w-full justify-center">
                {getRoleLabel(staffProfile.staff_role as any)}
              </Badge>
            </div>
          )}
          {collapsed && (
            <div className="flex justify-center mb-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-2 h-2 rounded-full bg-primary" />
                </TooltipTrigger>
                <TooltipContent side="right" className="text-xs">
                  {getRoleLabel(staffProfile.staff_role as any)}
                </TooltipContent>
              </Tooltip>
            </div>
          )}

          {/* Quick Actions */}
          {visibleQuickItems.length > 0 && (
            <SidebarGroup>
              <GroupLabel label="Quick Actions" group="quick" />
              <SidebarGroupContent>
                {renderItems(visibleQuickItems, 'quick')}
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Role-Based Stations */}
          {visibleStationItems.length > 0 && (
            <SidebarGroup>
              <GroupLabel label="Your Station" group="stations" />
              <SidebarGroupContent>
                {renderItems(visibleStationItems, 'stations')}
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Utilities */}
          {visibleUtilityItems.length > 0 && (
            <SidebarGroup>
              <GroupLabel label="Utilities" group="utilities" />
              <SidebarGroupContent>
                {renderItems(visibleUtilityItems, 'utilities')}
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Documentation */}
          {isItemEnabled('/staff/user-guide') && (
            <SidebarGroup>
              <GroupLabel label="Docs" group="docs" />
              <SidebarGroupContent>
                {renderItems([{ path: '/staff/user-guide', label: 'User Guide', icon: BookOpen }], 'docs')}
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Spacer */}
          <div className="flex-1" />

          {/* User info + Logout */}
          <div className="border-t border-border/50 pt-3 mt-3">
            {!collapsed && (
              <p className="text-[10px] text-muted-foreground truncate px-2 mb-2">
                {staffProfile.full_name}
              </p>
            )}
            <Button
              variant="ghost"
              className="sidebar-item-modern w-full justify-start !text-destructive hover:!bg-destructive/10"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
              {!collapsed && <span>Logout</span>}
            </Button>
          </div>
        </SidebarContent>
      </Sidebar>
    </TooltipProvider>
  );
};
