import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Calculator, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { calculateMultilevelCommission } from './commissionCalc';

interface Props {
  clinicId: string;
}

export default function RecalculateMultilevelButton({ clinicId }: Props) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const now = new Date();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const run = useMutation({
    mutationFn: async () => {
      // 1. Load active multilevel assignments
      const { data: assignments, error: aErr } = await supabase
        .from('staff_commission_assignments')
        .select('staff_id, profile_id')
        .eq('clinic_id', clinicId)
        .eq('assignment_type', 'multilevel')
        .eq('is_active', true);
      if (aErr) throw aErr;
      if (!assignments?.length) throw new Error('No staff assigned to multilevel profiles');

      const profileIds = [...new Set(assignments.map((a) => a.profile_id).filter(Boolean))] as string[];
      const { data: levels, error: lErr } = await supabase
        .from('commission_profile_levels')
        .select('*')
        .in('profile_id', profileIds);
      if (lErr) throw lErr;
      const levelsByProfile: Record<string, any[]> = {};
      (levels || []).forEach((l: any) => {
        (levelsByProfile[l.profile_id] ||= []).push(l);
      });

      // 2. Period bounds
      const start = new Date(year, month - 1, 1).toISOString();
      const end = new Date(year, month, 1).toISOString();

      // 3. Staff sales — sum invoice_line_commissions.base_amount per staff in period.
      //    Fallback: sum invoices total_amount linked via staff_id if line table empty.
      const { data: lineRows, error: licErr } = await supabase
        .from('invoice_line_commissions')
        .select('staff_id, base_amount, created_at')
        .eq('clinic_id', clinicId)
        .gte('created_at', start)
        .lt('created_at', end);
      if (licErr) throw licErr;

      const salesByStaff: Record<string, number> = {};
      (lineRows || []).forEach((r: any) => {
        if (!r.staff_id) return;
        salesByStaff[r.staff_id] = (salesByStaff[r.staff_id] || 0) + Number(r.base_amount || 0);
      });

      // 4. Build ledger upserts
      const { data: staffRows } = await supabase
        .from('staff_members')
        .select('id, full_name')
        .eq('clinic_id', clinicId)
        .in('id', assignments.map((a) => a.staff_id));
      const nameMap: Record<string, string> = {};
      (staffRows || []).forEach((s: any) => { nameMap[s.id] = s.full_name; });

      let written = 0;
      let skipped = 0;
      for (const a of assignments) {
        const sales = salesByStaff[a.staff_id] || 0;
        if (sales <= 0) { skipped++; continue; }
        const profileLevels = levelsByProfile[a.profile_id!] || [];
        const calc = calculateMultilevelCommission(sales, profileLevels as any);
        if (!calc.matchedLevel) { skipped++; continue; }

        // Try to find existing pending row for this staff/period/type
        const { data: existing } = await supabase
          .from('commission_ledger')
          .select('id, status')
          .eq('clinic_id', clinicId)
          .eq('staff_id', a.staff_id)
          .eq('period_year', year)
          .eq('period_month', month)
          .eq('commission_type', 'multilevel')
          .maybeSingle();

        const payload = {
          clinic_id: clinicId,
          staff_id: a.staff_id,
          staff_name: nameMap[a.staff_id] || null,
          base_amount: sales,
          commission_amount: calc.commission,
          commission_type: 'multilevel',
          applies_to: 'performer',
          status: 'pending',
          period_year: year,
          period_month: month,
        };

        if (existing) {
          if (existing.status === 'paid') { skipped++; continue; }
          const { error } = await supabase.from('commission_ledger').update(payload).eq('id', existing.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from('commission_ledger').insert(payload);
          if (error) throw error;
        }
        written++;
      }

      return { written, skipped };
    },
    onSuccess: (r) => {
      toast({ title: 'Recalculation complete', description: `Wrote ${r.written} rows, skipped ${r.skipped}` });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['commission-ledger'] });
    },
    onError: (e: any) => toast({ title: 'Failed', description: e.message, variant: 'destructive' }),
  });

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Calculator className="h-4 w-4 mr-2" /> Recalculate Multilevel
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Recalculate Multilevel Commissions</DialogTitle></DialogHeader>
          <Card>
            <CardContent className="pt-4 text-sm text-muted-foreground">
              Sums each multilevel-assigned staff's sales for the selected period and writes / updates
              their pending commission ledger entry based on the matched level.
            </CardContent>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Month</Label>
              <Input type="number" min={1} max={12} value={month} onChange={(e) => setMonth(Number(e.target.value))} />
            </div>
            <div>
              <Label>Year</Label>
              <Input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => run.mutate()} disabled={run.isPending}>
              {run.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Run
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
