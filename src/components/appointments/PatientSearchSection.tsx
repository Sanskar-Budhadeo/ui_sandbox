import React, { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { Search, User, Phone, Loader2, UserPlus, Mail, Calendar } from 'lucide-react';
import { toast } from 'sonner';
import { Patient } from './appointmentSchema';
import { cn } from '@/lib/utils';
import { extractFunctionError } from '@/lib/supabaseFunctionError';
import { searchClinicPatients } from '@/lib/patients/searchClinicPatients';
import { clinicPatientDisplayId } from '@/lib/clinicPatientDisplayId';
import { usePatientDobRequirement } from '@/hooks/usePatientDobRequirement';

/** Today's date (YYYY-MM-DD) in India time, so ages don't shift near midnight. */
const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

/** KAN-64: exact age in completed years from a YYYY-MM-DD birth date. */
const ageFromDob = (dob: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return '';
  const [ty, tm, td] = todayIST().split('-').map(Number);
  const [by, bm, bd] = dob.split('-').map(Number);
  let a = ty - by;
  if (tm < bm || (tm === bm && td < bd)) a -= 1;
  return a >= 0 && a <= 130 ? String(a) : '';
};

interface PatientSearchSectionProps {
  selectedPatient: Patient | null;
  onPatientSelect: (patient: Patient | null) => void;
  doctorId?: string;
  clinicId?: string;
  showAsCard?: boolean;
  readOnly?: boolean;  // When true, hide "Change" button (for consumer mode)
}

export const PatientSearchSection: React.FC<PatientSearchSectionProps> = ({
  selectedPatient,
  onPatientSelect,
  doctorId,
  clinicId,
  showAsCard = false,
  readOnly = false,
}) => {
  const queryClient = useQueryClient();
  const { requirePatientDob, dobPolicyLoading, dobPolicyError } = usePatientDobRequirement(clinicId);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [searching, setSearching] = useState(false);

  // New patient inline form
  const [showNewForm, setShowNewForm] = useState(false);
  const [newData, setNewData] = useState({
    full_name: '',
    phone: '',
    email: '',
    birthDate: '',
    age: '',
    gender: '',
  });
  const [dobUnknown, setDobUnknown] = useState(false);
  const [creating, setCreating] = useState(false);

  // Search patients across doctor + clinic relationships
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!searchQuery || searchQuery.length < 2) {
        setSearchResults([]);
        return;
      }

      setSearching(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        setSearchResults(clinicId ? await searchClinicPatients(clinicId, searchQuery) : []);
      } catch (error) {
        console.error('Search error:', error);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, doctorId, clinicId]);

  if (selectedPatient) {
    // Ultra compact inline view when showAsCard is false
    if (!showAsCard) {
      return (
        <div className="flex items-center gap-2 p-2 rounded-lg border bg-muted/30">
          <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <span className="text-[10px] font-bold text-primary">
              {selectedPatient.full_name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0 flex items-center gap-2">
            <span className="font-medium text-sm truncate">{selectedPatient.full_name}</span>
            {selectedPatient.phone && (
              <span className="text-xs text-muted-foreground">• {selectedPatient.phone}</span>
            )}
          </div>
          {!readOnly && (
            <Button 
              variant="ghost" 
              size="sm"
              className="h-6 text-[10px] px-2 text-muted-foreground hover:text-foreground"
              onClick={() => onPatientSelect(null)}
            >
              Change
            </Button>
          )}
        </div>
      );
    }
    
    // Default card view (for consumer readOnly mode, show "Booking for" label)
    return (
      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-muted-foreground">
          {readOnly ? 'Booking for' : 'Patient'}
        </Label>
        <div className={cn(
          "rounded-lg border bg-card shadow-sm overflow-hidden transition-all",
          "border-primary/20"
        )}>
          <div className="flex items-center gap-2.5 p-2.5">
            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-primary">
                {selectedPatient.full_name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm text-foreground truncate">{selectedPatient.full_name}</p>
              {selectedPatient.phone && (
                <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  {selectedPatient.phone}
                </p>
              )}
            </div>
            {!readOnly && (
              <Button 
                variant="ghost" 
                size="sm"
                className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
                onClick={() => onPatientSelect(null)}
              >
                Change
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Create new patient handler
  const handleCreateNewPatient = async () => {
    const { full_name, phone, email, birthDate, age, gender } = newData;
    if (!full_name.trim()) { toast.error('Patient name is required'); return; }
    if (!phone.trim()) { toast.error('Phone number is required'); return; }
    if (!gender) { toast.error('Gender is required'); return; }
    if (dobPolicyLoading || dobPolicyError) { toast.error('Clinic settings unavailable. Please try again.'); return; }
    if (requirePatientDob && !birthDate && !age) { toast.error('Date of birth or age is required'); return; }
    const ageNum = age ? parseInt(age, 10) : null;
    if (age && (ageNum === null || Number.isNaN(ageNum) || ageNum < 0 || ageNum > 120)) {
      toast.error('Enter a valid age (0–120)');
      return;
    }

    // KAN-64: age-only entry gives an approximate birth date (1 Jan, India time).
    let resolvedBirthDate = birthDate || null;
    if (!resolvedBirthDate && ageNum != null) {
      const y = Number(todayIST().slice(0, 4)) - ageNum;
      resolvedBirthDate = `${y}-01-01`;
    }

    setCreating(true);
    try {
      // Either doctorId or clinicId is needed. Clinic-level registration auto-links all doctors.
      if (!doctorId && !clinicId) {
        toast.error('Missing clinic context. Cannot register patient.');
        setCreating(false);
        return;
      }

      const { data: fnData, error: fnError } = await supabase.functions.invoke('invite-patient', {
        body: {
          patientName: full_name.trim(),
          patientEmail: email.trim() || null,
          phone: phone.trim(),
          birthDate: resolvedBirthDate,
          gender,
          doctorId: doctorId || undefined,
          clinicId: clinicId || undefined,
          forceCreate: false,
        },
      });

      if (fnError) throw new Error(fnError.message || 'Failed to create patient');
      if (!fnData?.success) throw new Error(fnData?.error || 'Failed to create patient');

      const newId = fnData.userId || fnData.patientId;
      if (!newId) throw new Error('Patient was created but no ID was returned. Please refresh and try again.');

      // Safety net: ensure phone/email/dob/age/gender are persisted on the profile
      if (newId) {
        try {
          const profileUpdate: Record<string, any> = { phone: phone.trim() };
          if (email.trim()) profileUpdate.email = email.trim();
          if (resolvedBirthDate) profileUpdate.birth_date = resolvedBirthDate;
          if (ageNum != null) profileUpdate.age = ageNum;
          if (gender) profileUpdate.gender = gender;
          await supabase.from('profiles').update(profileUpdate as any).eq('id', newId);
        } catch (e) {
          console.warn('Profile update warning:', e);
        }
      }

      // Ensure clinic link exists
      if (clinicId && newId) {
        await supabase.from('clinic_patient_relationships').insert({
          clinic_id: clinicId,
          patient_id: newId,
          relationship_status: 'active',
          consent_given: true,
        } as any).then(({ error: clErr }) => {
          if (clErr && !clErr.message?.includes('duplicate')) console.warn('Clinic link:', clErr.message);
        });
      }

      const createdPatient: Patient = {
        id: newId,
        full_name: full_name.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        birth_date: resolvedBirthDate || null,
        gender: (gender as any) || null,
      };

      if (clinicId) {
        queryClient.setQueryData(['patients', clinicId], (prev: any) => {
          if (!Array.isArray(prev)) return [createdPatient];
          return [createdPatient, ...prev];
        });
      }
      queryClient.setQueryData(['patients'], (prev: any) => {
        if (!Array.isArray(prev)) return [createdPatient];
        return [createdPatient, ...prev];
      });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      if (clinicId) {
        queryClient.invalidateQueries({ queryKey: ['patients', clinicId] });
      }

      onPatientSelect(createdPatient);
      setShowNewForm(false);
      setNewData({ full_name: '', phone: '', email: '', birthDate: '', age: '', gender: '' });
      setDobUnknown(false);
      toast.success('Patient created & selected');
    } catch (err: any) {
      console.error('Error creating patient:', err);
      const msg = await extractFunctionError(err);
      if (msg.includes('PHONE_CONFLICT')) {
        toast.error('Duplicate patient detected — queued for admin review (Merge Patients → Phone Conflicts).');
      } else {
        toast.error(msg);
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label>Patient *</Label>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search by clinic patient ID, name or phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
        {searching && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin" />
        )}
      </div>
      
      {searchResults.length > 0 && (
        <div className="border rounded-lg divide-y max-h-40 overflow-auto">
          {searchResults.map((patient) => (
            <button
              key={patient.id}
              type="button"
              className="w-full p-2 text-left hover:bg-muted flex items-center gap-2"
              onClick={() => {
                onPatientSelect(patient);
                setSearchQuery('');
                setSearchResults([]);
                setShowNewForm(false);
              }}
            >
              <User className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">{patient.full_name}</p>
                {clinicPatientDisplayId(patient) && <p className="text-xs text-muted-foreground">ID: {clinicPatientDisplayId(patient)}</p>}
                {patient.phone && (
                  <p className="text-xs text-muted-foreground">{patient.phone}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* + New Patient button */}
      {!showNewForm && !readOnly && (
        <Button
          variant="outline"
          size="sm"
          type="button"
          className="w-full h-8 text-xs gap-1.5 border-dashed"
          onClick={() => setShowNewForm(true)}
        >
          <UserPlus className="h-3.5 w-3.5" />
          Create New Patient
        </Button>
      )}

      {/* Inline New Patient Form */}
      {showNewForm && (
        <div className="border rounded-lg p-3 space-y-3 bg-muted/10">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium">New Patient</p>
            <Button variant="ghost" size="sm" type="button" className="h-6 text-[10px] px-2" onClick={() => setShowNewForm(false)}>Cancel</Button>
          </div>
          <div className="space-y-2">
            <div className="relative">
              <User className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Full Name *"
                value={newData.full_name}
                onChange={(e) => setNewData(d => ({ ...d, full_name: e.target.value }))}
                className="pl-8 h-8 text-xs"
              />
            </div>
            <div className="relative">
              <Phone className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Phone *"
                value={newData.phone}
                onChange={(e) => setNewData(d => ({ ...d, phone: e.target.value }))}
                className="pl-8 h-8 text-xs"
              />
            </div>
            <div className="relative">
              <Mail className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Email (optional)"
                type="email"
                value={newData.email}
                onChange={(e) => setNewData(d => ({ ...d, email: e.target.value }))}
                className="pl-8 h-8 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {!dobUnknown ? (
                <div className="relative">
                  <Calendar className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    type="date"
                    placeholder={requirePatientDob ? 'Date of Birth *' : 'Date of Birth (Optional)'}
                    value={newData.birthDate}
                    max={new Date().toISOString().split('T')[0]}
                    onChange={(e) => setNewData(d => ({ ...d, birthDate: e.target.value, age: ageFromDob(e.target.value) }))}
                    className="pl-8 h-8 text-xs"
                  />
                  {newData.age !== '' && (
                    <span className="absolute right-8 top-2 text-[10px] text-muted-foreground pointer-events-none">{newData.age} yrs</span>
                  )}
                </div>
              ) : (
                <Input
                  type="number"
                  min={0}
                  max={120}
                  placeholder={requirePatientDob ? 'Age *' : 'Age (Optional)'}
                  value={newData.age}
                  onChange={(e) => setNewData(d => ({ ...d, age: e.target.value, birthDate: '' }))}
                  className="h-8 text-xs"
                />
              )}
              <Select value={newData.gender} onValueChange={(v) => setNewData(d => ({ ...d, gender: v }))}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Gender *" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <button
              type="button"
              className="text-[10px] text-muted-foreground hover:text-foreground underline"
              onClick={() => { setDobUnknown(v => !v); setNewData(d => ({ ...d, birthDate: '', age: '' })); }}
            >
              {dobUnknown ? 'Use date of birth instead' : "Don't know DOB? Enter age"}
            </button>
          </div>
          <Button
            size="sm"
            type="button"
            className="w-full h-8 text-xs"
            onClick={handleCreateNewPatient}
            disabled={creating}
          >
            {creating && <Loader2 className="h-3 w-3 animate-spin mr-1.5" />}
            Create & Select Patient
          </Button>
        </div>
      )}
    </div>
  );
};
