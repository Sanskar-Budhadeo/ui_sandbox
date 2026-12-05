import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { User, UserPlus, Search, Check } from 'lucide-react';
import { AddPatientDialog } from '@/components/doctor/AddPatientDialog';
import { resolveClinicId } from '@/shared/hooks/usePatientSearch';
import { searchClinicPatients } from '@/lib/patients/searchClinicPatients';
import { clinicPatientDisplayId } from '@/lib/clinicPatientDisplayId';

interface SelectPatientStepProps {
  selectedPatientId: string | null;
  onSelectPatient: (patientId: string) => void;
}

export const SelectPatientStep: React.FC<SelectPatientStepProps> = ({
  selectedPatientId,
  onSelectPatient
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [doctorId, setDoctorId] = useState<string>('');
  const [clinicId, setClinicId] = useState<string | null>(null);

  const { data: patients, isLoading } = useQuery({
    queryKey: ['doctor-patients'],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error('Not authenticated');

      const cid = await resolveClinicId(userData.user.id);
      if (cid) setClinicId(cid);

      const { data: dp } = await supabase
        .from('doctor_profiles')
        .select('user_id, clinic_id')
        .eq('user_id', userData.user.id)
        .maybeSingle();

      const isDoctor = !!dp;
      if (isDoctor) {
        setDoctorId(userData.user.id);
      } else {
        setDoctorId('');
      }

      const effectiveClinicId = cid || dp?.clinic_id;
      return effectiveClinicId ? searchClinicPatients(effectiveClinicId, '') : [];
    }
  });

  const isTempEmail = (e?: string | null) => !e || /@medikno-temp\.local$/i.test(e);
  const q = searchTerm.trim().toLowerCase();
  const qDigits = searchTerm.replace(/\D/g, '');
  const filteredPatients = (patients?.filter((patient: any) =>
    clinicPatientDisplayId(patient).toLowerCase().includes(q) && !!clinicPatientDisplayId(patient) ||
    patient.full_name?.toLowerCase().includes(q) ||
    (!isTempEmail(patient.email) && q.length >= 3 && patient.email?.toLowerCase().includes(q)) ||
    (qDigits.length >= 3 && patient.phone?.replace(/\D/g, '').includes(qDigits))
  ) || []).sort((a: any, b: any) => {
    const as = a.full_name?.toLowerCase().startsWith(q) ? 0 : 1;
    const bs = b.full_name?.toLowerCase().startsWith(q) ? 0 : 1;
    return as - bs || String(a.full_name || '').localeCompare(String(b.full_name || ''));
  });

  const selectedPatient = patients?.find(p => p.id === selectedPatientId);

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-base font-semibold mb-1">Select Patient</h3>
        <p className="text-xs text-muted-foreground">
          Choose the patient for this procedure
        </p>
      </div>

      {/* Inline Search Input - Always Visible */}
      <div className="space-y-2">
        <label className="text-xs font-medium block">Search Patient</label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Type clinic patient ID, name or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-10 text-sm pl-10 pr-4"
            autoFocus
          />
        </div>

        {/* Inline Results - Shows only when typing */}
        {searchTerm.length > 0 && (
          <div className="border rounded-lg bg-background shadow-sm">
            {isLoading ? (
              <div className="flex items-center justify-center py-4">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : (
              <ScrollArea className="max-h-[200px]">
                <div className="p-1 space-y-0.5">
                  {filteredPatients.length === 0 ? (
                    <div className="text-center py-3 text-xs text-muted-foreground">
                      No patients found matching "{searchTerm}"
                    </div>
                  ) : (
                    filteredPatients.map((patient) => (
                      <div
                        key={patient.id}
                        onClick={() => {
                          onSelectPatient(patient.id);
                          setSearchTerm('');
                        }}
                        className="p-2.5 rounded-md hover:bg-muted cursor-pointer active:bg-muted/80 min-h-[48px] flex items-center gap-2"
                      >
                        <User className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <div className="font-medium text-sm truncate">{patient.full_name}</div>
                          {clinicPatientDisplayId(patient) && <div className="text-xs text-muted-foreground">ID: {clinicPatientDisplayId(patient)}</div>}
                          <div className="text-xs text-muted-foreground truncate">
                            {[!isTempEmail(patient.email) ? patient.email : null, patient.phone].filter(Boolean).join(' • ')}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            )}
          </div>
        )}
      </div>

      {/* Selected Patient Confirmation */}
      {selectedPatient && (
        <div className="p-2.5 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-green-600 flex-shrink-0" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-medium text-sm text-green-900 truncate">{selectedPatient.full_name}</span>
              <span className="text-xs text-green-700 truncate">{!isTempEmail(selectedPatient.email) ? selectedPatient.email : selectedPatient.phone}</span>
            </div>
          </div>
        </div>
      )}

      {/* Add New Patient Button */}
      <AddPatientDialog 
        doctorId={doctorId}
        clinicId={clinicId || undefined}
        allowDoctorSelection={!doctorId}
        onPatientAdded={onSelectPatient}
      >
        <Button variant="outline" size="sm" className="w-full justify-start h-9">
          <UserPlus className="w-4 h-4 mr-2" />
          Create New Patient
        </Button>
      </AddPatientDialog>
    </div>
  );
};

export default SelectPatientStep;
