import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Merge, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { DoctorBranchOverlapControl } from './DoctorBranchOverlapControl';

export function SharedRoomsControl({ clinicId, onChanged }: { clinicId: string; onChanged: () => void }) {
  const [rooms, setRooms] = useState<Array<{ id: string; resource_name: string; branch_id: string | null; branch: { branch_name: string } | null }>>([]);
  const [shared, setShared] = useState(false);
  const [overlap, setOverlap] = useState(false);
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = async () => {
    const [r, c] = await Promise.all([
      supabase.from('clinic_resources').select('id, resource_name, branch_id, branch:clinic_branches(branch_name)').eq('clinic_id', clinicId).eq('resource_type', 'room').eq('is_active', true).is('deleted_at', null).order('resource_name'),
      supabase.from('clinics').select('shared_rooms_default, allow_room_overlap' as any).eq('id', clinicId).single(),
    ]);
    if (r.error || c.error) { setError('Unable to load shared room settings'); return; }
    setError(''); setRooms(r.data ?? []); setShared((c.data as any).shared_rooms_default); setOverlap(!!(c.data as any).allow_room_overlap);
  };
  useEffect(() => { setRooms([]); setSource(''); setTarget(''); void load(); }, [clinicId]);
  const change = async (action: 'default' | 'merge', value = shared) => {
    if (action === 'merge' && (!source || !target || source === target)) return;
    if (action === 'merge' && !window.confirm('Merge these rooms into one shared physical room? Existing room links will move to the target. Branch billing stays unchanged.')) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('manage_clinic_room', { p_clinic_id: clinicId, p_action: action, p_room_id: source || undefined, p_target_id: target || undefined, p_shared: value });
      if (error) throw error;
      if (action === 'merge') { setSource(''); setTarget(''); }
      await load(); onChanged(); toast.success(action === 'merge' ? 'Rooms merged; branch tax settings unchanged' : 'Default for new rooms updated');
    } catch (e) { toast.error(e instanceof Error ? e.message : (e as { message?: string }).message ?? 'Room update failed'); }
    finally { setBusy(false); }
  };
  const roomLabel = (r: typeof rooms[number]) => `${r.resource_name} — ${r.branch?.branch_name ?? 'Entire clinic'}`;
  const toggleOverlap = async (v: boolean) => {
    setOverlap(v);
    const { error } = await supabase.from('clinics').update({ allow_room_overlap: v } as any).eq('id', clinicId);
    if (error) { setOverlap(!v); toast.error('Could not update room overlap setting'); } else toast.success(v ? 'Rooms can now be double-booked' : 'Room double-booking blocked');
  };
  return <section className="space-y-3 border-b pb-4">
    <DoctorBranchOverlapControl clinicId={clinicId} />
    <div className="flex items-center justify-between gap-3">
      <div><Label>Allow room overlap</Label><p className="text-xs text-muted-foreground">Let the same room be booked by more than one visit at the same time.</p></div>
      <Switch checked={overlap} onCheckedChange={toggleOverlap} aria-label="Allow room overlap" />
    </div>
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor="shared-room-default">New rooms shared across all branches</Label>
      <Switch id="shared-room-default" checked={shared} disabled={busy || !!error} onCheckedChange={v => void change('default', v)} />
    </div>
    {error && <div className="flex items-center justify-between gap-2 text-sm text-destructive">{error}<Button variant="outline" size="sm" onClick={() => void load()}>Retry</Button></div>}
    <div className="grid gap-2 sm:grid-cols-2">
      <div className="min-w-0 space-y-1"><Label>Duplicate room</Label><Select value={source} onValueChange={setSource}><SelectTrigger className="w-full"><SelectValue placeholder="Select duplicate" /></SelectTrigger><SelectContent>{rooms.filter(r => r.id !== target).map(r => <SelectItem key={r.id} value={r.id}>{roomLabel(r)}</SelectItem>)}</SelectContent></Select></div>
      <div className="min-w-0 space-y-1"><Label>Keep as shared room</Label><Select value={target} onValueChange={setTarget}><SelectTrigger className="w-full"><SelectValue placeholder="Select target" /></SelectTrigger><SelectContent>{rooms.filter(r => r.id !== source).map(r => <SelectItem key={r.id} value={r.id}>{roomLabel(r)}</SelectItem>)}</SelectContent></Select></div>
    </div>
    <Button variant="outline" disabled={busy || !source || !target || !!error} onClick={() => void change('merge')} className="gap-2">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Merge className="h-4 w-4" />}Merge rooms</Button>
  </section>;
}