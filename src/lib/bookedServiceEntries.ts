interface ServiceSnapshot {
  procedure_id?: string | null;
  service_name?: string | null;
  price?: number | string | null;
}
export interface BookedServiceEntry { id?: string; name?: string; agreedPrice?: number; }

/** Service rows are the agreed-price snapshot, not an appointment's lifecycle label. */
export function bookedServiceEntries(
  primary: BookedServiceEntry,
  services: ServiceSnapshot[],
  appointmentType?: string | null,
): BookedServiceEntry[] {
  const entries: BookedServiceEntry[] = primary.id || primary.name ? [{ ...primary }] : [];
  for (const service of services) {
    const id = service.procedure_id || undefined;
    const name = service.service_name || undefined;
    const price = service.price == null ? undefined : Number(service.price);
    const agreedPrice = price !== undefined && Number.isFinite(price) ? price : undefined;
    const existing = entries.find(entry => id ? entry.id === id : name && entry.name === name);
    if (existing) {
      existing.name = name || existing.name;
      if (agreedPrice !== undefined) existing.agreedPrice = agreedPrice;
    } else if (id || name) {
      entries.push({ id, name, agreedPrice });
    }
  }
  if (!entries.length && appointmentType && !['general', 'consultation', 'routine', 'rebooked'].includes(appointmentType.toLowerCase())) {
    entries.push({ name: appointmentType });
  }
  return entries;
}

export function appointmentServiceLabel(appointment: {
  appointment_type?: string | null;
  appointment_services?: ServiceSnapshot[] | null;
}) {
  const names = (appointment.appointment_services || []).map(service => service.service_name).filter(Boolean);
  return names.length ? names.join(', ') : (appointment.appointment_type || 'Appointment').replace(/_/g, ' ');
}

export function rebookingOrigin(notes?: string | null) {
  return notes?.split('\n').find(line => line.startsWith('Rebooked from appointment on ')) || '';
}