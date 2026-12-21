import React from 'react';
import {
  ArrowLeft,
  Bell,
  Calendar,
  HelpCircle,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  User,
  Users,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

import { HelpButton } from '@/components/layout/HelpButton';
import { LayoutModeToggle } from '@/components/layout/LayoutModeToggle';
import { QuickAddMenu } from '@/components/layout/QuickAddMenu';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { ReminderBell } from '@/components/team/ReminderBell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { getHelpUrl } from '@/lib/help-context';
import { cn } from '@/lib/utils';

interface StaffPageHeaderProps {
  title: string;
  actions?: React.ReactNode;
  staffName?: string;
  staffRole?: string;
  onSignOut: () => void;
  onOpenMobileMenu?: () => void;
  clinicId?: string | null;
  branchId?: string | null;
}

const roleLabels: Record<string, string> = {
  front_desk: 'Front Desk',
  receptionist: 'Receptionist',
  paramedic: 'Paramedic',
  nurse: 'Nurse',
  lab_technician: 'Lab Tech',
  pharmacist: 'Pharmacist',
  technician: 'Technician',
  billing_staff: 'Billing',
  marketing: 'Marketing',
  customer_support: 'Support',
  counsellor: 'Counsellor',
  therapist: 'Therapist',
  branch_admin: 'Branch Admin',
  manager: 'Manager',
};

// Top-level routes where the back button should be hidden
const TOP_LEVEL_ROUTES = new Set(['/staff', '/staff/', '/staff/dashboard', '/staff/calendar']);

export const StaffPageHeader: React.FC<StaffPageHeaderProps> = ({
  title,
  actions,
  staffName,
  staffRole,
  onSignOut,
  onOpenMobileMenu,
  clinicId,
  branchId,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const showBack = !TOP_LEVEL_ROUTES.has(location.pathname);

  const navQuickLinks = [
    { path: '/staff/overview', label: 'Overview', icon: LayoutDashboard },
    { path: '/staff/calendar', label: 'Calendar', icon: Calendar },
    { path: '/staff/dermasheet', label: 'DermaSheet', icon: Layers },
    { path: '/staff/patients', label: 'Patients', icon: Users },
  ];

  return (
    <header className="sticky top-0 flex-shrink-0 z-nav border-b border-border/70 bg-background/95 backdrop-blur-xl">
      <div className="h-0.5 w-full bg-gradient-to-r from-[#0a0a0a] via-emerald-500 to-[#0a0a0a]" />
      <div className="flex min-h-[60px] lg:min-h-[54px] items-center justify-between px-3 sm:px-4 gap-2">
        {/* Left: drawer / sidebar toggle + back + route title */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          {onOpenMobileMenu && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={onOpenMobileMenu}
              aria-label="Open staff menu"
              className="md:hidden min-h-[48px] min-w-[48px] rounded-xl border-border/80 bg-[#0a0a0a] text-emerald-400 hover:bg-emerald-950 hover:text-emerald-300 shrink-0"
            >
              <Menu className="h-5 w-5" />
            </Button>
          )}
          <SidebarTrigger className="hidden md:inline-flex min-h-[48px] min-w-[48px] lg:min-h-[38px] lg:min-w-[38px] rounded-xl shrink-0" />
          {showBack && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden sm:inline-flex min-h-[48px] min-w-[48px] lg:min-h-[38px] lg:min-w-[38px] rounded-xl shrink-0"
              onClick={() => navigate(-1)}
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-semibold text-foreground truncate">{title}</h1>
          </div>
        </div>

        {/* Right: top-level quick links (xl+) + quick add + notifications + account */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden xl:flex items-center gap-1 mr-1 border-r border-border/60 pr-2.5">
            {navQuickLinks.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Button
                  key={item.path}
                  type="button"
                  variant={active ? 'secondary' : 'ghost'}
                  size="sm"
                  className={cn(
                    'min-h-[38px] gap-1.5 text-xs font-medium rounded-xl px-3',
                    active && 'bg-[#0a0a0a] text-emerald-400 hover:bg-[#0a0a0a]/90',
                  )}
                  onClick={() => navigate(item.path)}
                >
                  <item.icon className={cn('h-3.5 w-3.5', active ? 'text-emerald-400' : 'text-muted-foreground')} />
                  {item.label}
                </Button>
              );
            })}
          </div>

          <div className="[&_button]:min-h-[48px] [&_button]:min-w-[48px] lg:[&_button]:min-h-[38px] lg:[&_button]:min-w-[38px] [&_button]:rounded-xl">
            <QuickAddMenu
              branchId={branchId ?? null}
              clinicId={clinicId ?? null}
              allowDoctorSelection
            />
          </div>

          <div className="hidden sm:inline-flex [&_button]:min-h-[48px] [&_button]:min-w-[48px] lg:[&_button]:min-h-[38px] lg:[&_button]:min-w-[38px] [&_button]:rounded-xl">
            <ReminderBell />
          </div>

          <div className="[&_button]:min-h-[48px] [&_button]:min-w-[48px] lg:[&_button]:min-h-[38px] lg:[&_button]:min-w-[38px] [&_button]:rounded-xl">
            <NotificationCenter />
          </div>

          <div className="hidden sm:inline-flex [&_button]:min-h-[48px] [&_button]:min-w-[48px] lg:[&_button]:min-h-[38px] lg:[&_button]:min-w-[38px] [&_button]:rounded-xl">
            <HelpButton />
          </div>

          <div className="hidden xl:inline-flex">
            <LayoutModeToggle />
          </div>

          {staffRole && (
            <Badge
              variant="outline"
              className="hidden lg:inline-flex items-center gap-1.5 border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 text-xs font-medium"
            >
              <Shield className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              {roleLabels[staffRole] || staffRole}
            </Badge>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Account menu"
                className="min-h-[48px] min-w-[48px] lg:min-h-[38px] lg:min-w-[38px] rounded-xl"
              >
                <div className="w-7 h-7 rounded-full bg-[#0a0a0a] border border-emerald-500/30 flex items-center justify-center">
                  <User className="h-3.5 w-3.5 text-emerald-400" />
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60 rounded-xl bg-popover">
              {staffName && (
                <div className="px-3 py-2 border-b mb-1">
                  <p className="text-sm font-semibold text-foreground truncate">{staffName}</p>
                  {staffRole && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">
                      {roleLabels[staffRole] || staffRole}
                    </p>
                  )}
                </div>
              )}
              <DropdownMenuItem className="min-h-[44px] rounded-lg cursor-pointer" onClick={() => navigate('/staff/overview')}>
                <LayoutDashboard className="mr-2 h-4 w-4 text-emerald-600" />
                Staff Overview
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-[44px] rounded-lg cursor-pointer" onClick={() => navigate('/staff/notifications')}>
                <Bell className="mr-2 h-4 w-4" />
                Notifications
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-[44px] rounded-lg cursor-pointer" onClick={() => navigate(getHelpUrl(location.pathname))}>
                <HelpCircle className="mr-2 h-4 w-4" />
                Help Guide
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-[44px] rounded-lg cursor-pointer" onClick={() => navigate('/staff/settings')}>
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-[44px] rounded-lg cursor-pointer text-destructive focus:text-destructive" onClick={onSignOut}>
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {actions && (
        <nav aria-label="Page actions" className="min-w-0 border-t border-border/50 bg-muted/20 px-3 sm:px-4 py-1.5">
          {/* Wrap onto a second line instead of scrolling sideways, so every option is visible (KAN-116). */}
          <div className="w-full min-w-0 flex flex-wrap items-center gap-2 [&>*]:min-w-0 [&_button]:min-h-[48px] lg:[&_button]:min-h-[38px]">
            {actions}
          </div>
        </nav>
      )}
    </header>
  );
};
