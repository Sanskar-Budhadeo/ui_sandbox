import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Search, User, ArrowRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
    <div className="min-h-full bg-white space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Digital Twin</h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          Select a patient to view their 3D facial &amp; scalp mapping
        </p>
      </div>

      {/* Two-Column Clinical Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Panel: Patient Search */}
        <Card className="lg:col-span-5 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-neutral-950">Find Patient</h2>
            <p className="text-xs text-neutral-500 mt-0.5">Search by name to open 3D mapping</p>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
            <Input
              placeholder="Search patients by name..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-9 h-10 rounded-lg border-neutral-200 bg-[#FAF8F4]/60 focus:bg-white focus-visible:ring-neutral-950 text-sm"
            />
          </div>

          {loading && (
            <div className="text-center py-4 text-xs text-neutral-500">Searching...</div>
          )}

          {results.length > 0 && (
            <div className="border border-neutral-200 rounded-lg divide-y divide-neutral-100 overflow-hidden">
              {results.map((patient) => (
                <button
                  key={patient.id}
                  type="button"
                  onClick={() => navigate(`/doctor/patient/${patient.id}/digital-twin`)}
                  className="w-full flex items-center justify-between gap-3 p-3 bg-white hover:bg-[#FAF8F4] transition-colors text-left group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-neutral-950 flex items-center justify-center shrink-0">
                      <User className="h-4 w-4 text-white" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-neutral-950 truncate">{patient.full_name}</p>
                      <p className="text-xs text-neutral-500 truncate">{patient.phone || patientContactEmail(patient.email)}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-neutral-400 group-hover:text-neutral-950 shrink-0 transition-colors" />
                </button>
              ))}
            </div>
          )}

          {search.length >= 2 && !loading && results.length === 0 && (
            <p className="text-center text-xs text-neutral-500 py-4">No patients found</p>
          )}

          {search.length < 2 && !loading && (
            <p className="text-xs text-neutral-500 pt-1">
              Type at least 2 characters to search clinic patients.
            </p>
          )}
        </Card>

        {/* Right Panel: 3D Mapping Workspace Empty State */}
        <Card className="lg:col-span-7 rounded-xl border border-neutral-200 bg-[#FAF8F4]/60 p-6 sm:p-10 text-center shadow-none">
          <div className="max-w-md mx-auto space-y-3">
            <div className="h-12 w-12 rounded-xl bg-white border border-neutral-200 mx-auto flex items-center justify-center">
              <Box className="h-6 w-6 text-neutral-800" />
            </div>
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px] font-medium">
              3D Facial &amp; Scalp Mapping
            </Badge>
            <h3 className="text-base font-semibold text-neutral-950">No patient selected</h3>
            <p className="text-xs sm:text-sm text-neutral-500 leading-relaxed">
              Search and select a patient on the left to open their interactive 3D facial &amp; scalp map, lesion pins, and progression timeline.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
