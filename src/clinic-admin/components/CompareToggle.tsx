import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Calendar, GitBranch, Target, X } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';

export type CompareMode = 'none' | 'period' | 'branch' | 'budget';

interface CompareCtx {
  mode: CompareMode;
  setMode: (m: CompareMode) => void;
  compareBranchId: string | null;
  setCompareBranchId: (id: string | null) => void;
  budgetTarget: number | null;
  setBudgetTarget: (n: number | null) => void;
}

const Ctx = createContext<CompareCtx | null>(null);

export const CompareProvider = ({ children }: { children: ReactNode }) => {
  const [mode, setMode] = useState<CompareMode>('none');
  const [compareBranchId, setCompareBranchId] = useState<string | null>(null);
  const [budgetTarget, setBudgetTarget] = useState<number | null>(null);
  return (
    <Ctx.Provider value={{ mode, setMode, compareBranchId, setCompareBranchId, budgetTarget, setBudgetTarget }}>
      {children}
    </Ctx.Provider>
  );
};

export const useCompare = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCompare requires <CompareProvider>');
  return ctx;
};

/** Like useCompare but returns a no-op default when no provider is mounted. */
export const useCompareSafe = (): CompareCtx => {
  const ctx = useContext(Ctx);
  return (
    ctx ?? {
      mode: 'none',
      setMode: () => {},
      compareBranchId: null,
      setCompareBranchId: () => {},
      budgetTarget: null,
      setBudgetTarget: () => {},
    }
  );
};

/** Toggle UI rendered in the dashboard header. */
export const CompareToggle: React.FC = () => {
  const { mode, setMode } = useCompare();
  const opts: { key: CompareMode; label: string; icon: React.ReactNode; hint: string }[] = [
    { key: 'period', label: 'Period', icon: <Calendar className="w-3.5 h-3.5" />, hint: 'Compare vs previous period' },
    { key: 'branch', label: 'Branch', icon: <GitBranch className="w-3.5 h-3.5" />, hint: 'Compare vs another branch' },
    { key: 'budget', label: 'Budget', icon: <Target className="w-3.5 h-3.5" />, hint: 'Compare vs target/budget' },
  ];
  return (
    <TooltipProvider>
      <div className="flex items-center gap-1 border border-border rounded-md p-0.5 bg-card">
        <span className="text-[11px] text-muted-foreground px-2">Compare:</span>
        {opts.map((o) => (
          <Tooltip key={o.key}>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                variant={mode === o.key ? 'default' : 'ghost'}
                className="h-7 px-2 text-xs"
                onClick={() => setMode(mode === o.key ? 'none' : o.key)}
              >
                {o.icon}
                <span className="ml-1 hidden sm:inline">{o.label}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{o.hint}</TooltipContent>
          </Tooltip>
        ))}
        {mode !== 'none' && (
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setMode('none')}>
            <X className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
      {mode === 'branch' && <CompareBranchPicker />}
    </TooltipProvider>
  );
};

const CompareBranchPicker: React.FC = () => {
  const { branches } = useBranchFilter();
  const { compareBranchId, setCompareBranchId } = useCompare();
  if (!branches?.length) return null;
  return (
    <Select
      value={compareBranchId || ''}
      onValueChange={(v) => setCompareBranchId(v || null)}
    >
      <SelectTrigger className="w-[180px] h-8 text-xs">
        <GitBranch className="w-3.5 h-3.5 mr-1" />
        <SelectValue placeholder="Pick branch to compare" />
      </SelectTrigger>
      <SelectContent>
        {branches.map((b) => (
          <SelectItem key={b.id} value={b.id} className="text-xs">
            {b.branch_name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

export default CompareToggle;
