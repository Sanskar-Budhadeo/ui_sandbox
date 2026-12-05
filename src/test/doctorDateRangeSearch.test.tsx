import React from 'react';
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ from: vi.fn(), eq: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: state.from } }));
vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <>{children}</>,
  PopoverTrigger: ({ children }: any) => <>{children}</>,
  PopoverContent: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/date-range-picker', () => ({ DateRangePicker: ({ onChange }: any) =>
  <button onClick={() => onChange({ from: new Date(2026, 10, 7), to: new Date(2026, 10, 8) })}>Select test range</button>,
}));
import { MultiDateAppointmentSearch } from '@/components/calendar/MultiDateAppointmentSearch';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('the doctor calendar supplies current clinic ownership regardless of admin status', () => {
  const source = readFileSync('src/doctor/pages/DoctorCalendar.tsx', 'utf8');
  const searchProps = source.match(/<MultiDateAppointmentSearch\s+([\s\S]*?)\/>/)?.[1];
  expect(searchProps).toBeDefined();
  expect(searchProps?.match(/clinicId=\{([^}]+)\}/)?.[1]).toBe('clinic?.id');
  expect(searchProps?.match(/doctorId=\{([^}]+)\}/)?.[1]).toBe('isClinicAdmin ? undefined : user?.id');
});

it('loads a regular doctor’s date-range results with clinic, doctor and branch restrictions', async () => {
  const query: any = {};
  for (const method of ['select', 'gte', 'lt', 'order']) query[method] = vi.fn(() => query);
  query.eq = state.eq.mockImplementation(() => query);
  query.limit = vi.fn(() => query);
  query.then = (resolve: any) => Promise.resolve({ data: [{ id: 'appointment-A', appointment_date: '2026-11-07T10:30:00', status: 'scheduled', appointment_type: 'consultation', patient_id: null, doctor_id: 'doctor-A' }], error: null }).then(resolve);
  state.from.mockReturnValue(query);
  render(<MultiDateAppointmentSearch defaultOpen clinicId="clinic-A" doctorId="doctor-A" branchId="branch-A" onSelectDate={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Select test range' }));
  await waitFor(() => expect(screen.getByText('scheduled')).toBeTruthy());
  expect(state.from).toHaveBeenCalledWith('appointments');
  expect(state.eq).toHaveBeenCalledWith('clinic_id', 'clinic-A');
  expect(state.eq).toHaveBeenCalledWith('doctor_id', 'doctor-A');
  expect(state.eq).toHaveBeenCalledWith('branch_id', 'branch-A');
});

it('does not query appointments when clinic ownership is unknown, even with a doctor ID', () => {
  render(<MultiDateAppointmentSearch defaultOpen doctorId="doctor-A" onSelectDate={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Select test range' }));
  expect(state.from).not.toHaveBeenCalled();
});