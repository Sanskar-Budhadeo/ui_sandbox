import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

/** Optional reward for the referring patient, given once when the referred patient's first bill is fully paid. */
export function ReferralRewardSettings({ clinicId }: { clinicId: string }) {
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(false);
  const [points, setPoints] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from('clinics').select('referral_reward_mode, referral_reward_points').eq('id', clinicId).maybeSingle()
      .then(({ data }) => {
        const d = data as any;
        setEnabled(d?.referral_reward_mode === 'loyalty_points');
        setPoints(d?.referral_reward_points || 0);
      });
  }, [clinicId]);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from('clinics')
      .update({ referral_reward_mode: enabled ? 'loyalty_points' : 'none', referral_reward_points: Math.max(0, Math.round(points)) } as any)
      .eq('id', clinicId);
    setSaving(false);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success('Referral reward saved');
      await invalidateClinicState(queryClient, clinicId);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Referral reward</CardTitle>
        <CardDescription>Give loyalty points to the patient who referred someone, once, when the new patient's first bill is fully paid. Needs an active loyalty program.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-end gap-4">
        <div className="flex items-center gap-2">
          <Switch checked={enabled} onCheckedChange={setEnabled} id="ref-reward" />
          <Label htmlFor="ref-reward">Reward referrals</Label>
        </div>
        <div className="space-y-1">
          <Label htmlFor="ref-points" className="text-xs">Points per referral</Label>
          <Input id="ref-points" type="number" min={0} className="h-10 w-32" value={points} disabled={!enabled}
            onChange={(e) => setPoints(Number(e.target.value) || 0)} />
        </div>
        <Button onClick={save} disabled={saving}>Save</Button>
      </CardContent>
    </Card>
  );
}
