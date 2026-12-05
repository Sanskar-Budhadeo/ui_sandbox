import React from 'react';
import { cn } from '@/lib/utils';

export interface PatientTab {
  key: string;
  label: string;
  icon: React.ElementType;
}

export interface PatientTabCluster {
  key: string;
  label: string;
  icon: React.ElementType;
  tabKeys: string[];
}

interface Props {
  tabs: PatientTab[];
  clusters: PatientTabCluster[];
  activeKey: string;
  onChange: (key: string) => void;
}

export const PatientTabBar: React.FC<Props> = ({ tabs, clusters, activeKey, onChange }) => {
  const activeCluster = clusters.find((c) => c.tabKeys.includes(activeKey)) || clusters[0];
  const subTabs = activeCluster.tabKeys
    .map((k) => tabs.find((t) => t.key === k))
    .filter(Boolean) as PatientTab[];

  return (
    <div className="border-b bg-background shrink-0">
      {/* Primary clusters */}
      <div className="flex flex-nowrap overflow-x-auto scrollbar-none sm:flex-wrap items-stretch gap-1 px-2 pt-2">
        {clusters.map((c) => {
          const Icon = c.icon;
          const isActive = c.key === activeCluster.key;
          return (
            <button
              key={c.key}
              onClick={() => onChange(c.tabKeys[0])}
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 text-xs rounded-t-md border-b-2 transition-colors whitespace-nowrap',
                isActive
                  ? 'text-primary font-semibold border-primary bg-accent/60'
                  : 'text-muted-foreground font-medium border-transparent hover:text-foreground hover:bg-muted/50'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {c.label}
              <span className="text-[10px] text-muted-foreground">{c.tabKeys.length}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-tabs of active cluster */}
      <div className="flex flex-nowrap overflow-x-auto scrollbar-none sm:flex-wrap gap-1.5 px-3 py-2 bg-muted/30 border-t">
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.key === activeKey;
          return (
            <button
              key={tab.key}
              onClick={() => onChange(tab.key)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1 text-xs rounded-full border transition-colors whitespace-nowrap',
                isActive
                  ? 'bg-primary text-primary-foreground border-primary font-semibold'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
