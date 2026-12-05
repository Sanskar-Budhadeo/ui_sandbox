import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Search, Plus, User, Check } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface SelectedPatient {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
}

interface GPPatientListProps {
  gpProfileId: string;
  gpUserId: string;
  selectedPatient: SelectedPatient | null;
  onPatientSelect: (patient: SelectedPatient | null) => void;
}

export const GPPatientList: React.FC<GPPatientListProps> = ({
  gpProfileId,
  gpUserId,
  selectedPatient,
  onPatientSelect,
}) => {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newPatientEmail, setNewPatientEmail] = useState('');
  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  // Fetch GP's patients
  const { data: patients, isLoading, refetch } = useQuery({
    queryKey: ['gp-patients', gpProfileId, searchQuery],
    queryFn: async () => {
      if (!gpProfileId) return [];
      
      let query = supabase
        .from('gp_patient_relationships')
        .select(`
          id,
          patient_id,
          relationship_status
        `)
        .eq('gp_id', gpProfileId)
        .eq('relationship_status', 'active');

      const { data: relationships, error } = await query;
      if (error) throw error;
      if (!relationships?.length) return [];

      const patientIds = relationships.map(r => r.patient_id);
      
      let profileQuery = supabase
        .from('profiles')
        .select('id, full_name, email, phone')
        .in('id', patientIds);

      if (searchQuery.trim()) {
        profileQuery = profileQuery.or(`full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%,phone.ilike.%${searchQuery}%`);
      }

      const { data: profiles, error: profileError } = await profileQuery;
      if (profileError) throw profileError;
      
      return profiles || [];
    },
    enabled: !!gpProfileId,
  });

  const handleAddExistingPatient = async () => {
    if (!newPatientEmail.trim() && !newPatientPhone.trim()) {
      toast({ title: 'Error', description: 'Please enter email or phone', variant: 'destructive' });
      return;
    }

    setIsAdding(true);
    try {
      // Search for existing user
      let query = supabase.from('profiles').select('id, full_name, email, phone');
      
      if (newPatientEmail.trim()) {
        query = query.eq('email', newPatientEmail.trim());
      } else if (newPatientPhone.trim()) {
        query = query.eq('phone', newPatientPhone.trim());
      }
      
      const { data: existingUser, error: searchError } = await query.maybeSingle();
      
      if (searchError) throw searchError;
      
      if (!existingUser) {
        toast({ title: 'Patient not found', description: 'No user found with that email/phone. They need to register on Medikno first.', variant: 'destructive' });
        return;
      }

      // Create relationship
      const { error: relError } = await supabase
        .from('gp_patient_relationships')
        .insert({
          gp_id: gpProfileId,
          patient_id: existingUser.id,
          relationship_status: 'active'
        });

      if (relError) {
        if (relError.code === '23505') {
          toast({ title: 'Already added', description: 'This patient is already in your list.' });
        } else {
          throw relError;
        }
        return;
      }

      toast({ title: 'Patient Added', description: `${existingUser.full_name} has been added to your patients.` });
      setAddDialogOpen(false);
      setNewPatientEmail('');
      setNewPatientPhone('');
      refetch();
    } catch (error) {
      console.error('Error adding patient:', error);
      toast({ title: 'Error', description: 'Failed to add patient', variant: 'destructive' });
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search patients..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              <Plus className="w-4 h-4 mr-1" />
              Add
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Patient</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Patient Email</Label>
                <Input
                  placeholder="patient@email.com"
                  value={newPatientEmail}
                  onChange={(e) => setNewPatientEmail(e.target.value)}
                />
              </div>
              <div>
                <Label>Or Phone Number</Label>
                <Input
                  placeholder="+91..."
                  value={newPatientPhone}
                  onChange={(e) => setNewPatientPhone(e.target.value)}
                />
              </div>
              <Button onClick={handleAddExistingPatient} disabled={isAdding} className="w-full">
                {isAdding ? 'Searching...' : 'Find & Add Patient'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-muted-foreground">Loading patients...</div>
      ) : !patients?.length ? (
        <div className="py-8 text-center text-muted-foreground">
          No patients yet. Add your first patient above.
        </div>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {patients.map((patient) => (
            <button
              key={patient.id}
              className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors ${
                selectedPatient?.id === patient.id
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/50 hover:bg-muted/50'
              }`}
              onClick={() => onPatientSelect(
                selectedPatient?.id === patient.id ? null : {
                  id: patient.id,
                  full_name: patient.full_name || 'Unknown',
                  email: patient.email || undefined,
                  phone: patient.phone || undefined,
                }
              )}
            >
              <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center">
                <User className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{patient.full_name || 'Unknown'}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {patientContactEmail(patient.email) || patient.phone || ''}
                </p>
              </div>
              {selectedPatient?.id === patient.id && (
                <Check className="w-5 h-5 text-primary flex-shrink-0" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
