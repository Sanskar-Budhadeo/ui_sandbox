import { beforeEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ rooms: [{id:'room-a',resource_name:'A'},{id:'room-b',resource_name:'B'}], failed:false }));
vi.mock('@/integrations/supabase/client', () => ({supabase:{from:(table:string) => {
  const q:any = {};
  for (const method of ['select','eq','or','is','order','in','gte','lte','not']) q[method] = () => q;
  q.maybeSingle = async () => ({data:{room_assignment_mode:'auto'},error:null});
  q.then = (resolve:(v:unknown)=>unknown) => Promise.resolve({data:table === 'clinic_resources' ? state.rooms : [],error:state.failed && table === 'appointments' ? new Error('unavailable') : null}).then(resolve);
  return q;
}}}));
import { resolveMissingRooms } from '@/lib/booking/resolveRooms';
const draft = () => [{appointment_date:'2026-11-20T10:00:00Z',duration_minutes:30,resource_id:null as string|null}];
beforeEach(() => {state.rooms = [{id:'room-a',resource_name:'A'},{id:'room-b',resource_name:'B'}];state.failed=false;});
it('does not guess between two free rooms while saving Quick Book', async () => {
  const rows = draft(); expect((await resolveMissingRooms(rows,'branch-a','clinic-a',true)).ok).toBe(true);
  expect(rows[0].resource_id).toBeNull();
});
it('fills the sole free room while saving Quick Book', async () => {
  state.rooms = [state.rooms[0]]; const rows = draft();
  await resolveMissingRooms(rows,'branch-a','clinic-a',true); expect(rows[0].resource_id).toBe('room-a');
});
it('fails safely when room conflicts cannot be checked', async () => {
  state.failed=true; const rows=draft();
  expect((await resolveMissingRooms(rows,'branch-a','clinic-a',true)).ok).toBe(false);
  expect(rows[0].resource_id).toBeNull();
});