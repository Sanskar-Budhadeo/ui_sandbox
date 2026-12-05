import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const { shared, planner, template, usage } = vi.hoisted(() => ({
  shared: vi.fn(), planner: vi.fn(), usage: vi.fn(),
  template: { id: 'template-A', template_name: 'PRP', procedure_id: 'procedure-A', service_ids: null, duration_minutes: 60, default_doctor_id: 'doctor-A', room_id: 'room-A' },
}));
vi.mock('@/components/appointments/ZenotiStyleBookingForm', () => ({ ZenotiStyleBookingForm: (props: any) => {
  shared(props); return <button onClick={props.onSuccess}>Complete appointment</button>;
} }));
vi.mock('@/shared/components/procedures/booking/ProcedureBookingWizard', () => ({ ProcedureBookingWizard: (props: any) => {
  planner(props); return <button onClick={props.onDone}>Complete plan</button>;
} }));
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <>{children}</>, TabsList: ({ children }: any) => <>{children}</>,
  TabsTrigger: ({ children }: any) => <span>{children}</span>, TabsContent: ({ children }: any) => <>{children}</>,
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/calendar/hooks/useAppointmentTemplates', () => ({ useAppointmentTemplates: () => ({ templates: [template], loading: false, incrementUsage: usage }) }));
vi.mock('@/components/calendar/QuickBookTemplates', () => ({ QuickBookTemplates: ({ onSelectTemplate }: any) => <button onClick={() => onSelectTemplate(template)}>Choose template</button> }));
import { CalendarProcedureBooking } from '@/components/appointments/CalendarProcedureBooking';
import { NewBookingDrawer } from '@/components/calendar/NewBookingDrawer';
import { BookingSheet } from '@/components/calendar/BookingSheet';

afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('calendar booking adapters', () => {
  it('uses quick presentation without losing patient, branch, service restrictions or completion', () => {
    const done = vi.fn();
    const close = vi.fn();
    render(<BookingSheet open onOpenChange={close} selectedDate={new Date(2026, 10, 1)} selectedTime="10:00"
      clinicId="clinic-A" branchId="branch-A" doctorId="doctor-A" preselectedPatient={{ id: 'patient-A' }}
      allowedProcedureIds={['procedure-A']} onBookingComplete={done} />);
    expect(shared).toHaveBeenLastCalledWith(expect.objectContaining({ mode: 'quick', clinicId: 'clinic-A', branchId: 'branch-A',
      preselectedPatient: { id: 'patient-A' }, allowedProcedureIds: ['procedure-A'], selectedTime: '10:00' }));
    fireEvent.click(screen.getByRole('button', { name: 'Complete appointment' }));
    expect(done).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledWith(false);
  });
  it('preserves clinic, branch, doctor and completion refresh for shared appointments', () => {
    const done = vi.fn();
    render(<CalendarProcedureBooking selectedDate={new Date(2026, 10, 1)} clinicId="clinic-A" doctorId="doctor-A" branchId="branch-A" onDone={done} onCancel={vi.fn()} />);
    expect(shared).toHaveBeenLastCalledWith(expect.objectContaining({ clinicId: 'clinic-A', branchId: 'branch-A', preselectedDoctor: 'doctor-A' }));
    fireEvent.click(screen.getByRole('button', { name: 'Complete appointment' }));
    expect(done).toHaveBeenCalledTimes(1);
  });
  it('retains the separate multi-session planner and its completion callback', () => {
    const done = vi.fn();
    render(<CalendarProcedureBooking selectedDate={new Date(2026, 10, 1)} clinicId="clinic-A" branchId="all" onDone={done} onCancel={vi.fn()} />);
    expect(planner).toHaveBeenLastCalledWith(expect.objectContaining({ clinicId: 'clinic-A', onDone: done }));
    expect(shared).toHaveBeenLastCalledWith(expect.objectContaining({ branchId: undefined }));
    fireEvent.click(screen.getByRole('button', { name: 'Complete plan' }));
    expect(done).toHaveBeenCalledTimes(1);
  });
  it('forwards a single-procedure template and checks the actual 60-minute duration', async () => {
    const conflict = vi.fn(() => null);
    render(<NewBookingDrawer isOpen onClose={vi.fn()} selectedDate={new Date(2026, 10, 1)} selectedTime="10:00" clinicId="clinic-A" staff={[]} rooms={[]}
      selectedResource={{ id: 'doctor-A', name: 'Doctor A', type: 'doctor' } as any} checkConflict={conflict} />);
    fireEvent.click(screen.getByRole('button', { name: 'Choose template' }));
    expect(shared).toHaveBeenLastCalledWith(expect.objectContaining({ preselectedServiceIds: ['procedure-A'], preselectedDuration: 60, preselectedDoctor: 'doctor-A', preselectedRoom: 'room-A' }));
    await waitFor(() => expect(conflict).toHaveBeenLastCalledWith('doctor-A', new Date(2026, 10, 1, 10), new Date(2026, 10, 1, 11)));
  });
  it('clears the calendar-picked time when booking on another day', () => {
    render(<NewBookingDrawer isOpen onClose={vi.fn()} selectedDate={new Date(2026, 10, 1)} selectedTime="10:00" clinicId="clinic-A" staff={[]} rooms={[]} />);
    fireEvent.change(screen.getByLabelText('Appointment date'), { target: { value: '2026-11-02' } });
    expect(shared).toHaveBeenLastCalledWith(expect.objectContaining({ mode: 'quick', selectedTime: '', selectedDate: new Date(2026, 10, 2) }));
  });
});