import { createContext } from 'react';

// Calendar children inherit the scheduler's clinic, including staff and doctor portals.
export const CalendarClinicContext = createContext<string | undefined>(undefined);