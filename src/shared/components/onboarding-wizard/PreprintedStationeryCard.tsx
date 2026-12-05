import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { cachePreprintedSetting } from '@/lib/print/preprintedStationery';

/** KAN-109: clinic prints on paper that already has its letterhead. */
export function PreprintedStationeryCard({ clinicId }: { clinicId: string }) {
  const [enabled, setEnabled] = useState(false);
  const [topMm, setTopMm] = useState(45);

  useEffect(() => {
    if (!clinicId) return;
    (supabase.from('clinics') as any)
      .select('print_preprinted_stationery, print_preprinted_top_mm')
      .eq('id', clinicId).maybeSingle()
      .then(({ data }: any) => {
        if (!data) return;
        setEnabled(!!data.print_preprinted_stationery);
        setTopMm(Number(data.print_preprinted_top_mm) || 45);
      });
  }, [clinicId]);

  const save = async (next: { enabled: boolean; topMm: number }) => {
    const { error } = await (supabase.from('clinics') as any)
      .update({ print_preprinted_stationery: next.enabled, print_preprinted_top_mm: next.topMm })
      .eq('id', clinicId);
    if (error) { toast.error('Could not save: ' + error.message); return; }
    cachePreprintedSetting(next);
    toast.success(next.enabled ? 'Paper prints will skip the clinic header' : 'Paper prints will show the clinic header');
  };

  return (
    <Card>
      <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div className="space-y-1">
          <Label className="text-sm font-semibold">Print on pre-printed letterhead paper</Label>
          <p className="text-xs text-muted-foreground">
            Paper printouts (prescriptions, bills) hide the clinic logo and header and leave space at the top.
            PDFs, WhatsApp and email still carry full branding.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {enabled && (
            <div className="flex items-center gap-1">
              <Input
                type="number" min={0} max={120} value={topMm}
                onChange={(e) => setTopMm(Number(e.target.value))}
                onBlur={() => save({ enabled, topMm })}
                className="h-9 w-20" aria-label="Top space in mm"
              />
              <span className="text-xs text-muted-foreground">mm top</span>
            </div>
          )}
          <Switch checked={enabled} onCheckedChange={(v) => { setEnabled(v); save({ enabled: v, topMm }); }} />
        </div>
      </CardContent>
    </Card>
  );
}
