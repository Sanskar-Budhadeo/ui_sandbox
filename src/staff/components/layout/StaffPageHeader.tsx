import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { User, LogOut, Shield, ArrowLeft, Calendar, Layers, Users } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { LayoutModeToggle } from '@/components/layout/LayoutModeToggle';
import { HelpButton } from '@/components/layout/HelpButton';
import { QuickAddMenu } from '@/components/layout/QuickAddMenu';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';

interface StaffPageHeaderProps {
  title: string;
  actions?: React.ReactNode;
  staffName?: string;
  staffRole?: string;
  onSignOut: () => void;
  clinicId?: string | null;
  branchId?: string | null;
}

const roleLabels: Record<string, string> = {
  front_desk: 'Front Desk',
  paramedic: 'Paramedic',
  nurse: 'Nurse',
  lab_technician: 'Lab Tech',
  pharmacist: 'Pharmacist',
  technician: 'Technician',
  billing_staff: 'Billing',
  marketing: 'Marketing',
  customer_support: 'Support',
  branch_admin: 'Branch Admin',
};

// Top-level routes where the back button should be hidden
const TOP_LEVEL_ROUTES = new Set(['/staff', '/staff/', '/staff/dashboard', '/staff/calendar']);

export const StaffPageHeader: React.FC<StaffPageHeaderProps> = ({
  title,
  actions,
  staffName,
  staffRole,
  onSignOut,
  clinicId,
  branchId,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const showBack = !TOP_LEVEL_ROUTES.has(location.pathname);

  return (
    <header className="header-frosted flex-shrink-0 z-nav">
      <div className="flex items-center justify-between h-12 px-4 gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <SidebarTrigger />
          {showBack && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => navigate(-1)}
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          <h1 className="text-xl font-semibold text-foreground truncate">{title}</h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
            {/* Top-level quick nav for clinical/operational staff (KAN-133) */}
            <div className="hidden md:flex items-center gap-1 mr-1 border-r pr-2">
              <Button
                variant={location.pathname === '/staff/calendar' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-8 gap-1.5 text-xs font-medium"
                onClick={() => navigate('/staff/calendar')}
              >
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                Calendar
              </Button>
              <Button
                variant={location.pathname === '/staff/dermasheet' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-8 gap-1.5 text-xs font-medium"
                onClick={() => navigate('/staff/dermasheet')}
              >
                <Layers className="h-3.5 w-3.5 text-primary" />
                DermaSheet
              </Button>
              <Button
                variant={location.pathname === '/staff/patients' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-8 gap-1.5 text-xs font-medium"
                onClick={() => navigate('/staff/patients')}
              >
                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                Patients
              </Button>
            </div>

            <QuickAddMenu
              branchId={branchId ?? null}
              clinicId={clinicId ?? null}
              allowDoctorSelection
            />
            <NotificationCenter />

            <HelpButton />
            <LayoutModeToggle />

            {staffRole && (
              <Badge variant="secondary" className="hidden sm:flex items-center gap-1">
                <Shield className="h-3 w-3" />
                {roleLabels[staffRole] || staffRole}
              </Badge>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                    <User className="h-3 w-3 text-muted-foreground" />
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 bg-popover">
                {staffName && (
                  <div className="px-2 py-1.5 text-sm font-medium text-foreground border-b mb-1">
                    {staffName}
                  </div>
                )}
                <DropdownMenuItem onClick={() => navigate('/staff/settings')}>
                  <User className="mr-2 h-4 w-4" />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onSignOut}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
        </div>
      </div>
      {actions && (
        <nav aria-label="Page actions" className="min-w-0 border-t border-border/50 px-4 py-1">
          {/* Wrap onto a second line instead of scrolling sideways, so every option is visible (KAN-116). */}
          <div className="w-full min-w-0 flex flex-wrap items-center gap-2 [&>*]:min-w-0">
            {actions}
          </div>
        </nav>
      )}
    </header>
  );
};
