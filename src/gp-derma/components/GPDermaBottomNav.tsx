import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, Users, FileText, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

const items = [
  { to: '/gp-derma', label: 'Home', icon: Home, exact: true },
  { to: '/gp-derma/settings/patients', label: 'Patients', icon: Users },
  { to: '/gp-derma/settings/day-reports', label: 'Reports', icon: FileText },
  { to: '/gp-derma/settings', label: 'Settings', icon: Settings, exact: true },
];

// Hide bottom nav on immersive/full-screen flows
const HIDE_PATTERNS = [/^\/gp-derma\/login/, /^\/gp-derma\/scan\//, /^\/gp-derma\/report\//];

export const GPDermaBottomNav: React.FC = () => {
  const location = useLocation();
  const pathname = location.pathname;

  if (HIDE_PATTERNS.some((r) => r.test(pathname))) return null;

  return (
    <nav
      className="sticky bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur border-t border-border shadow-lg shrink-0 mt-auto"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-4 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.to
            : pathname.startsWith(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 transition-colors relative',
                isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {isActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary rounded-full" />
              )}
              <Icon
                className={cn('w-5 h-5', isActive && 'scale-110')}
                strokeWidth={isActive ? 2.5 : 2}
              />
              <span className={cn('text-[10px] font-medium', isActive && 'font-semibold')}>
                {item.label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

export default GPDermaBottomNav;
