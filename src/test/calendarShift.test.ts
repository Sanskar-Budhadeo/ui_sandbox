import { expect, it, vi } from 'vitest';
import { planCalendarShift } from '@/lib/calendarShift';
const source={id:'a',appointment_date:'2026-11-05T10:00:00Z',duration_minutes:30,status:'booked',is_locked:false,doctor_id:'d',resource_id:null};
it('previews a bounded same-provider shift retaining appointment identities',()=>{
 vi.spyOn(Date,'now').mockReturnValue(Date.parse('2026-11-05T08:00:00Z'));
 const b={...source,id:'b',appointment_date:'2026-11-05T11:00:00Z'};
 expect(planCalendarShift(source,new Date('2026-11-05T11:00:00Z'),[b],new Date('2026-11-05T18:00:00Z')).map(m=>[m.appointment_id,m.start_time])).toEqual([['a','2026-11-05T11:00:00.000Z'],['b','2026-11-05T11:30:00.000Z']]);
 vi.restoreAllMocks();
});
it('never shifts a locked or different-provider booking',()=>{
 vi.spyOn(Date,'now').mockReturnValue(Date.parse('2026-11-05T08:00:00Z'));
 expect(()=>planCalendarShift(source,new Date('2026-11-05T11:00:00Z'),[{...source,id:'b',is_locked:true,appointment_date:'2026-11-05T11:00:00Z'}],new Date('2026-11-05T18:00:00Z'))).toThrow('individual review');
 vi.restoreAllMocks();
});