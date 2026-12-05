import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Search, UserCheck, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

interface PatientSelectorProps {
  onSelect: (patient: any) => void;
}

export const PatientSelector: React.FC<PatientSelectorProps> = ({ onSelect }) => {
  const [search, setSearch] = React.useState('');

  const { data: patientsWithConsent, isLoading } = useQuery({
    queryKey: ['patients-with-consent'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('patient_marketing_consent')
        .select(`
          *,
          patient:profiles!patient_id (
            id,
            full_name,
            email
          )
        `)
        .eq('doctor_id', user.id)
        .eq('consent_given', true)
        .order('consent_date', { ascending: false });

      if (error) throw error;
      return data;
    }
  });

  const filteredPatients = patientsWithConsent?.filter(consent =>
    consent.patient.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    consent.patient.email?.toLowerCase().includes(search.toLowerCase())
  );

  if (isLoading) {
    return <Card className="p-6">Loading patients...</Card>;
  }

  if (!patientsWithConsent || patientsWithConsent.length === 0) {
    return (
      <Card className="p-6">
        <div className="text-center py-8">
          <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">No Patients with Marketing Consent</h3>
          <p className="text-sm text-muted-foreground">
            Request marketing consent from patients to start creating social media posts.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search patients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPatients?.map((consent) => (
            <Card
              key={consent.id}
              className="p-4 cursor-pointer hover:bg-accent/50 transition-colors"
              onClick={() => onSelect(consent.patient)}
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-full bg-primary/10">
                  <UserCheck className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium truncate">{consent.patient.full_name || 'Unnamed Patient'}</h4>
                  <p className="text-sm text-muted-foreground truncate">{consent.patient.email}</p>
                  <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="px-2 py-1 rounded-full bg-green-500/10 text-green-700">
                      Consent Active
                    </span>
                    {consent.consent_expiry_date && (
                      <span>
                        Expires {format(new Date(consent.consent_expiry_date), 'MMM d, yyyy')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </Card>
  );
};