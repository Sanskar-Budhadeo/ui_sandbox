import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Users, Search, Check, X } from 'lucide-react';
import { format } from 'date-fns';

interface ClinicPatientsTabProps {
  clinicId: string;
}

export const ClinicPatientsTab = ({ clinicId }: ClinicPatientsTabProps) => {
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch clinic patients with their profile info and registered-by doctor
  const { data: patients, isLoading } = useQuery({
    queryKey: ['clinic-patients', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          id, consent_given, created_at,
          patient:profiles!clinic_patient_relationships_patient_id_fkey(
            id,
            full_name,
            email,
            phone,
            gender,
            birth_date,
            created_at
          ),
          registered_by:profiles!clinic_patient_relationships_registered_by_doctor_id_fkey(
            full_name
          )
        `)
        .eq('clinic_id', clinicId)
        .eq('relationship_status', 'active')
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  // Filter patients based on search term
  const filteredPatients = patients?.filter((rel: any) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      rel.patient?.full_name?.toLowerCase().includes(term) ||
      rel.patient?.email?.toLowerCase().includes(term) ||
      rel.patient?.phone?.includes(term)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Clinic Patients</h3>
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search patients..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="text-center py-8">Loading patients...</div>
          ) : filteredPatients && filteredPatients.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patient Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Consent</TableHead>
                  <TableHead>Registered By</TableHead>
                  <TableHead>Added On</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPatients.map((rel: any) => (
                  <TableRow key={rel.id}>
                    <TableCell className="font-medium">
                      {rel.patient?.full_name || 'Unknown'}
                    </TableCell>
                    <TableCell>
                      {rel.patient?.phone || (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {rel.patient?.email || (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {rel.consent_given ? (
                        <Badge className="bg-scoring-excellent/10 text-scoring-excellent">
                          <Check className="h-3 w-3 mr-1" />
                          Given
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">
                          <X className="h-3 w-3 mr-1" />
                          Pending
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {rel.registered_by?.full_name || (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {format(new Date(rel.created_at), 'MMM d, yyyy')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12">
              <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No patients found</p>
              {searchTerm && (
                <p className="text-sm text-muted-foreground">Try adjusting your search</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      
      {patients && (
        <p className="text-sm text-muted-foreground text-center">
          Total: {patients.length} patient{patients.length !== 1 ? 's' : ''} in this clinic
        </p>
      )}
    </div>
  );
};
