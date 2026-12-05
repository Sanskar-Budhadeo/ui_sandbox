import { ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface HubTab {
  value: string;
  label: string;
  icon: LucideIcon;
}

export interface HubTabGroup {
  group: string;
  tabs: HubTab[];
}

interface StickyHubTabsProps {
  title: string;
  tabs: HubTab[] | HubTabGroup[];
  activeTab: string;
  onTabChange: (value: string) => void;
  /** Optional active group for grouped tabs */
  activeGroup?: string;
  onGroupChange?: (group: string) => void;
  /** Header-right slot (e.g. BranchSelect) */
  headerRight?: ReactNode;
  children: ReactNode;
}

function isGrouped(tabs: HubTab[] | HubTabGroup[]): tabs is HubTabGroup[] {
  return tabs.length > 0 && 'group' in tabs[0];
}

export function StickyHubTabs({
  title,
  tabs,
  activeTab,
  onTabChange,
  activeGroup,
  onGroupChange,
  headerRight,
  children,
}: StickyHubTabsProps) {
  const grouped = isGrouped(tabs);
  const flatTabs: HubTab[] = grouped
    ? (tabs as HubTabGroup[]).find(g => g.group === activeGroup)?.tabs ?? (tabs as HubTabGroup[])[0]?.tabs ?? []
    : (tabs as HubTab[]);

  return (
    <div className="w-full" aria-label={title}>
      {/* Title lives in the portal header; only the actions slot is rendered here. */}
      <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
        {/* Sticky tab strip */}
        <div className="sticky top-0 z-20 bg-background border-b px-2 sm:px-4 pt-2 pb-2">
          {headerRight && (
            <div className="flex items-center justify-end gap-2 pb-2">{headerRight}</div>
          )}
          {/* Group selector for grouped tabs */}
          {grouped && onGroupChange && (
            <div className="flex items-center gap-1 mb-2 overflow-x-auto flex-nowrap pb-1">
              {(tabs as HubTabGroup[]).map(g => (
                <Button variant="ghost"
                  key={g.group}
                  onClick={() => onGroupChange(g.group)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors',
                    activeGroup === g.group
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  )}
                >
                  {g.group}
                </Button>
              ))}
            </div>
          )}

          <TabsList className="w-full justify-start overflow-x-auto no-scrollbar flex-nowrap h-auto p-1 bg-muted rounded-lg">
            {flatTabs.map(({ value, label, icon: Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="flex items-center gap-1.5 text-xs sm:text-sm whitespace-nowrap px-3 py-2 data-[state=active]:bg-background data-[state=active]:shadow-sm"
              >
                <Icon className="h-3.5 w-3.5 flex-shrink-0" />
                <span>{label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {/* Tab content */}
        <div className="px-2 sm:px-4 py-4">
          {children}
        </div>
      </Tabs>
    </div>
  );
}
