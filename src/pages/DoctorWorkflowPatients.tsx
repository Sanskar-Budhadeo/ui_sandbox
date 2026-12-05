import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { DoctorBackButton } from '@/doctor/components/layout/DoctorBackButton';
import { 
  Users, 
  Plus, 
  Search, 
  Calendar,
  User,
  Phone,
  Mail,
  Clock,
  Activity
} from 'lucide-react';

interface Patient {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  created_at: string;
}

export default function DoctorWorkflowPatients() {
  const { user } = useDoctorAuth();
  const navigate = useNavigate();
  
  const [patients, setPatients] = useState<Patient[]>([]);
  const [filteredPatients, setFilteredPatients] = useState<Patient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      loadPatients();
    }
  }, [user?.id]);

  useEffect(() => {
    // Filter patients based on search term
    const filtered = patients.filter(patient =>
      patient.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      patient.email.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredPatients(filtered);
  }, [searchTerm, patients]);

  const loadPatients = async () => {
    if (!user) return;

    try {
      const { data: patientsData, error } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          *,
          patient:profiles!clinic_patient_relationships_patient_id_fkey(
            id,
            full_name,
            email,
            phone,
            created_at
          )
        `)
        .eq('clinic_id', await doctorClinicId(user.id))
        .eq('relationship_status', 'active')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Process the data to extract patient details
      const processedPatients = (patientsData || []).map(relationship => ({
        id: relationship.patient.id,
        full_name: relationship.patient.full_name,
        email: relationship.patient.email,
        phone: relationship.patient.phone,
        created_at: relationship.patient.created_at
      }));

      setPatients(processedPatients);
    } catch (error) {
      console.error('Error loading patients:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStartSession = (patient: Patient) => {
    navigate(`/doctor/workflow/session/new?patientId=${patient.id}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center space-x-4">
            <DoctorBackButton />
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900 flex items-center">
                <Users className="w-8 h-8 mr-3 text-blue-500" />
                Patient Management
              </h1>
              <p className="text-gray-600 mt-1">
                Manage your patients and create new sessions
              </p>
            </div>
            <Badge variant="secondary" className="text-lg px-3 py-1">
              {patients.length} Total
            </Badge>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Search by patient name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Patients Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPatients.map((patient) => (
            <Card key={patient.id} className="hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                      <User className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{patient.full_name}</CardTitle>
                      <CardDescription>
                        {patient.email}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                    Active
                  </Badge>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <div className="text-sm text-gray-600">
                  <div className="flex items-center mb-2">
                    <Calendar className="w-4 h-4 mr-2" />
                    Joined {new Date(patient.created_at).toLocaleDateString()}
                  </div>
                  
                  <div className="flex items-center mb-2">
                    <Phone className="w-4 h-4 mr-2" />
                    {patient.phone || 'No phone number'}
                  </div>
                  
                  <div className="flex items-center">
                    <Mail className="w-4 h-4 mr-2" />
                    {patient.email}
                  </div>
                </div>
                
                <Button 
                  onClick={() => handleStartSession(patient)}
                  className="w-full"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Start New Session
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredPatients.length === 0 && patients.length > 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <Search className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                No patients found
              </h3>
              <p className="text-gray-600">
                Try adjusting your search terms
              </p>
            </CardContent>
          </Card>
        )}

        {patients.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                No Patients Yet
              </h3>
              <p className="text-gray-600 mb-6">
                Add patients to your workflow to start new sessions
              </p>
              <Button onClick={() => alert('Feature coming soon!')}>
                Add New Patient
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
