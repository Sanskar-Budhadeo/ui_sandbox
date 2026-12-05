/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import { NavLink, Outlet } from 'react-router-dom';
import { Sparkles, Calendar, CheckCircle2, Video, Link2, BarChart3, PenSquare } from 'lucide-react';
import { cn } from '@/lib/utils';

const tabs = [
  { to: '', label: 'Dashboard', icon: Sparkles, end: true },
  { to: 'compose', label: 'Compose Post', icon: PenSquare },
  { to: 'avatar-studio', label: 'Avatar Studio', icon: Video },
  { to: 'calendar', label: 'Content Calendar', icon: Calendar },
  { to: 'approvals', label: 'Approvals', icon: CheckCircle2 },
  { to: 'accounts', label: 'Connected Accounts', icon: Link2 },
  { to: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export default function MarketingStudioLayout() {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="sr-only">AI Marketing Studio</h1>
          <p className="text-muted-foreground mt-1">
            Generate, approve and publish AI-crafted posts and explainer videos across your social channels.
          </p>
        </div>
      </div>

      <div className="border-b border-border overflow-x-auto">
        <nav className="flex gap-1 min-w-max">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to || 'index'}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors',
                  isActive
                    ? 'border-category-cosmetic text-category-cosmetic'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                )
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>

      <Outlet />
    </div>
  );
}
