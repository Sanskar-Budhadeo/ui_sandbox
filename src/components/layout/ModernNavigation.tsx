import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  ScanLine,
  FileText,
  User,
  Sparkles,
  Stethoscope,
  Pill,
  FolderOpen,
  Calendar,
  Wallet,
  ReceiptIndianRupee,
  Gift,
  MessageSquare,
  Bell,
  Settings,
  History,
  Utensils,
  Activity,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { useAuth } from '@/consumer/hooks/useAuth';

type NavItem = {
  name: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
  matchPaths?: string[];
};

type NavSection = {
  title: string;
  items: NavItem[];
};

// Primary segmented tabs (always pinned at top)
const primaryTabs: NavItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  {
    name: 'Scan',
    href: '/scan',
    icon: ScanLine,
    badge: 'AI',
    matchPaths: ['/scan', '/quick-scan'],
  },
  {
    name: 'Reports',
    href: '/reports',
    icon: FileText,
    matchPaths: [
      '/reports',
      '/report',
      '/skin-analysis',
      '/hair-analysis',
      '/hair-product-analysis',
      '/medicine-analysis',
      '/cosmetic-analysis',
    ],
  },
  {
    name: 'Diet',
    href: '/diet',
    icon: Utensils,
    badge: 'New',
    matchPaths: ['/diet'],
  },
  { name: 'Lifestyle', href: '/lifestyle', icon: Activity, matchPaths: ['/lifestyle'] },
  { name: 'History', href: '/my-journey', icon: History },
  {
    name: 'Profile',
    href: '/profile',
    icon: User,
    matchPaths: ['/profile', '/settings'],
  },
];

const secondarySections: NavSection[] = [
  {
    title: 'Health',
    items: [
      { name: 'Doctor Visits', href: '/doctor-visits', icon: Stethoscope },
      { name: 'Prescriptions', href: '/prescriptions', icon: Pill },
      { name: 'Documents', href: '/my-documents', icon: FolderOpen },
    ],
  },
  {
    title: 'Services',
    items: [
      { name: 'Book Appointment', href: '/book-appointment', icon: Calendar },
      { name: 'Bills & Payments', href: '/bills', icon: ReceiptIndianRupee },
      { name: 'Wallet', href: '/wallet', icon: Wallet },
      { name: 'Loyalty', href: '/loyalty', icon: Gift },
      { name: 'Messages', href: '/messages', icon: MessageSquare },
    ],
  },
  {
    title: 'Account',
    items: [
      { name: 'Notifications', href: '/notifications', icon: Bell },
    ],
  },
];

const isItemActive = (item: NavItem, pathname: string): boolean => {
  const candidates = item.matchPaths ?? [item.href];
  return candidates.some(
    (p) => pathname === p || (p !== '/' && pathname.startsWith(`${p}/`)),
  );
};

export const SIDEBAR_RAIL_WIDTH = 64; // collapsed width in px (matches w-16)
export const SIDEBAR_EXPANDED_WIDTH = 240; // expanded width in px (matches w-60)

export const ModernNavigation = () => {
  const location = useLocation();
  const { user } = useAuth();

  const initials = (user?.email?.[0] || 'U').toUpperCase();
  const displayName = user?.user_metadata?.full_name
    || user?.user_metadata?.name
    || (user?.email ? user.email.split('@')[0] : 'Guest');

  return (
    <nav
      data-sidebar="rail"
      aria-label="Primary navigation"
      className={cn(
        'peer/sidenav group/sidebar fixed left-0 top-0 bottom-0 z-nav flex flex-col',
        'border-r border-neutral-100 bg-card',
        // Width: collapsed by default, expand on hover or keyboard focus
        'w-16 hover:w-60 focus-within:w-60',
        'transition-[width] duration-300 ease-out',
        'shadow-none hover:shadow-2xl focus-within:shadow-2xl',
        'overflow-hidden',
      )}
    >
      {/* Logo — icon always visible, wordmark fades in when expanded */}
      <NavLink
        to="/dashboard"
        className="flex h-16 items-center border-b border-neutral-100 px-3 shrink-0"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-10 h-10 rounded-xl bg-card ring-1 ring-border flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
            <img
              src={MEDIKNO_LOGO_URL}
              alt="Medikno"
              className="w-8 h-8 object-contain"
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-scoring-excellent border-2 border-card" />
          </div>
          <div
            className={cn(
              'flex flex-col leading-none whitespace-nowrap min-w-0',
              'opacity-0 -translate-x-1 transition-all duration-200 delay-75',
              'group-hover/sidebar:opacity-100 group-hover/sidebar:translate-x-0',
              'group-focus-within/sidebar:opacity-100 group-focus-within/sidebar:translate-x-0',
            )}
          >
            <span className="text-[15px] font-semibold text-foreground tracking-tight">
              Medikno
            </span>
            <span className="text-[9px] text-muted-foreground/80 uppercase tracking-[0.2em] mt-0.5">
              Wellness
            </span>
          </div>
        </div>
      </NavLink>

      {/* Items */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-4">
        {/* Primary segmented tabs */}
        <div
          role="tablist"
          aria-label="Primary"
          className="rounded-2xl bg-neutral-50 p-1 space-y-0.5"
        >
          {primaryTabs.map((item) => {
            const active = isItemActive(item, location.pathname);
            return (
              <NavLink
                key={item.href}
                to={item.href}
                role="tab"
                aria-selected={active}
                title={item.name}
                className={cn(
                  'group/item relative flex items-center gap-3 rounded-xl py-2 text-[13px] font-medium transition-colors',
                  'pl-3 pr-2',
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="primary-tab-bg"
                    className="absolute inset-0 rounded-xl bg-card shadow-sm ring-1 ring-neutral-200/60"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
                <span
                  className={cn(
                    'relative z-10 h-4 w-0.5 rounded-r-full transition-colors -ml-1.5 mr-0.5',
                    active ? 'bg-scoring-excellent' : 'bg-transparent',
                  )}
                />
                <item.icon
                  className={cn(
                    'relative z-10 h-4 w-4 shrink-0 transition-colors',
                    active ? 'text-scoring-excellent' : 'text-muted-foreground',
                  )}
                />
                <span
                  className={cn(
                    'relative z-10 flex-1 truncate whitespace-nowrap',
                    'opacity-0 transition-opacity duration-200 delay-75',
                    'group-hover/sidebar:opacity-100 group-focus-within/sidebar:opacity-100',
                    active && 'font-semibold',
                  )}
                >
                  {item.name}
                </span>
                {item.badge && (
                  <span
                    className={cn(
                      'relative z-10 inline-flex items-center text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md',
                      'opacity-0 transition-opacity duration-200 delay-75',
                      'group-hover/sidebar:opacity-100 group-focus-within/sidebar:opacity-100',
                      active
                        ? 'bg-scoring-excellent/10 text-scoring-excellent'
                        : 'bg-neutral-100 text-muted-foreground',
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Secondary nav groups */}
        {secondarySections.map((section) => (
          <div key={section.title} className="mt-5">
            <h3
              className={cn(
                'px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70 whitespace-nowrap',
                'opacity-0 transition-opacity duration-200',
                'group-hover/sidebar:opacity-100 group-focus-within/sidebar:opacity-100',
              )}
            >
              {section.title}
            </h3>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = isItemActive(item, location.pathname);
                return (
                  <NavLink
                    key={item.href}
                    to={item.href}
                    title={item.name}
                    className={cn(
                      'group/item relative flex items-center gap-3 rounded-xl pl-3 pr-2 py-2 text-[13px] font-medium transition-colors',
                      active
                        ? 'bg-neutral-50 text-foreground'
                        : 'text-muted-foreground hover:bg-neutral-50/70 hover:text-foreground',
                    )}
                  >
                    <span
                      className={cn(
                        'absolute left-0 top-1/2 -translate-y-1/2 h-4 w-0.5 rounded-r-full transition-all',
                        active ? 'bg-scoring-excellent' : 'bg-transparent',
                      )}
                    />
                    <item.icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        active ? 'text-scoring-excellent' : 'text-muted-foreground',
                      )}
                    />
                    <span
                      className={cn(
                        'flex-1 truncate whitespace-nowrap',
                        'opacity-0 transition-opacity duration-200 delay-75',
                        'group-hover/sidebar:opacity-100 group-focus-within/sidebar:opacity-100',
                      )}
                    >
                      {item.name}
                    </span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Bottom: user mini-card */}
      <div className="border-t border-neutral-100 p-2 space-y-1.5 shrink-0">
        <NavLink
          to="/profile"
          title={displayName}
          className="flex items-center gap-2.5 rounded-xl px-2 py-2 hover:bg-neutral-50 transition-colors"
        >
          <div className="w-9 h-9 rounded-full bg-neutral-900 text-white flex items-center justify-center text-xs font-semibold shrink-0">
            {initials}
          </div>
          <div
            className={cn(
              'flex flex-col leading-tight min-w-0 whitespace-nowrap',
              'opacity-0 transition-opacity duration-200 delay-75',
              'group-hover/sidebar:opacity-100 group-focus-within/sidebar:opacity-100',
            )}
          >
            <span className="text-[12px] font-semibold text-foreground truncate">
              {displayName}
            </span>
            <span className="text-[10px] text-muted-foreground truncate">
              {user?.email || 'Signed out'}
            </span>
          </div>
        </NavLink>
      </div>
    </nav>
  );
};
