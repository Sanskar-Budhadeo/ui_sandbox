import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Calendar, User, Search, Clock } from 'lucide-react';
import { format, startOfDay, endOfDay } from 'date-fns';
import { searchClinicPatients } from '@/lib/patients/searchClinicPatients';
import { clinicPatientDisplayId } from '@/lib/clinicPatientDisplayId';

interface SelectedPatient {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
  appointmentId?: string;
  isWalkIn?: boolean;
}

interface Appointment {
  id: string;
  patient_id: string;
  appointment_date: string;
  appointment_type: string;
  status: string;
  patient: {
    id: string;
    full_name: string;
    email?: string;
    phone?: string;
  };
}

interface WalkInPatient {
  id: string;
  clinic_patient_id?: string | null;
  patient_code?: string | null;
  full_name: string;
  email?: string;
  phone?: string;
}

const normalizeSearch = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase();

// Every typed word must appear somewhere; extra/trailing spaces in saved names don't matter.
const matchesPatientSearch = (patient: WalkInPatient, search: string) => {
  const words = normalizeSearch(search).split(' ').filter(Boolean);
  if (!words.length) return false;
  const hay = normalizeSearch([patient.full_name, patient.email, patient.phone, clinicPatientDisplayId(patient)].filter(Boolean).join(' '));
  return words.every((w) => hay.includes(w));
};

interface PatientQuickSelectProps {
  doctorId: string;
  clinicId: string | null;
  branchId: string | null;
  selectedPatient: SelectedPatient | null;
  onPatientSelect: (patient: SelectedPatient | null) => void;
}

export const PatientQuickSelect: React.FC<PatientQuickSelectProps> = ({
  doctorId,
  clinicId,
  branchId,
  selectedPatient,
  onPatientSelect
}) => {
  const [todaysAppointments, setTodaysAppointments] = useState<Appointment[]>([]);
  const [walkInPatients, setWalkInPatients] = useState<WalkInPatient[]>([]);
  const [walkInSearch, setWalkInSearch] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [selectionMode, setSelectionMode] = useState<'appointment' | 'walkin'>('appointment');

  // Load today's appointments
  useEffect(() => {
    const loadTodaysAppointments = async () => {
      if (!doctorId) return;
      
      const dayStart = startOfDay(new Date()).toISOString();
      const dayEnd = endOfDay(new Date()).toISOString();
      
      try {
        let query = supabase
          .from('appointments')
          .select(`
            id,
            patient_id,
            appointment_date,
            appointment_type,
            status,
            patient:profiles!appointments_patient_id_fkey (
              id,
              full_name,
              email,
              phone
            )
          `)
          .gte('appointment_date', dayStart)
          .lte('appointment_date', dayEnd)
          // Keep visits listed after the scan (scan_done etc.); hide only cancelled/abandoned ones.
          .not('status', 'in', '("cancelled","canceled","no_show","dropped","voided")')
          .is('deleted_at', null)
          .order('appointment_date', { ascending: true });
        
        // Whole clinic's bookings, not just the shared login's own.
        query = clinicId ? query.eq('clinic_id', clinicId) : query.eq('doctor_id', doctorId);
        // No branch filter: a doctor may be booked at any branch of the clinic,
        // and walk-in/kiosk appointments often carry no branch at all.
        
        const { data, error } = await query;
        
        if (error) throw error;
        
        // Filter out null patients
        const validAppointments = (data || []).filter(apt => apt.patient !== null) as Appointment[];
        setTodaysAppointments(validAppointments);
      } catch (error) {
        console.error('Error loading appointments:', error);
      }
    };
    
    loadTodaysAppointments();
    // Keep the list live: new/changed bookings, returning to the app, and a light poll.
    const channel = supabase
      .channel(`derm-appts-${clinicId || doctorId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments', ...(clinicId ? { filter: `clinic_id=eq.${clinicId}` } : {}) }, () => loadTodaysAppointments())
      .subscribe();
    const onVisible = () => { if (document.visibilityState === 'visible') loadTodaysAppointments(); };
    document.addEventListener('visibilitychange', onVisible);
    const poll = setInterval(loadTodaysAppointments, 30_000);
    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(poll);
    };
  }, [doctorId, clinicId, branchId]);

  // Search walk-in patients
  useEffect(() => {
    const searchWalkIns = async () => {
      const term = normalizeSearch(walkInSearch);

      if (term.length < 2) {
        setWalkInPatients([]);
        return;
      }
      
      setIsSearching(true);
      
      try {
        if (clinicId) {
          setWalkInPatients((await searchClinicPatients(clinicId, term)).slice(0, 10));
          return;
        }
        const patientsById = new Map<string, WalkInPatient>();
        // Search the database (newest first) instead of filtering only the first
        // 100 rows — newly created patients were never in those 100.
        // Query on the longest typed word; all words are then checked locally.
        const safe = term.replace(/[%,()*]/g, ' ').split(' ').filter(Boolean)
          .sort((a, b) => b.length - a.length)[0] || '';
        const orFilter = `full_name.ilike.%${safe}%,phone.ilike.%${safe}%,email.ilike.%${safe}%`;

        if (clinicId) {
          const { data, error } = await supabase
            .from('clinic_patient_relationships')
            .select(`
              patient:profiles!clinic_patient_relationships_patient_id_fkey!inner(
                id,
                full_name,
                email,
                phone
              )
            `)
            .eq('clinic_id', clinicId)
            .eq('relationship_status', 'active')
            .is('deleted_at', null)
            .or(orFilter, { referencedTable: 'patient' })
            .order('created_at', { ascending: false })
            .limit(50);

          if (error) throw error;

          (data || []).forEach((relationship: any) => {
            const patient = relationship.patient as WalkInPatient | null;
            if (patient?.id && matchesPatientSearch(patient, term)) {
              patientsById.set(patient.id, patient);
            }
          });
        }

        setWalkInPatients(Array.from(patientsById.values()).slice(0, 10));
      } catch (error) {
        console.error('Error searching patients:', error);
        setWalkInPatients([]);
      } finally {
        setIsSearching(false);
      }
    };
    
    const debounce = setTimeout(searchWalkIns, 300);
    return () => clearTimeout(debounce);
  }, [walkInSearch, clinicId, doctorId]);

  const handleAppointmentSelect = (appointmentId: string) => {
    const appointment = todaysAppointments.find(apt => apt.id === appointmentId);
    if (appointment && appointment.patient) {
      onPatientSelect({
        id: appointment.patient.id,
        full_name: appointment.patient.full_name,
        email: appointment.patient.email,
        phone: appointment.patient.phone,
        appointmentId: appointment.id,
        isWalkIn: false
      });
    }
  };

  const handleWalkInSelect = (patientId: string) => {
    const patient = walkInPatients.find(p => p.id === patientId);
    if (patient) {
      onPatientSelect({
        id: patient.id,
        full_name: patient.full_name,
        email: patient.email,
        phone: patient.phone,
        isWalkIn: true
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Selection Mode Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setSelectionMode('appointment')}
          className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
            selectionMode === 'appointment'
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          <Calendar className="w-4 h-4 inline mr-1" />
          Appointments ({todaysAppointments.length})
        </button>
        <button
          onClick={() => setSelectionMode('walkin')}
          className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
            selectionMode === 'walkin'
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          <User className="w-4 h-4 inline mr-1" />
          Walk-in
        </button>
      </div>

      {/* Appointment Selection */}
      {selectionMode === 'appointment' && (
        <div>
          <Label className="text-sm text-muted-foreground mb-2 block">
            Today's Scheduled Patients
          </Label>
          {todaysAppointments.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No appointments scheduled for today</p>
            </div>
          ) : (
            <Select
              value={selectedPatient?.appointmentId || ''}
              onValueChange={handleAppointmentSelect}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a patient..." />
              </SelectTrigger>
              <SelectContent>
                {todaysAppointments.map(apt => (
                  <SelectItem key={apt.id} value={apt.id}>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{apt.patient.full_name}</span>
                      <Badge variant="outline" className="text-xs">
                        <Clock className="w-3 h-3 mr-1" />
                        {format(new Date(apt.appointment_date), 'h:mm a')}
                      </Badge>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      )}

      {/* Walk-in Search */}
      {selectionMode === 'walkin' && (
        <div>
          <Label className="text-sm text-muted-foreground mb-2 block">
            Search by Clinic Patient ID, Name or Phone
          </Label>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Enter clinic patient ID, name or phone..."
              value={walkInSearch}
              onChange={(e) => setWalkInSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          
          {isSearching && (
            <div className="text-center py-4 text-muted-foreground text-sm">
              Searching...
            </div>
          )}
          
          {walkInSearch.length >= 2 && !isSearching && walkInPatients.length === 0 && (
            <div className="text-center py-4 text-muted-foreground text-sm">
              No patients found
            </div>
          )}
          
          {walkInPatients.length > 0 && (
            <div className="mt-2 space-y-1 max-h-48 overflow-y-auto">
              {walkInPatients.map(patient => (
                <button
                  key={patient.id}
                  onClick={() => handleWalkInSelect(patient.id)}
                  className={`w-full text-left p-3 rounded-lg transition-colors ${
                    selectedPatient?.id === patient.id
                      ? 'bg-primary/10 border border-primary'
                      : 'bg-muted hover:bg-muted/80'
                  }`}
                >
                  <p className="font-medium">{patient.full_name}</p>
                  {clinicPatientDisplayId(patient) && <p className="text-sm text-muted-foreground">ID: {clinicPatientDisplayId(patient)}</p>}
                  {patient.phone && (
                    <p className="text-sm text-muted-foreground">{patient.phone}</p>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PatientQuickSelect;
