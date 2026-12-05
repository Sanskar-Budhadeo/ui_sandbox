// Zenoti-style Resource Scheduler Types

// Appointment status codes - aligned with appointment_statuses master table
// Master table codes: booked, checked_in, ai_scan, scan_done, in_progress, pay_pending, completed, cancelled, no_show
export type AppointmentStatus = 
  | 'booked'           // New/Booked - Yellow (DB: booked)
  | 'tentative'        // Tentative hold - Amber
  | 'confirmed'        // Confirmed by patient - Emerald
  | 'checked_in'       // Guest has arrived - Green (DB: checked_in)
  | 'ai_scan'          // Waiting for AI analysis - Blue (DB: ai_scan)
  | 'scan_done'        // AI scan finished - Cyan (DB: scan_done)
  | 'consultation_started' // Doctor started the visit workflow - Violet (DB: consultation_started)
  | 'in_progress'      // In Procedure - Orange (DB: in_progress)
  | 'pay_pending'      // Payment Pending - Pink (DB: pay_pending)
  | 'amended'          // Modified with additional services/consumables - Amber (DB: amended)
  | 'completed'        // Paid & Done - Gray (DB: completed)
  | 'cancelled'        // Cancelled - Dark Gray (DB: cancelled)
  | 'dropped'          // Dropped with reason - Rose
  | 'no_show'          // No Show - Red (DB: no_show)
  | 'voided'           // Voided/Refunded - Dark Gray
  | 'blocked';         // Maintenance/Blocked - Black

// Legacy status aliases for backward compatibility
export const STATUS_ALIASES: Record<string, AppointmentStatus> = {
  'pending_ai_scan': 'ai_scan',
  'scan_completed': 'scan_done',
  'payment_pending': 'pay_pending',
};

export type PaymentStatus = 'pending' | 'partial' | 'paid' | 'waived';

export type ViewMode = 'by_provider' | 'by_room';

export interface Resource {
  id: string;
  name: string;
  type: 'doctor' | 'room' | 'equipment';
  /** Practitioner kind for provider columns: doctors vs therapists */
  role?: 'doctor' | 'therapist';
  /** Actual staff role shown under the name (e.g. "front desk", "branch admin"). */
  roleLabel?: string;
  isAvailable: boolean;
  /** Shown on the calendar column when isAvailable === false */
  unavailableReason?: string;
  avatarUrl?: string;
  color?: string;
  branchId?: string;
  workingHours?: {
    startMinutes: number;
    endMinutes: number;
  };
}

export interface AppointmentService {
  name: string;
  price: number;
  category?: string;
  originalPrice?: number;
  discountPercent?: number;
  discountAmount?: number;
  invoiceItemId?: string;
  refId?: string;
  itemType?: string;
  /** Set when staff edited the price on this bill. `price` stays the pre-GST base. */
  priceEdit?: {
    listPrice: number;
    enteredPrice: number;
    mode: 'inclusive' | 'exclusive';
    reason: string;
    editedBy: string;
    editedByName: string;
    editedAt: string;
    prev: { price: number; originalPrice?: number };
  };
}

export interface SchedulerAppointment {
  id: string;
  /** Extra room slots for services added to this visit (one visit, several rooms). */
  roomSlots?: Array<{ resourceId: string; startTime: Date; endTime: Date; label?: string }>;
  patientId: string;
  /** Clinic patient code (same ID shown on the patient profile). */
  patientCode?: string;
  patientName: string;
  patientPhone?: string;
  serviceType: string;
  serviceName: string;
  providerId: string;
  providerName: string;
  resourceId?: string;
  resourceName?: string;
  startTime: Date;
  endTime: Date;
  durationMinutes: number;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  /** Direct invoice ID if one exists for this appointment (KAN-112). */
  invoiceId?: string;
  invoice_id?: string;
  procedureId?: string;
  /** KAN-25: open package invoice with an unpaid balance (installments). */
  packageDueInvoiceId?: string;
  packageBalanceDue?: number;
  hasSpecialNotes: boolean;
  notes?: string;
  branchId?: string;
  branchCode?: string;
  appointmentNumber?: string;
  previousVisits?: number;
  receiptNumber?: string;
  checkedInAt?: Date;
  serviceStartedAt?: Date;
  serviceCompletedAt?: Date;
  // AI scan workflow
  aiScanStatus?: 'pending' | 'in_progress' | 'completed' | 'failed' | null;
  aiScanStartedAt?: Date;
  aiScanCompletedAt?: Date;
  linkedAnalysisId?: string;
  // Merged appointment tracking
  mergedIds?: string[];
  mergedServiceNames?: string[];
  // Consultation type derived from previousVisits
  consultationType: 'new' | 'follow_up';
  // Created by tracking
  createdById?: string;
  createdByName?: string;
  // Service pricing
  services?: AppointmentService[];
  totalServicePrice?: number;
  // Patient loyalty & membership
  loyaltyTier?: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | null;
  hasActiveMembership?: boolean;
  hasPurchasedPackage?: boolean;
  // Package sessions
  activePackage?: {
    name: string;
    completedSessions: number;
    totalSessions: number;
  } | null;
  // Treatment plan/procedure session info for badges
  planSessionId?: string;
  procedureSessionId?: string;
  planInfo?: {
    planId: string;
    planName: string;
    sessionNumber: number;
    totalSessions: number;
    planStatus: string;
  } | null;
  procedureInfo?: {
    procedureName: string;
    sessionNumber: number;
    totalSessions: number;
  } | null;
  // No-show risk prediction
  noShowRisk?: {
    riskLevel: 'low' | 'medium' | 'high' | 'critical';
    riskScore: number;
    riskFactors?: Record<string, any>;
  } | null;
  // Prior doctor visit
  hasPriorDoctorVisit?: boolean;
  // Booking taxonomy
  appointmentCategory?: 'clinical' | 'procedure';
  visitType?: 'baseline' | 'follow_up';
}

export interface TimeSlot {
  time: string; // HH:mm format
  hour: number;
  minute: number;
  displayTime: string;
}

export interface ResourceColumn {
  resource: Resource;
  appointments: SchedulerAppointment[];
}

export interface SchedulerConfig {
  startHour: number;    // Default: 8 (8 AM)
  endHour: number;      // Default: 20 (8 PM)
  slotInterval: number; // Default: 15 (minutes)
  allowOverlap: boolean;
  showGhostBlocks: boolean;
}

// Status color mapping
export const STATUS_COLORS: Record<AppointmentStatus, { bg: string; text: string; border: string }> = {
  booked: {
    bg: 'bg-yellow-200',
    text: 'text-yellow-900',
    border: 'border-yellow-400'
  },
  tentative: {
    bg: 'bg-amber-100',
    text: 'text-amber-900',
    border: 'border-amber-400'
  },
  confirmed: {
    bg: 'bg-emerald-100',
    text: 'text-emerald-900',
    border: 'border-emerald-400'
  },
  dropped: {
    bg: 'bg-rose-100',
    text: 'text-rose-900',
    border: 'border-rose-400'
  },
  checked_in: {
    bg: 'bg-green-200',
    text: 'text-green-900',
    border: 'border-green-400'
  },
  ai_scan: {
    bg: 'bg-blue-200',
    text: 'text-blue-900',
    border: 'border-blue-400'
  },
  scan_done: {
    bg: 'bg-cyan-200',
    text: 'text-cyan-900',
    border: 'border-cyan-400'
  },
  consultation_started: {
    bg: 'bg-violet-200',
    text: 'text-violet-900',
    border: 'border-violet-400'
  },
  in_progress: {
    bg: 'bg-orange-200',
    text: 'text-orange-900',
    border: 'border-orange-400'
  },
  pay_pending: {
    bg: 'bg-pink-200',
    text: 'text-pink-900',
    border: 'border-pink-400'
  },
  amended: {
    bg: 'bg-amber-100',
    text: 'text-amber-800',
    border: 'border-amber-300'
  },
  completed: {
    bg: 'bg-gray-200',
    text: 'text-gray-700',
    border: 'border-gray-400'
  },
  cancelled: {
    bg: 'bg-gray-300',
    text: 'text-gray-500',
    border: 'border-gray-500'
  },
  no_show: {
    bg: 'bg-red-200',
    text: 'text-red-900',
    border: 'border-red-500'
  },
  voided: {
    bg: 'bg-gray-300',
    text: 'text-gray-500',
    border: 'border-gray-500'
  },
  blocked: {
    bg: 'bg-gray-800',
    text: 'text-gray-200',
    border: 'border-gray-900'
  }
};

// A scan is only "done" when both a completed scan session AND a linked
// analysis/report row exist. A raw ai_scan_status of 'completed' with no
// linked_analysis_id means no report was ever produced, so it must not be
// treated as a successful scan.
export function isScanReallyComplete(
  aiScanStatus?: string | null,
  linkedAnalysisId?: string | null
): boolean {
  return aiScanStatus === 'completed' && !!linkedAnalysisId;
}

// Derive appointment status from database fields
export function deriveAppointmentStatus(
  dbStatus: string,
  checkedInAt?: string | null,
  serviceStartedAt?: string | null,
  serviceCompletedAt?: string | null,
  paymentStatus?: string | null,
  aiScanStatus?: string | null,
  linkedAnalysisId?: string | null
): AppointmentStatus {
  if (dbStatus === 'cancelled') return 'cancelled';
  if (dbStatus === 'no_show') return 'no_show';
  if (dbStatus === 'blocked') return 'blocked';
  if (dbStatus === 'dropped') return 'dropped';
  if (dbStatus === 'tentative') return 'tentative';
  if (dbStatus === 'confirmed' && !checkedInAt) return 'confirmed';

  // If DB status is already completed or amended, reflect it in UI (even if timestamps are missing)
  if (dbStatus === 'completed') return 'completed';
  if (dbStatus === 'amended') return 'amended';
  
  // Check workflow progression
  if (serviceCompletedAt) {
    if (paymentStatus === 'paid' || paymentStatus === 'waived') {
      return 'completed';
    }
    return 'pay_pending';
  }
  
  if (serviceStartedAt) return 'in_progress';

  // Consultation-started: doctor opened the visit workflow but service not started yet
  if (dbStatus === 'consultation_started') return 'consultation_started';

  // AI scan workflow (after check-in, before procedure)
  if (isScanReallyComplete(aiScanStatus, linkedAnalysisId) || dbStatus === 'scan_done' || dbStatus === 'scan_completed') return 'scan_done';
  if (aiScanStatus === 'pending' || dbStatus === 'pending_ai_scan' || dbStatus === 'in_scan') return 'ai_scan';
  if (checkedInAt || dbStatus === 'checked_in') return 'checked_in';
  
  return 'booked';
}

// Generate time slots for a day
export function generateTimeSlots(
  startHour: number = 8,
  endHour: number = 20,
  intervalMinutes: number = 15
): TimeSlot[] {
  const slots: TimeSlot[] = [];
  
  for (let hour = startHour; hour < endHour; hour++) {
    for (let minute = 0; minute < 60; minute += intervalMinutes) {
      const time = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
      const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const displayTime = minute === 0 
        ? `${displayHour} ${ampm}` 
        : `${displayHour}:${minute.toString().padStart(2, '0')}`;
      
      slots.push({ time, hour, minute, displayTime });
    }
  }
  
  return slots;
}

// Calculate grid row position for an appointment
export function getGridPosition(
  startTime: Date,
  startHour: number,
  intervalMinutes: number
): number {
  const hours = startTime.getHours();
  const minutes = startTime.getMinutes();
  const totalMinutes = (hours - startHour) * 60 + minutes;
  return Math.floor(totalMinutes / intervalMinutes) + 1; // +1 for CSS grid (1-indexed)
}

// Calculate grid row span based on duration
export function getGridSpan(durationMinutes: number, intervalMinutes: number): number {
  return Math.ceil(durationMinutes / intervalMinutes);
}
