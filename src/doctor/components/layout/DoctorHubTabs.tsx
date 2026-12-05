import React from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Calendar, UserCheck, Stethoscope, BarChart3, Pill } from 'lucide-react';

/**
 * Simplified doctor navigation: four daily anchors.
 * Calendar (the operational cockpit) · Patients · DermaSheet · Reports.
 * Everything else stays reachable from the sidebar "All features" list and ⌘K.
 */
const HUBS = [
  { title: 'Calendar', href: '/doctor', icon: Calendar, exact: true },
  { title: 'Patients', href: '/doctor/patients', icon: UserCheck },
  { title: 'DermaSheet', href: '/doctor/dermasheet', icon: Stethoscope },
  { title: 'Reports', href: '/doctor/reports', icon: BarChart3 },
  { title: 'Rx', href: '/doctor/prescriptions', icon: Pill },
];

export const DoctorHubTabs: React.FC<{ className?: string }> = ({ className }) => (
  <nav className={cn('flex items-center gap-0.5', className)} aria-label="Doctor sections">
    {HUBS.map(({ title, href, icon: Icon, exact }) => (
      <NavLink
        key={href}
        to={href}
        end={exact}
        aria-label={title}
        title={title}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-1.5 h-8 px-2.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors',
            isActive
              ? 'bg-primary/10 text-primary'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
          )
        }
      >
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden 2xl:inline">{title}</span>
      </NavLink>
    ))}
  </nav>
);

export default DoctorHubTabs;
