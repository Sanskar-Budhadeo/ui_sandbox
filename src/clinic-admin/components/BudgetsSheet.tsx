import React, { useEffect, useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Target, Copy, ClipboardPaste } from 'lucide-react';
import { format, startOfMonth, subMonths, addMonths } from 'date-fns';
import { useExecutiveBudgets, indexBudgets, useUpsertBudget } from '@/clinic-admin/hooks/useExecutiveBudgets';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { toast } from 'sonner';

const METRICS: { key: string; label: string; hint: string }[] = [
  { key: 'revenue', label: 'Revenue (₹)', hint: 'Monthly gross billed target' },
  { key: 'collected', label: 'Collections (₹)', hint: 'Monthly cash collected target' },
  { key: 'appointments', label: 'Appointments', hint: 'Total appointments served' },
  { key: 'patients', label: 'Unique Patients', hint: 'Distinct patients seen' },
  { key: 'avg_ticket', label: 'Avg Ticket (₹)', hint: 'Average revenue per completed visit' },
  { key: 'no_show_rate', label: 'No-show Rate (%)', hint: 'Upper bound (lower is better)' },
];

export const BudgetsSheet: React.FC<{ clinicId?: string; branchId?: string | null }> = ({ clinicId, branchId }) => {
  const [open, setOpen] = useState(false);
  const month = startOfMonth(new Date());
  const prevMonth = subMonths(month, 1);
  const { data: rows } = useExecutiveBudgets(clinicId, branchId, month);
  const { data: prevRows } = useExecutiveBudgets(clinicId, branchId, prevMonth);
  const upsert = useUpsertBudget(clinicId);
  const { branches } = useBranchFilter();

  // Monthly form values
  const [values, setValues] = useState<Record<string, string>>({});
  // Quarterly form values: month-offset 0/1/2 → metric → value
  const [q, setQ] = useState<Record<number, Record<string, string>>>({ 0: {}, 1: {}, 2: {} });
  // Bulk CSV
  const [csv, setCsv] = useState('');
  // Apply to all branches
  const [applyAll, setApplyAll] = useState(false);

  useEffect(() => {
    const map = indexBudgets(rows);
    const next: Record<string, string> = {};
    METRICS.forEach((m) => (next[m.key] = map.get(m.key)?.toString() ?? ''));
    setValues(next);
    setQ((prev) => ({ ...prev, 0: next }));
  }, [rows]);

  const copyFromLast = () => {
    const prev = indexBudgets(prevRows);
    if (prev.size === 0) {
      toast.info(`No budgets found for ${format(prevMonth, 'MMM yyyy')}`);
      return;
    }
    const next: Record<string, string> = { ...values };
    METRICS.forEach((m) => {
      const v = prev.get(m.key);
      if (v !== undefined) next[m.key] = String(v);
    });
    setValues(next);
    toast.success(`Copied from ${format(prevMonth, 'MMM yyyy')} — review and save`);
  };

  const parseCsv = () => {
    const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const keyByLabel = new Map<string, string>();
    METRICS.forEach((m) => {
      keyByLabel.set(m.key.toLowerCase(), m.key);
      keyByLabel.set(m.label.toLowerCase(), m.key);
    });
    const next: Record<string, string> = { ...values };
    let applied = 0;
    for (const line of lines) {
      const [rawKey, rawVal] = line.split(/[,\t]/);
      if (!rawKey || rawVal === undefined) continue;
      const key = keyByLabel.get(rawKey.trim().toLowerCase());
      const num = Number(String(rawVal).replace(/[₹,\s]/g, ''));
      if (key && !Number.isNaN(num)) {
        next[key] = String(num);
        applied += 1;
      }
    }
    if (applied === 0) {
      toast.error('No valid rows parsed. Use "metric,amount" per line.');
      return;
    }
    setValues(next);
    setCsv('');
    toast.success(`Parsed ${applied} metric${applied === 1 ? '' : 's'} — review and save`);
  };

  const targetBranchIds = (): (string | null)[] => {
    if (!applyAll) return [branchId ?? null];
    if (branches.length === 0) return [null];
    return branches.map((b) => b.id);
  };

  const saveMonth = async (monthDate: Date, vals: Record<string, string>) => {
    const period = format(monthDate, 'yyyy-MM-dd');
    const targets = targetBranchIds();
    const ops: Promise<unknown>[] = [];
    for (const tb of targets) {
      for (const m of METRICS) {
        const raw = vals[m.key];
        if (raw === '' || raw === undefined) continue;
        const num = Number(raw);
        if (Number.isNaN(num)) continue;
        ops.push(
          upsert.mutateAsync({
            metric_key: m.key,
            period_month: period,
            budget_amount: num,
            branch_id: tb,
          }),
        );
      }
    }
    await Promise.all(ops);
  };

  const saveMonthly = async () => {
    await saveMonth(month, values);
    setOpen(false);
  };

  const saveQuarter = async () => {
    for (let i = 0; i < 3; i++) {
      const mDate = addMonths(month, i);
      const vals = i === 0 ? { ...values, ...(q[0] || {}) } : (q[i] || {});
      await saveMonth(mDate, vals);
    }
    toast.success('Quarter saved');
    setOpen(false);
  };

  const setQVal = (offset: number, key: string, v: string) =>
    setQ((s) => ({ ...s, [offset]: { ...(s[offset] || {}), [key]: v } }));

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Target className="w-3.5 h-3.5" />
          Budgets
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Set targets</SheetTitle>
          <SheetDescription>
            Drive Budget compare mode. Targets default to {branchId ? 'this branch' : 'clinic-wide'}.
          </SheetDescription>
        </SheetHeader>

        {branches.length > 1 && (
          <div className="mt-3 flex items-center gap-2 rounded-md border bg-muted/30 p-2">
            <Checkbox id="apply-all" checked={applyAll} onCheckedChange={(v) => setApplyAll(!!v)} />
            <Label htmlFor="apply-all" className="text-xs cursor-pointer">
              Apply to all {branches.length} branches
            </Label>
          </div>
        )}

        <Tabs defaultValue="monthly" className="mt-4">
          <TabsList className="w-full">
            <TabsTrigger value="monthly" className="flex-1">Monthly</TabsTrigger>
            <TabsTrigger value="quarterly" className="flex-1">Quarterly</TabsTrigger>
            <TabsTrigger value="bulk" className="flex-1">Bulk CSV</TabsTrigger>
          </TabsList>

          <TabsContent value="monthly" className="mt-3">
            <div className="text-xs text-muted-foreground mb-2">{format(month, 'MMM yyyy')}</div>
            <Button variant="ghost" size="sm" className="w-full justify-start gap-1.5 text-xs mb-2" onClick={copyFromLast}>
              <Copy className="w-3.5 h-3.5" />
              Copy from {format(prevMonth, 'MMM yyyy')}
            </Button>
            <div className="space-y-4">
              {METRICS.map((m) => (
                <div key={m.key} className="space-y-1">
                  <Label className="text-xs">{m.label}</Label>
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={values[m.key] ?? ''}
                    onChange={(e) => setValues((s) => ({ ...s, [m.key]: e.target.value }))}
                    placeholder="0"
                  />
                  <p className="text-[11px] text-muted-foreground">{m.hint}</p>
                </div>
              ))}
              <Button className="w-full" onClick={saveMonthly} disabled={upsert.isPending}>
                {upsert.isPending ? 'Saving…' : 'Save targets'}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="quarterly" className="mt-3">
            <div className="text-xs text-muted-foreground mb-2">
              {format(month, 'MMM')} – {format(addMonths(month, 2), 'MMM yyyy')}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-muted-foreground border-b">
                    <th className="text-left py-1.5">Metric</th>
                    {[0, 1, 2].map((i) => (
                      <th key={i} className="text-right py-1.5 px-1">{format(addMonths(month, i), 'MMM')}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {METRICS.map((m) => (
                    <tr key={m.key} className="border-b last:border-0">
                      <td className="py-1.5 pr-2">{m.label}</td>
                      {[0, 1, 2].map((i) => (
                        <td key={i} className="py-1 px-1">
                          <Input
                            type="number"
                            className="h-8 text-right"
                            value={(i === 0 ? values[m.key] : q[i]?.[m.key]) ?? ''}
                            onChange={(e) => (i === 0
                              ? setValues((s) => ({ ...s, [m.key]: e.target.value }))
                              : setQVal(i, m.key, e.target.value))}
                            placeholder="0"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button className="w-full mt-3" onClick={saveQuarter} disabled={upsert.isPending}>
              {upsert.isPending ? 'Saving…' : 'Save quarter'}
            </Button>
          </TabsContent>

          <TabsContent value="bulk" className="mt-3 space-y-2">
            <Label className="text-xs">Paste CSV — one row per metric</Label>
            <p className="text-[11px] text-muted-foreground">
              Format: <code>metric,amount</code>. Accepts keys ({METRICS.map((m) => m.key).join(', ')}) or labels.
            </p>
            <Textarea
              rows={8}
              placeholder={`revenue,500000\ncollected,450000\nappointments,300`}
              value={csv}
              onChange={(e) => setCsv(e.target.value)}
            />
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={parseCsv}>
                <ClipboardPaste className="w-3.5 h-3.5" />
                Parse into monthly
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Parsed values populate the Monthly tab — review then click Save targets.
            </p>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
};

export default BudgetsSheet;
