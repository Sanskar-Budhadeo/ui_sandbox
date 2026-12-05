import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { normalizePhone, formatPhoneDisplay } from '@/lib/phone';
import { AddPatientDialog } from './AddPatientDialog';
import { BaselineSessionCreator } from './BaselineSessionCreator';
import { 
  Users,
  Search,
  Plus,
  Calendar,
  Mail,
  Phone,
  User,
  FileText
} from 'lucide-react';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
    created_at: string;
    phone?: string;
    gender?: string;
    birth_date?: string;
    medical_conditions?: string[];
    allergies?: string[];
  };
  consent_given: boolean;
  consent_date: string;
  created_at: string;
}

interface PatientsListProps {
  doctorId: string;
  onPatientSelect?: (patient: Patient) => void;
  showBaselineCreation?: boolean;
}

export const PatientsList: React.FC<PatientsListProps> = ({ 
  doctorId, 
  onPatientSelect,
  showBaselineCreation = false 
}) => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    loadPatients();
  }, [doctorId, refreshKey]);

  const loadPatients = async () => {
    try {
      const { data: relationships, error } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          *,
          patient:profiles!clinic_patient_relationships_patient_id_fkey(
            id,
            full_name,
            email,
            created_at,
            phone,
            gender,
            birth_date,
            medical_conditions,
            allergies
          )
        `)
        .eq('clinic_id', await doctorClinicId(doctorId))
        .eq('relationship_status', 'active')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPatients(relationships || []);
    } catch (error) {
      console.error('Error loading patients:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePatientAdded = (newUserId?: string) => {
    setRefreshKey(prev => prev + 1);
    // Retry once after a short delay if the relationship row hasn't propagated yet
    if (newUserId) {
      setTimeout(() => {
        setPatients(curr => {
          if (curr.some(p => p.patient?.id === newUserId)) return curr;
          setRefreshKey(k => k + 1);
          return curr;
        });
      }, 400);
    }
  };

  const handleSessionCreated = () => {
    // Refresh the patients list to show updated session data
    setRefreshKey(prev => prev + 1);
  };

  const searchLower = searchTerm.toLowerCase();
  const searchPhone = normalizePhone(searchTerm);
  const filteredPatients = patients.filter(patient => {
    const name = patient.patient?.full_name?.toLowerCase() || '';
    const email = patient.patient?.email?.toLowerCase() || '';
    const phoneNorm = normalizePhone(patient.patient?.phone);
    if (name.includes(searchLower) || email.includes(searchLower)) return true;
    if (searchPhone && phoneNorm && phoneNorm.includes(searchPhone)) return true;
    return false;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Search patients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 w-64"
            />
          </div>
        </div>
        <AddPatientDialog doctorId={doctorId} onPatientAdded={handlePatientAdded} />
      </div>

      {/* Patients Grid */}
      {filteredPatients.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPatients.map((relationship) => (
            <Card 
              key={relationship.id} 
              className="hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => onPatientSelect && onPatientSelect(relationship)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">
                    {relationship.patient?.full_name || 'Unnamed Patient'}
                  </CardTitle>
                  <Badge variant={relationship.consent_given ? 'default' : 'secondary'}>
                    {relationship.consent_given ? 'Consented' : 'Pending'}
                  </Badge>
                </div>
                <CardDescription className="flex items-center">
                  <Mail className="w-4 h-4 mr-2" />
                  {relationship.patient?.email}
                </CardDescription>
              </CardHeader>
              
              <CardContent className="space-y-3">
                {/* Patient Info */}
                <div className="space-y-2 text-sm">
                  {relationship.patient?.phone && (
                    <div className="flex items-center text-gray-600">
                      <Phone className="w-4 h-4 mr-2" />
                      {formatPhoneDisplay(relationship.patient.phone)}
                    </div>
                  )}
                  
                  {relationship.patient?.gender && (
                    <div className="flex items-center text-gray-600">
                      <User className="w-4 h-4 mr-2" />
                      {relationship.patient.gender}
                    </div>
                  )}
                  
                  <div className="flex items-center text-gray-600">
                    <Calendar className="w-4 h-4 mr-2" />
                    Added {new Date(relationship.created_at).toLocaleDateString()}
                  </div>
                </div>

                {/* Medical Conditions */}
                {relationship.patient?.medical_conditions && relationship.patient.medical_conditions.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-gray-700 mb-1">Medical Conditions:</p>
                    <div className="flex flex-wrap gap-1">
                      {relationship.patient.medical_conditions.map((condition, index) => (
                        <Badge key={index} variant="outline" className="text-xs">
                          {condition}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Baseline Session Actions */}
                {showBaselineCreation && (
                  <div className="pt-3 border-t">
                    <BaselineSessionCreator
                      patientId={relationship.patient.id}
                      doctorId={doctorId}
                      onSessionCreated={handleSessionCreated}
                    />
                  </div>
                )}

                {/* Action Buttons */}
                {!showBaselineCreation && (
                  <div className="flex gap-2 pt-3 border-t">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="flex-1"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPatientSelect && onPatientSelect(relationship);
                      }}
                    >
                      <FileText className="w-4 h-4 mr-1" />
                      View Details
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-8 text-center">
            <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {searchTerm ? 'No patients found' : 'No patients yet'}
            </h3>
            <p className="text-gray-600 mb-4">
              {searchTerm 
                ? 'Try adjusting your search terms' 
                : 'Start by adding your first patient to begin managing their care'
              }
            </p>
            {!searchTerm && (
              <AddPatientDialog doctorId={doctorId} onPatientAdded={handlePatientAdded} />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
