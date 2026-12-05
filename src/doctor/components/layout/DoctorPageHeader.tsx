/* eslint-disable no-restricted-syntax -- portal shell header or full-screen state; its own title is intentional */
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { User, MapPin, LogOut, Menu, Settings, Lock } from 'lucide-react';
import { useActivePractitioner } from '@/contexts/ActivePractitionerContext';
import { LayoutModeToggle } from '@/components/layout/LayoutModeToggle';
import { useNavigate } from 'react-router-dom';
import { VoiceStatusIndicator } from '@/doctor/components/voice/VoiceStatusIndicator';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { QuickAddMenu } from '@/components/layout/QuickAddMenu';
import { HelpButton } from '@/components/layout/HelpButton';
import { ReminderBell } from '@/components/team/ReminderBell';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { MobilePageActionsFAB } from '@/doctor/components/layout/MobilePageActionsFAB';
import { DoctorHubTabs } from '@/doctor/components/layout/DoctorHubTabs';
import { HeaderPatientSearch } from '@/doctor/components/layout/HeaderPatientSearch';
import { LanguageSelector } from '@/components/translation/LanguageSelector';

interface Branch {
  id: string;
  branch_name: string;
}

interface DoctorPageHeaderProps {
  title: string;
  actions?: React.ReactNode;
  breadcrumb?: React.ReactNode;
  branches: Branch[];
  selectedBranchId: string;
  onBranchChange: (id: string) => void;
  orientation: 'vertical' | 'horizontal';
  onSignOut: () => void;
  unreadCount?: number;
}

export const DoctorPageHeader: React.FC<DoctorPageHeaderProps> = ({
  title,
  actions,
  breadcrumb,
  branches,
  selectedBranchId,
  onBranchChange,
  orientation,
  onSignOut,
  unreadCount = 0,
}) => {
  const navigate = useNavigate();
  const { lock, activePractitioner } = useActivePractitioner();

  // Mobile/Vertical orientation — single compact row with logo + branch + menu
  if (orientation === 'vertical') {
    return <MobileDoctorHeader
      title={title}
      breadcrumb={breadcrumb}
      branches={branches}
      selectedBranchId={selectedBranchId}
      onBranchChange={onBranchChange}
      actions={actions}
      onSignOut={onSignOut}
      navigate={navigate}
    />;
  }



  // Desktop header — Row 1: brand + 4 hubs | branch + alerts + doctor chip.
  // Row 2 (only when the page provides tools): one clean full-width toolbar.
  return (
    <header className="header-frosted flex-shrink-0 z-nav border-b border-border/40">
      <div className="flex items-center gap-3 h-12 px-3 md:px-4">
        <button
          onClick={() => navigate('/doctor')}
          className="shrink-0 flex items-center"
          aria-label="Medikno home"
          type="button"
        >
          <MediKnoLogo size="xs" animated={false} />
        </button>
        <DoctorHubTabs className="shrink-0" />

        <div className="flex-1 flex justify-center min-w-0 overflow-hidden">
          <HeaderPatientSearch className="w-full min-w-0 max-w-[220px] xl:max-w-sm" />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {branches.length > 0 && (
            <Select value={selectedBranchId} onValueChange={onBranchChange}>
              <SelectTrigger className="h-8 w-[150px] rounded-full bg-muted/50 border-border/30 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                  <SelectValue placeholder="All Branches" />
                </div>
              </SelectTrigger>
              <SelectContent className="bg-popover rounded-xl">
                <SelectItem value="all">All Branches</SelectItem>
                {branches.map(branch => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.branch_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <LanguageSelector variant="compact" />
          <ReminderBell /><NotificationCenter />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 gap-1.5 pl-1 pr-2 rounded-full">
                <div className="w-6 h-6 rounded-full bg-primary/10 ring-2 ring-primary/20 flex items-center justify-center relative shrink-0">
                  <User className="h-3 w-3 text-primary" />
                  <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-scoring-excellent ring-2 ring-background" />
                </div>
                <span className="hidden 2xl:inline text-xs font-medium max-w-[110px] truncate">
                  {activePractitioner?.name || 'My account'}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 bg-popover rounded-xl">
              {activePractitioner && (
                <div className="px-2 py-1.5 text-xs text-muted-foreground">
                  Working as <span className="font-medium text-foreground">{activePractitioner.name}</span>
                </div>
              )}
              <DropdownMenuItem onClick={() => navigate('/doctor/settings')} className="rounded-lg">
                <User className="mr-2 h-4 w-4" />
                Profile Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={lock} className="rounded-lg">
                <Lock className="mr-2 h-4 w-4" />
                Lock / Switch Doctor
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onSignOut} className="rounded-lg text-destructive">
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
              </DropdownMenuItem>
              <div className="mt-1 border-t border-border/50 pt-1 px-2 flex items-center gap-1">
                <VoiceStatusIndicator />
                <QuickAddMenu branchId={selectedBranchId === 'all' ? null : selectedBranchId} />
                <HelpButton />
                <LayoutModeToggle />
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {actions && (
        <div className="border-t border-border/30 px-3 md:px-4 py-1.5">
          {/* Wrap onto additional lines instead of scrolling sideways, so every option is visible (KAN-116). */}
          <div className="w-full min-w-0 flex flex-wrap items-center gap-2 [&>*]:min-w-0">
            {actions}
          </div>
        </div>
      )}
    </header>
  );
};



interface MobileHeaderProps {
  title: string;
  breadcrumb?: React.ReactNode;
  branches: Branch[];
  selectedBranchId: string;
  onBranchChange: (id: string) => void;
  actions?: React.ReactNode;
  onSignOut: () => void;
  navigate: ReturnType<typeof useNavigate>;
}

const MobileDoctorHeader: React.FC<MobileHeaderProps> = ({
  title, breadcrumb, branches, selectedBranchId, onBranchChange, actions, onSignOut, navigate,
}) => {
  const [open, setOpen] = useState(false);
  const { lock, activePractitioner } = useActivePractitioner();
  const selectedBranch = branches.find(b => b.id === selectedBranchId);
  const branchLabel = selectedBranchId === 'all' ? 'All' : (selectedBranch?.branch_name || 'Branch');

  return (
    <>
    <header className="fixed top-0 left-0 right-0 header-frosted flex-shrink-0 z-nav h-12 border-b border-border/40">
      <div className="flex items-center gap-2 h-12 px-3">
        <button
          onClick={() => navigate('/doctor')}
          className="flex items-center gap-1.5 shrink-0"
          aria-label="Medikno home"
        >
          <MediKnoLogo size="xs" animated={false} />
        </button>

        <div className="flex flex-col min-w-0 flex-1 pl-2 border-l border-border/40 ml-1">
          {breadcrumb}
          <h1 className="text-sm font-semibold text-foreground truncate leading-tight">{title}</h1>
        </div>

        {branches.length > 0 && (
          <Select value={selectedBranchId} onValueChange={onBranchChange}>
            <SelectTrigger
              className="h-8 w-auto max-w-[110px] gap-1 px-2 text-xs rounded-full bg-muted/60 border-border/30 shrink-0"
              aria-label="Branch"
            >
              <MapPin className="h-3 w-3 text-primary shrink-0" />
              <span className="truncate">{branchLabel}</span>
            </SelectTrigger>
            <SelectContent className="bg-popover rounded-xl">
              <SelectItem value="all">All Branches</SelectItem>
              {branches.map(branch => (
                <SelectItem key={branch.id} value={branch.id}>
                  {branch.branch_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full shrink-0" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-72 p-0 flex flex-col overflow-x-hidden">
            <SheetHeader className="px-4 py-4 border-b border-border/40">
              <SheetTitle className="flex items-center gap-2 text-base">
                <MediKnoLogo size="xs" animated={false} />
                <span>Medikno</span>
              </SheetTitle>
            </SheetHeader>

            <div className="flex-1 overflow-y-auto py-2">
              <div className="px-4 py-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <div className="flex flex-col items-center gap-1 text-[10px] text-muted-foreground">
                  <ReminderBell /><NotificationCenter />
                  <span>Alerts</span>
                </div>
                <div className="flex flex-col items-center gap-1 text-[10px] text-muted-foreground">
                  <QuickAddMenu branchId={selectedBranchId === 'all' ? null : selectedBranchId} />
                  <span>Quick Add</span>
                </div>
                <div className="flex flex-col items-center gap-1 text-[10px] text-muted-foreground">
                  <VoiceStatusIndicator />
                  <span>Voice</span>
                </div>
                <div className="flex flex-col items-center gap-1 text-[10px] text-muted-foreground">
                  <LayoutModeToggle />
                  <span>Layout</span>
                </div>
              </div>


              <div className="border-t border-border/40 mt-3 pt-2 px-2">
                <button
                  onClick={() => { setOpen(false); navigate('/doctor/settings'); }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-muted text-sm text-foreground"
                >
                  <Settings className="h-4 w-4 text-muted-foreground" />
                  Profile Settings
                </button>
                <button
                  onClick={() => { setOpen(false); lock(); }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-muted text-sm text-foreground"
                >
                  <Lock className="h-4 w-4 text-muted-foreground" />
                  {activePractitioner ? `Switch from ${activePractitioner.name}` : 'Lock / Switch Doctor'}
                </button>
                <button
                  onClick={() => { setOpen(false); onSignOut(); }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-destructive/10 text-sm text-destructive"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
    <MobilePageActionsFAB actions={actions} />
    </>
  );
};
