import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { Users, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ScheduleTemplate } from './ScheduleTemplatesTab';

interface Props {
  open: boolean;
  onClose: () => void;
  clinicId: string | null;
  branchId: string;
  branches: Array<{ id: string; branch_name: string }>;
  selectedDoctors: Array<{ id: string; name: string }>;
  onApplied: () => void;
}

const DEFAULT_DAYS = [1, 2, 3, 4, 5, 6].map(dow => ({
  day_of_week: dow,
  start_time: '09:00',
  end_time: '18:00',
  is_active: true,
}));

export default function BulkAssignDialog({ open, onClose, clinicId, branchId, branches, selectedDoctors, onApplied }: Props) {
  const [targetBranch, setTargetBranch] = useState(branchId);
  const [templateId, setTemplateId] = useState<string>('__default');
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState<{ ok: number; fail: Array<{ name: string; reason: string }> } | null>(null);

  const { data: templates = [] } = useQuery({
    queryKey: ['schedule-templates-applicable', clinicId, 'doctor'],
    enabled: !!clinicId && open,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('schedule_templates')
        .select('*')
        .eq('clinic_id', clinicId!)
        .in('target_type', ['doctor', 'both'])
        .order('is_system', { ascending: false })
        .order('name');
      if (error) throw error;
      return (data || []) as ScheduleTemplate[];
    },
  });

  const apply = async () => {
    if (!clinicId || !targetBranch) return toast.error('Pick a branch');
    if (selectedDoctors.length === 0) return toast.error('No doctors selected');

    let daysToApply = DEFAULT_DAYS;
    if (templateId !== '__default') {
      const tpl = templates.find(t => t.id === templateId);
      if (!tpl) return toast.error('Template not found');
      daysToApply = (tpl.days || []).filter(d => d.is_active).map(d => ({
        day_of_week: d.day_of_week,
        start_time: d.start_time.slice(0, 5),
        end_time: d.end_time.slice(0, 5),
        is_active: true,
      }));
    }

    setApplying(true);
    const fail: Array<{ name: string; reason: string }> = [];
    let ok = 0;

    for (const doc of selectedDoctors) {
      try {
        // wipe existing rows for this doctor+branch
        await (supabase as any)
          .from('doctor_branch_schedules')
          .delete()
          .eq('doctor_id', doc.id)
          .eq('branch_id', targetBranch);

        // insert new rows one-by-one so the overlap trigger reports per-day
        for (const d of daysToApply) {
          const { error } = await (supabase as any).from('doctor_branch_schedules').insert({
            clinic_id: clinicId,
            doctor_id: doc.id,
            branch_id: targetBranch,
            day_of_week: d.day_of_week,
            start_time: d.start_time,
            end_time: d.end_time,
            is_active: true,
          });
          if (error) throw error;
        }
        ok++;
      } catch (e: any) {
        fail.push({ name: doc.name, reason: e.message || 'Insert failed' });
      }
    }

    setResult({ ok, fail });
    setApplying(false);
    if (ok > 0) toast.success(`Applied to ${ok} doctor${ok > 1 ? 's' : ''}`);
    if (fail.length > 0) toast.error(`${fail.length} failed — see details`);
    if (fail.length === 0) {
      onApplied();
      setTimeout(onClose, 600);
    } else {
      onApplied();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Users className="h-5 w-5" />Bulk Apply Schedule</DialogTitle>
          <DialogDescription>
            Apply the same weekly schedule to {selectedDoctors.length} doctor{selectedDoctors.length !== 1 ? 's' : ''} at once.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Branch</Label>
            <Select value={targetBranch} onValueChange={setTargetBranch}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {branches.map(b => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Schedule</Label>
            <Select value={templateId} onValueChange={setTemplateId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__default">Default weekly (Mon–Sat 9:00–18:00)</SelectItem>
                {templates.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Alert>
            <AlertDescription className="text-xs">
              Existing schedules for these doctors at the selected branch will be replaced.
              Overlapping shifts at other branches will be blocked automatically.
            </AlertDescription>
          </Alert>

          {result && result.fail.length > 0 && (
            <div className="border rounded p-2 max-h-40 overflow-auto space-y-1 bg-scoring-poor/5">
              <div className="text-xs font-semibold flex items-center gap-1 text-scoring-poor">
                <AlertTriangle className="h-3.5 w-3.5" />Failed ({result.fail.length})
              </div>
              {result.fail.map((f, i) => (
                <div key={i} className="text-xs">
                  <span className="font-medium">{f.name}:</span>{' '}
                  <span className="text-muted-foreground">{f.reason}</span>
                </div>
              ))}
            </div>
          )}
          {result && result.ok > 0 && result.fail.length === 0 && (
            <div className="text-xs flex items-center gap-1 text-scoring-excellent">
              <CheckCircle2 className="h-3.5 w-3.5" />Applied successfully to all {result.ok} doctors.
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={applying}>Close</Button>
          <Button onClick={apply} disabled={applying || selectedDoctors.length === 0}>
            {applying ? 'Applying…' : `Apply to ${selectedDoctors.length}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
