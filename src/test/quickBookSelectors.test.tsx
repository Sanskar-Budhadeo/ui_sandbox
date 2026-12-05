import { render, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ doctors: [{id:'doctor-a',full_name:'Doctor A'}], busyDoctor: '', rooms: [{id:'room-a',resource_name:'Room A',clinic_id:'clinic-a',branch_id:'branch-a',is_available:true}], busyRoom: '' }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: async () => ({data:state.doctors,error:null}),
  from: (table: string) => {
    const q: any = {};
    for (const method of ['select','eq','is','or','in','gte','lt','not','order']) q[method] = () => q;
    q.then = (resolve: (v: unknown) => unknown) => Promise.resolve({data: table === 'clinic_resources' ? state.rooms : table === 'appointments' && state.busyRoom ? [{resource_id:state.busyRoom,appointment_date:new Date(2026,10,20,10),duration_minutes:30}] : [],error:null}).then(resolve);
    return q;
  },
} }));
vi.mock('@/hooks/useAppointmentAvailability', () => ({ useAppointmentAvailability: ({doctorId}: {doctorId:string}) => ({isLoading:false,isFetching:false,dayOff:false,window:{start:new Date(2026,10,20,9),end:new Date(2026,10,20,18)},slots: doctorId === state.busyDoctor ? [{start:new Date(2026,10,20,10),end:new Date(2026,10,20,11),status:'booked'}] : []}) }));
import { TherapistSelector } from '@/components/appointments/TherapistSelector';
import { RoomSelector } from '@/components/appointments/RoomSelector';
const props = { value:'',onChange:vi.fn(),clinicId:'clinic-a',branchId:'branch-a',appointmentDate:new Date(2026,10,20),startTime:'10:00',duration:30,autoSelectOnly:true };
afterEach(cleanup);
beforeEach(() => { state.busyDoctor = ''; state.busyRoom = ''; state.doctors = [{id:'doctor-a',full_name:'Doctor A'}]; });
it('selects the sole fitting doctor through the Quick Book selector', async () => {
  const change = vi.fn(); render(<TherapistSelector {...props} kind="doctor" onChange={change} />);
  await waitFor(() => expect(change).toHaveBeenCalledWith('doctor-a'));
});
it('selects only the free doctor when another doctor is occupied', async () => {
  state.doctors.push({id:'doctor-b',full_name:'Doctor B'}); state.busyDoctor = 'doctor-b';
  const change = vi.fn(); render(<TherapistSelector {...props} kind="doctor" onChange={change} />);
  await waitFor(() => expect(change).toHaveBeenCalledWith('doctor-a'));
});
it('selects the sole unmapped eligible room', async () => {
  const suggest = vi.fn(); render(<RoomSelector {...props} allowSuggestion onSuggested={suggest} />);
  await waitFor(() => expect(suggest).toHaveBeenCalledWith('room-a'));
});
it('does not auto-select a room occupied at the requested time', async () => {
  state.busyRoom = 'room-a';
  const suggest = vi.fn(); render(<RoomSelector {...props} allowSuggestion onSuggested={suggest} />);
  await waitFor(() => expect(suggest).toHaveBeenCalledWith(''));
  expect(suggest).not.toHaveBeenCalledWith('room-a');
});