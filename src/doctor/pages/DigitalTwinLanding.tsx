import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Search, User } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { useState } from 'react';
import { searchPatients } from '@/shared/hooks/usePatientSearch';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface PatientResult {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
}

export default function DigitalTwinLanding() {
  const { user } = useDoctorAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<PatientResult[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (term: string) => {
    setSearch(term);
    if (!term || term.length < 2 || !user) {
      setResults([]);
      return;
    }

    setLoading(true);
    try {
      const patients = await searchPatients(term, { clinicId: await doctorClinicId(user.id), withEmail: true });
      setResults(patients as PatientResult[]);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <div className="mx-auto h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
          <Box className="h-8 w-8 text-primary" />
        </div>
        <h2 className="text-2xl font-bold">Digital Twin</h2>
        <p className="text-muted-foreground">
          Select a patient to view their 3D facial & scalp mapping
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search patients by name..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {loading && (
        <div className="text-center py-4 text-sm text-muted-foreground">Searching...</div>
      )}

      {results.length > 0 && (
        <div className="border rounded-lg divide-y">
          {results.map((patient) => (
            <button
              key={patient.id}
              onClick={() => navigate(`/doctor/patient/${patient.id}/digital-twin`)}
              className="w-full flex items-center gap-3 p-3 hover:bg-muted/50 transition-colors text-left"
            >
              <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <User className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="font-medium text-sm">{patient.full_name}</p>
                <p className="text-xs text-muted-foreground">{patient.phone || patientContactEmail(patient.email)}</p>
              </div>
            </button>
          ))}
        </div>
      )}

      {search.length >= 2 && !loading && results.length === 0 && (
        <p className="text-center text-sm text-muted-foreground py-4">No patients found</p>
      )}
    </div>
  );
}
