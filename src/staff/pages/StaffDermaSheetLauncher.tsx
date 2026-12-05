import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Layers, UserRound, ArrowRight, Loader2, Phone, Calendar } from 'lucide-react';
import { searchPatients as sharedPatientSearch } from '@/shared/hooks/usePatientSearch';
import { useStaffAuth } from '@/staff/hooks/useStaffAuth';
import { toast } from 'sonner';

export default function StaffDermaSheetLauncher() {
  const navigate = useNavigate();
  const { staffProfile } = useStaffAuth();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setHasSearched(true);
    try {
      const results = await sharedPatientSearch(query.trim(), {
        withEmail: true,
        clinicId: staffProfile?.clinic_id || null,
      });
      setPatients(results || []);
    } catch (err: any) {
      toast.error(err.message || 'Error searching patients');
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (patientId: string) => {
    navigate(`/staff/case-sheet/${patientId}`);
  };

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Layers className="h-6 w-6 text-primary" />
            DermaSheet Clinical Launcher
          </h1>
          <p className="text-sm text-muted-foreground">
            Search and select a patient to open their active clinical DermaSheet
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Select Patient</CardTitle>
          <CardDescription>
            Search by patient name, phone number, or patient ID
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type patient name, phone, or ID..."
                className="pl-9"
                autoFocus
              />
            </div>
            <Button type="submit" disabled={loading || !query.trim()}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Search className="h-4 w-4 mr-1" />}
              Search
            </Button>
          </form>

          <div className="mt-6 space-y-2">
            {loading && (
              <div className="py-8 text-center text-muted-foreground flex items-center justify-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <span>Searching patients...</span>
              </div>
            )}

            {!loading && hasSearched && patients.length === 0 && (
              <div className="py-8 text-center text-muted-foreground border rounded-lg bg-muted/20">
                <UserRound className="h-8 w-8 mx-auto mb-2 text-muted-foreground/60" />
                <p>No patients found matching "{query}"</p>
                <p className="text-xs mt-1">Check spelling or search by phone number</p>
              </div>
            )}

            {!loading && patients.map((patient) => (
              <div
                key={patient.id}
                onClick={() => handleSelect(patient.id)}
                className="flex items-center justify-between p-3.5 border rounded-lg hover:border-primary/50 hover:bg-muted/40 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm">
                    {patient.full_name?.charAt(0)?.toUpperCase() || 'P'}
                  </div>
                  <div>
                    <div className="font-medium text-foreground flex items-center gap-2">
                      {patient.full_name}
                      {patient.custom_id && (
                        <span className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground font-mono">
                          {patient.custom_id}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-3 mt-0.5">
                      {patient.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {patient.phone}
                        </span>
                      )}
                      {patient.gender && (
                        <span>{patient.gender}</span>
                      )}
                      {patient.age && (
                        <span>{patient.age} yrs</span>
                      )}
                    </div>
                  </div>
                </div>
                <Button size="sm" variant="ghost" className="gap-1 group-hover:translate-x-1 transition-transform">
                  Open DermaSheet
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
