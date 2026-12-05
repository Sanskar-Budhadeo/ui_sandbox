import { useEffect, useRef } from 'react';
import { useAppointmentAvailability } from '@/hooks/useAppointmentAvailability';
import { doctorFitsSlot } from '@/lib/booking/quickBookChoice';

export function QuickBookDoctorProbe({ id, branchId, date, time, duration, onResult }: {
  id: string; branchId: string; date: Date; time: string; duration: number;
  onResult: (id: string, fits: boolean | null) => void;
}) {
  const availability = useAppointmentAvailability({ doctorId: id, branchId, date, slotMinutes: duration });
  const callback = useRef(onResult); callback.current = onResult;
  const pending = availability.isLoading || availability.isFetching;
  const fits = doctorFitsSlot(availability, date, time, duration);
  useEffect(() => { callback.current(id, pending ? null : fits); }, [id, pending, fits]);
  return null;
}