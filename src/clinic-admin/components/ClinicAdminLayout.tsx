import { StaffDeskPickerDialog } from '@/components/layout/StaffDeskPickerDialog';
import { ReactNode, useState, useEffect, useMemo, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { useClinicTrialAccess } from '@/hooks/useClinicTrialAccess';
import { VoiceNavigationProvider } from '@/contexts/VoiceNavigationContext';
import { VoiceCommandOverlayShared } from '@/components/voice/VoiceCommandOverlayShared';
import { adminVoiceCommands } from '@/clinic-admin/config/adminVoiceCommands';
import { cn } from '@/lib/utils';
import { useEdgeSwipe } from '@/hooks/useEdgeSwipe';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  LayoutDashboard,
  Calendar,
  FileText,
  Package,
  CreditCard,
  BarChart3,
  Settings,
  Palette,

  Plug,
  Building2,
  ClipboardList,
  Ticket,
  LogOut,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  Pill,
  TrendingUp,
  DollarSign,
  ShoppingCart,
  Boxes,
  Award,
  Clock,
  Activity,
  Bell,
  History,
  CalendarDays,
  ClipboardCheck,
  ArrowLeftRight,
  Globe,
  FileCheck,
  BookOpen,
  Calculator,
  Sparkles,
  AlertTriangle,
  MessageSquare,
  Stethoscope,
  FileSignature,
  Megaphone,
  Heart,
  Shield,
  UserPlus,
  PanelLeftClose,
  PanelLeftOpen,
  Tag,
  FolderTree,
  FileInput,
  Undo2,
  Users,
  Wrench,
  FlaskConical,
  Search,
  Layers,
  MapPin,
  Warehouse,
  Monitor,
  Link2,
  Crown,
  Percent,
  Trophy,
  PieChart,
  Coins,
  ListChecks,
  KeyRound,
  Microscope,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { ClinicAdminHeaderActionsProvider, useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { BranchFilterProvider, useBranchFilter } from '../hooks/useBranchFilter';
import { useAdminRoleKey } from '../hooks/useAdminRoleKey';
import { PortalRouteGate } from '@/components/access/PortalRouteGate';
import { useRouteAccess } from '@/hooks/useRouteAccess';
import { adminPortalRoutes } from '@/config/portalRouteCatalog';
import { HelpButton } from '@/components/layout/HelpButton';
import { ReminderBell } from '@/components/team/ReminderBell';
import { LanguageSelector } from '@/components/translation/LanguageSelector';
import { useClinicSetupStatus } from '../hooks/useClinicSetupStatus';



interface ClinicAdminLayoutProps {
  children: ReactNode;
}

interface NavItem {
  name: string;
  href: string;
  icon: any;
  external?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const SIDEBAR_COLLAPSED_KEY = 'clinicAdminSidebarCollapsed';

/**
 * Task-based navigation: seven things a clinic admin actually does, plus a
 * collapsed portal switcher. Every legacy screen is still reachable from the
 * hub it belongs to (and by its old URL).
 */
const sectionIcons: Record<string, typeof Calendar> = {
  home: Calendar,
  patients: Users,
  billing: CreditCard,
  inventory: Package,
  staff: Stethoscope,
  reports: BarChart3,
  marketing: Megaphone,
  settings: Settings,
  portals: ArrowLeftRight,
};

const navigationSections: (NavSection & { defaultOpen?: boolean; group: string })[] = [
  {
    title: 'Today',
    defaultOpen: true,
    group: 'home',
    items: [
      { name: 'Appointments', href: '/clinic-admin', icon: Calendar },
      { name: 'Queue & walk-ins', href: '/clinic-admin/operations-hub', icon: Ticket },
      { name: 'Dashboard', href: '/clinic-admin/dashboard', icon: LayoutDashboard },
      { name: 'Clinic & branch 360°', href: '/clinic-admin/clinic-360', icon: LayoutDashboard },
    ],
  },
  {
    title: 'Patients',
    group: 'patients',
    items: [
      { name: 'Patients', href: '/clinic-admin/patients-hub', icon: Users },
      { name: 'Leads manager', href: '/clinic-admin/leads-manager', icon: Megaphone },
      { name: 'WhatsApp AI chatbot', href: '/clinic-admin/whatsapp-ai-chatbot', icon: Megaphone },
      { name: 'WhatsApp & AI Hub', href: '/clinic-admin/whatsapp-hub', icon: MessageSquare },
      { name: 'Treatments & procedures', href: '/clinic-admin/treatments', icon: Stethoscope },
      { name: 'Consent templates', href: '/clinic-admin/consent-templates', icon: FileSignature },
      { name: 'Packages & loyalty', href: '/clinic-admin/packages', icon: Package },
    ],
  },
  {
    title: 'Money',
    group: 'billing',
    items: [
      { name: 'Billing & invoices', href: '/clinic-admin/billing-hub', icon: CreditCard },
      { name: 'Create invoice', href: '/clinic-admin/billing', icon: FileText },
      { name: 'Pricing', href: '/clinic-admin/central-pricing', icon: Crown },
    ],
  },
  {
    title: 'Stock',
    group: 'inventory',
    items: [
      { name: 'Inventory', href: '/clinic-admin/inventory-hub', icon: Boxes },
      { name: 'Pharmacy', href: '/clinic-admin/pharmacy', icon: Pill },
      { name: 'Purchase orders', href: '/clinic-admin/purchase-orders', icon: ShoppingCart },
      { name: 'Medicine masters', href: '/clinic-admin/masters-hub', icon: Boxes },
    ],
  },
  {
    title: 'People',
    group: 'staff',
    items: [
      { name: 'Doctors & staff', href: '/clinic-admin/users-hub', icon: Users },
      { name: 'Add team member', href: '/clinic-admin/team-onboarding', icon: UserPlus },
      { name: 'Branches', href: '/clinic-admin/branches', icon: Building2 },
      { name: 'Attendance settings', href: '/clinic-admin/attendance-settings', icon: Clock },
      { name: 'My attendance', href: '/clinic-admin/my-attendance', icon: ClipboardCheck },
    ],
  },
  {
    title: 'Reports',
    group: 'reports',
    items: [
      { name: 'All reports', href: '/clinic-admin/reports-hub', icon: BarChart3 },
      { name: 'AI insights', href: '/clinic-admin/ai-insights', icon: Sparkles },
      { name: 'Ask a question', href: '/clinic-admin/ai-query', icon: MessageSquare },
    ],
  },
  {
    title: 'Marketing & Growth',
    group: 'marketing',
    items: [
      { name: 'Marketing', href: '/clinic-admin/marketing', icon: Megaphone },
      { name: 'Promotional Hub', href: '/clinic-admin/marketing/promotions', icon: Sparkles },
    ],
  },
  {
    title: 'Setup',
    group: 'settings',
    items: [
      { name: 'Setup checklist', href: '/clinic-admin/onboarding-checklist', icon: ClipboardCheck },
      { name: 'Clinic settings', href: '/clinic-admin/settings', icon: Settings },
      { name: 'Branding', href: '/clinic-admin/settings/branding', icon: Palette },
      { name: 'Master data', href: '/clinic-admin/masters-hub', icon: Layers },
      { name: 'Plan & usage', href: '/clinic-admin/subscription', icon: CreditCard },
      { name: 'Clinical trials', href: '/clinic-admin/clinical-trials', icon: FlaskConical },
      { name: 'User guide', href: '/clinic-admin/user-guide', icon: BookOpen },
    ],
  },
  {
    title: 'Switch portal',
    defaultOpen: false,
    group: 'portals',
    items: [
      { name: 'Doctor Portal', href: '/doctor', icon: Stethoscope },
      { name: 'Staff Portal', href: '/staff/calendar', icon: ClipboardCheck, external: false },
      { name: 'Kiosk Portal', href: '/kiosk', icon: Monitor },
      { name: 'Dermatoscope', href: '/dermatoscope', icon: Microscope },
      { name: 'GP Portal', href: '/gp', icon: UserPlus },
      { name: 'Academy', href: '/academy', icon: BookOpen },
      { name: 'Lab Portal', href: '/clinic-admin/lab-orders', icon: FlaskConical },
    ],
  },
];


// Extended trial nav items shown only when clinic is approved
const trialSubItems = [
  { name: 'Trial Subjects', href: '/clinic-admin/clinical-trials/subjects', icon: Users },
  { name: 'Adverse Events', href: '/clinic-admin/clinical-trials/adverse-events', icon: AlertTriangle },
  { name: 'Concordance', href: '/clinic-admin/clinical-trials/concordance', icon: Activity },
  { name: 'Trial Dashboard', href: '/clinic-admin/clinical-trials/dashboard', icon: LayoutDashboard },
];

const groupDotColors: Record<string, string> = {
  portals: 'bg-primary',
  home: 'bg-primary',
  operations: 'bg-[hsl(var(--sidebar-group-operations))]',
  patients: 'bg-[hsl(var(--sidebar-group-patients))]',
  billing: 'bg-[hsl(var(--sidebar-group-billing))]',
  inventory: 'bg-[hsl(var(--sidebar-group-inventory))]',
  marketing: 'bg-[hsl(var(--sidebar-group-marketing))]',
  staff: 'bg-[hsl(var(--sidebar-group-staff))]',
  masters: 'bg-[hsl(var(--sidebar-group-masters))]',
  reports: 'bg-[hsl(var(--sidebar-group-reports))]',
  enterprise: 'bg-[hsl(var(--sidebar-group-enterprise))]',
  ai: 'bg-[hsl(var(--sidebar-group-ai))]',
  trials: 'bg-[hsl(var(--sidebar-group-ai))]',
  settings: 'bg-[hsl(var(--sidebar-group-settings))]',
};

const activeClassMap: Record<string, string> = {
  portals: 'sidebar-item-active-home',
  home: 'sidebar-item-active-home',
  operations: 'sidebar-item-active-operations',
  patients: 'sidebar-item-active-patients',
  billing: 'sidebar-item-active-billing',
  inventory: 'sidebar-item-active-inventory',
  marketing: 'sidebar-item-active-marketing',
  staff: 'sidebar-item-active-staff',
  masters: 'sidebar-item-active-masters',
  reports: 'sidebar-item-active-reports',
  enterprise: 'sidebar-item-active-enterprise',
  ai: 'sidebar-item-active-ai',
  trials: 'sidebar-item-active-ai',
  settings: 'sidebar-item-active-settings',
};

// Get page title from current path
/** Turn "/clinic-admin/reports/tax-summary" into "Tax Summary". */
const titleFromPath = (pathname: string): string => {
  const last = pathname.split('/').filter(Boolean).pop() || '';
  if (!last || last === 'clinic-admin') return 'Dashboard';
  return last
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

const getPageTitle = (pathname: string): string => {
  for (const section of navigationSections) {
    for (const item of section.items) {
      if (pathname === item.href) return item.name;
    }
  }
  // Pages that are not in the sidebar (most reports) name themselves from the
  // URL, so the single top bar always shows the actual screen, not its section.
  return titleFromPath(pathname);
};

// Inner layout that can access the header actions context
const ClinicAdminLayoutInner = ({ children }: ClinicAdminLayoutProps) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [deskPickerOpen, setDeskPickerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [expandedSection, setExpandedSection] = useState<string | null>(() => {
    const def = navigationSections.find(s => s.defaultOpen);
    return def ? def.title : null;
  });
  const hoverTimerRef = useRef<number | null>(null);
  const clearHoverTimer = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };
  useEffect(() => () => clearHoverTimer(), []);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { clinic } = useClinic();
  const isSettingsPage = location.pathname === '/clinic-admin/settings';
  const settingsSetup = useClinicSetupStatus(isSettingsPage ? clinic?.id || null : null);
  const { status: trialStatus } = useClinicTrialAccess(clinic?.id || null);
  const { actions } = useClinicAdminHeaderActions();
  const { branches, selectedBranchId, setSelectedBranchId, loading: branchesLoading, isMultiBranch } = useBranchFilter();
  const { roleKey: adminRoleKey } = useAdminRoleKey();
  const isMobile = useIsMobile();

  // Phones: drag in from the left edge to open the menu, drag left to close.
  useEdgeSwipe({
    enabled: isMobile,
    isOpen: sidebarOpen,
    onOpen: () => setSidebarOpen(true),
    onClose: () => setSidebarOpen(false),
  });

  // Dynamically extend trials section when approved
  const baseSections = useMemo(() => {
    if (trialStatus !== 'approved') return navigationSections;
    return navigationSections.map(section => {
      if (section.group === 'trials') {
        return { ...section, items: [...section.items, ...trialSubItems] };
      }
      return section;
    });
  }, [trialStatus]);

  // Filter nav items by access matrix for the current admin role
  const { isRouteEnabled, loading: accessLoading } = useRouteAccess(adminRoleKey);
  const effectiveSections = useMemo(() => {
    const branchAware = baseSections.map((section) => ({
      ...section,
      // Branch Management is hidden from nav for single-branch clinics (route stays reachable).
      items: section.items.filter((item) =>
        item.href === '/clinic-admin/branches' ? isMultiBranch : true
      ),
    }));
    if (accessLoading || !adminRoleKey) return branchAware.filter((s) => s.items.length > 0);
    return branchAware
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => {
          const def = adminPortalRoutes.find((r) => r.href === item.href);
          if (!def) return true; // unknown (e.g. portal switcher) — always show
          return isRouteEnabled(def.key);
        }),
      }))
      .filter((section) => section.items.length > 0);
  }, [baseSections, isRouteEnabled, accessLoading, adminRoleKey, isMultiBranch]);

  const pageTitle = getPageTitle(location.pathname);

  const toggleCollapsed = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next)); } catch {}
      return next;
    });
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const toggleSection = (title: string) => {
    setExpandedSection(prev => (prev === title ? null : title));
  };

  const isActiveItem = (href: string) => {
    return location.pathname === href || 
      (href !== '/clinic-admin' && location.pathname.startsWith(href));
  };

  useEffect(() => {
    const activeSec = effectiveSections.find(s => s.items.some(item => isActiveItem(item.href)));
    if (activeSec) {
      setExpandedSection(activeSec.title);
    }
  }, [location.pathname]);

  return (
    <TooltipProvider delayDuration={0}>
      <StaffDeskPickerDialog open={deskPickerOpen} onOpenChange={setDeskPickerOpen} />
      <div className="h-screen overflow-hidden bg-background">
        {/* Mobile sidebar backdrop */}
        {sidebarOpen && (
          <div 
            className="fixed inset-0 z-40 bg-black/50 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-nav border-r border-stone-200 bg-[#FCFCFB] transform transition-[width,transform] duration-200 ease-out md:translate-x-0",
            sidebarCollapsed ? "md:w-14" : "md:w-64",
            "w-64",
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          )}
          onMouseEnter={() => {
            clearHoverTimer();
            if (sidebarCollapsed) {
              hoverTimerRef.current = window.setTimeout(() => {
                setSidebarCollapsed(false);
              }, 90);
            }
          }}
          onMouseLeave={() => {
            clearHoverTimer();
            hoverTimerRef.current = window.setTimeout(() => {
              setSidebarCollapsed(true);
              try { localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'true'); } catch {}
            }, 180);
          }}
        >
          <div className="flex flex-col h-full">
            {/* Logo & Toggle */}
            <div className="flex items-center justify-between h-12 px-3 border-b border-border/50">
              <div className="flex items-center gap-2 min-w-0">
                <img 
                  src={MEDIKNO_LOGO_URL}
                  alt="Medikno"
                  className="h-6 w-6 rounded-md object-contain flex-shrink-0"
                />
                {!sidebarCollapsed && (
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-foreground tracking-tight">Medikno</span>
                    <div className="text-[9px] text-muted-foreground uppercase tracking-widest">Clinic Admin</div>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden h-7 w-7"
                  onClick={() => setSidebarOpen(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Clinic Info */}
            {clinic && (
              <div className={cn(
                "flex items-center border-b border-border/50",
                sidebarCollapsed ? "justify-center px-2 py-2" : "gap-2 px-3 py-2"
              )}>
                <Avatar className="h-7 w-7 rounded-lg flex-shrink-0">
                  {clinic.clinic_logo_url ? (
                    <AvatarImage src={clinic.clinic_logo_url} alt={clinic.clinic_name} className="rounded-lg object-cover" />
                  ) : null}
                  <AvatarFallback className="rounded-lg bg-primary/10 text-primary text-[10px] font-semibold">
                    {clinic.clinic_name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                {!sidebarCollapsed && (
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{clinic.clinic_name}</p>
                    <p className="text-[10px] text-muted-foreground">{clinic.clinic_code}</p>
                  </div>
                )}
              </div>
            )}

            {/* Navigation */}
            <nav className="flex-1 px-2 py-2.5 overflow-y-auto no-scrollbar">
              <div className={cn(sidebarCollapsed ? "flex flex-col items-center gap-1.5" : "space-y-1.5")}>
                {effectiveSections.map((section) => {
                  const hasActiveItem = section.items.some(item => isActiveItem(item.href));
                  const isExpanded = expandedSection === section.title;
                  const SectionIcon = sectionIcons[section.group] || Settings;

                  if (sidebarCollapsed) {
                    return (
                      <Tooltip key={section.title}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            aria-label={section.title}
                            onClick={() => {
                              clearHoverTimer();
                              setExpandedSection(section.title);
                              setSidebarCollapsed(false);
                            }}
                            className={cn(
                              "w-9 h-9 rounded-xl flex items-center justify-center transition-colors border",
                              hasActiveItem
                                ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                                : "bg-stone-100/80 text-stone-700 border-stone-200/80 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200"
                            )}
                          >
                            <SectionIcon className="h-4 w-4" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="right" className="font-medium text-xs">
                          {section.title}
                        </TooltipContent>
                      </Tooltip>
                    );
                  }
                  
                  return (
                    <div
                      key={section.title}
                      className={cn(
                        "rounded-xl border transition-colors duration-150",
                        hasActiveItem
                          ? "bg-white border-stone-300 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                          : "bg-white border-stone-200/80 hover:border-stone-300"
                      )}
                    >
                      {/* Section Header */}
                      <button
                        type="button"
                        onClick={() => toggleSection(section.title)}
                        aria-expanded={isExpanded}
                        aria-controls={`nav-section-${section.group}`}
                        className="group/nav w-full flex items-center gap-2 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-stone-50/80"
                      >
                        <div
                          className={cn(
                            "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors border",
                            hasActiveItem
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-stone-100 text-stone-700 border-stone-200 group-hover/nav:bg-white group-hover/nav:text-slate-900"
                          )}
                        >
                          <SectionIcon className="h-4 w-4" />
                        </div>
                        <span
                          className={cn(
                            "flex-1 truncate text-[13px] leading-tight",
                            hasActiveItem ? "font-semibold text-slate-900" : "font-medium text-slate-800"
                          )}
                        >
                          {section.title}
                        </span>
                        <span className="text-[11px] font-semibold text-stone-600 bg-stone-100 border border-stone-200 rounded-md px-1.5 py-0.5 tabular-nums shrink-0 leading-none">
                          {section.items.length}
                        </span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 shrink-0 text-stone-500 transition-transform duration-200",
                            isExpanded && "rotate-180 text-emerald-700"
                          )}
                        />
                      </button>

                      {/* Section Items */}
                      <div
                        id={`nav-section-${section.group}`}
                        className={cn(
                          "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
                          isExpanded
                            ? "grid-rows-[1fr] opacity-100 visible"
                            : "grid-rows-[0fr] opacity-0 invisible"
                        )}
                      >
                        <div className="overflow-hidden">
                          <ul className="px-1.5 pb-1.5 pt-1 space-y-0.5 border-t border-stone-100">
                            {section.items.map((item) => {
                              const isActive = isActiveItem(item.href);
                              return (
                                <li key={item.name}>
                                  <Link
                                    to={item.href}
                                    onClickCapture={(e) => { if (item.name === 'Staff Portal') { e.preventDefault(); setDeskPickerOpen(true); } }}
                                    target={section.group === 'portals' && (item as NavItem).external !== false ? '_blank' : undefined}
                                    className={cn(
                                      "w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-all duration-150",
                                      isActive
                                        ? "bg-emerald-600 text-white font-medium shadow-sm"
                                        : "text-stone-700 hover:bg-emerald-50 hover:text-emerald-800"
                                    )}
                                    onClick={() => setSidebarOpen(false)}
                                  >
                                    <item.icon
                                      className={cn(
                                        "h-3.5 w-3.5 flex-shrink-0",
                                        isActive ? "text-white" : "text-stone-500"
                                      )}
                                    />
                                    <span className="truncate">{item.name}</span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </nav>
          </div>
        </aside>

        {/* Main content */}
        <div className={cn(
          "flex flex-col h-full min-w-0 transition-[padding] duration-200 ease-out",
          sidebarCollapsed ? "md:pl-14" : "md:pl-64"
        )}>
          {/* Header */}
          <header className="shrink-0 z-30 header-frosted">
            <div className="flex items-center justify-between h-12 px-4 gap-2">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden h-8 w-8 shrink-0"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu className="h-4 w-4" />
              </Button>
              <div className="min-w-0">
                <h1 className="text-sm font-semibold text-foreground truncate">{isSettingsPage && clinic ? clinic.clinic_name : pageTitle}</h1>
                {isSettingsPage && clinic && <p className="text-xs text-muted-foreground truncate">Settings · {clinic.clinic_code}</p>}
              </div>
              {isSettingsPage && !settingsSetup.loading && <Button asChild variant="ghost" size="sm" className="hidden xl:inline-flex"><Link to="/clinic-admin/setup-wizard">Setup {settingsSetup.completionPercentage}%</Link></Button>}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isMultiBranch && branches.length > 0 && (
                <Select
                  value={selectedBranchId || 'all'}
                  onValueChange={(v) => setSelectedBranchId(v === 'all' ? null : v)}
                >
                  <SelectTrigger className="w-[130px] sm:w-[160px] lg:w-[180px] h-8 shrink-0">
                    <Building2 className="h-4 w-4 mr-2 text-muted-foreground shrink-0" />
                    <SelectValue placeholder="All Branches" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Branches</SelectItem>
                    {branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.branch_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <LanguageSelector variant="compact" />
              <ReminderBell />
              <HelpButton />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="flex items-center gap-2 h-9 px-2">
                    <Avatar className="h-7 w-7">
                      <AvatarImage src="" />
                      <AvatarFallback>
                        {user?.email?.charAt(0).toUpperCase() || 'A'}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden xl:inline-block text-sm font-medium max-w-[120px] truncate">
                      {user?.email?.split('@')[0]}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>My Account</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate('/doctor/dashboard')}>
                    <Stethoscope className="mr-2 h-4 w-4" />
                    Doctor Portal
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/clinic-admin/settings')}>
                    <Settings className="mr-2 h-4 w-4" />
                    Settings
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                    <LogOut className="mr-2 h-4 w-4" />
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            </div>
            {actions && (
              <nav aria-label="Page actions" className="min-w-0 border-t border-border/50 px-4 py-1">
                {/* Wrap onto additional lines instead of scrolling sideways, so every option is visible (KAN-116). */}
                <div className="w-full min-w-0 flex flex-wrap items-center gap-2 [&>*]:min-w-0">
                  {actions}
                </div>
              </nav>
            )}
          </header>

          {/* Page content */}
          <main className={location.pathname.startsWith('/clinic-admin/appointments')
            ? "flex-1 min-h-0 overflow-hidden px-4 pt-2 pb-2 tab-container tab-dense"
            : "flex-1 min-h-0 overflow-auto px-6 pt-3 pb-6 md:px-6 tab-container tab-dense"}>
            <div className={location.pathname.startsWith('/clinic-admin/appointments') ? "w-full h-full flex flex-col min-h-0" : "w-full"}>
              <PortalRouteGate roleKey={adminRoleKey} fallbackHref="/clinic-admin">
                {children}
              </PortalRouteGate>
            </div>
          </main>

        </div>
      </div>
    </TooltipProvider>
  );
};

const adminVoiceConfig = {
  commands: adminVoiceCommands,
  role: 'clinic_admin',
  signOutRoute: '/login',
  settingsKey: 'voiceSettings_clinic_admin',
};

// Main layout component that provides the context
export const ClinicAdminLayout = ({ children }: ClinicAdminLayoutProps) => {
  return (
    <VoiceNavigationProvider config={adminVoiceConfig}>
      <ClinicAdminHeaderActionsProvider>
        <BranchFilterProvider>
          <ClinicAdminLayoutInner>{children}</ClinicAdminLayoutInner>
        </BranchFilterProvider>
      </ClinicAdminHeaderActionsProvider>
      <VoiceCommandOverlayShared />
    </VoiceNavigationProvider>
  );
};
