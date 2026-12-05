import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Users, UserCircle, Activity, Calendar, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';

interface DoctorRelationshipCardProps {
  userId: string;
  userRole?: string;
}

export function DoctorRelationshipCard({ userId, userRole }: DoctorRelationshipCardProps) {
  const navigate = useNavigate();

  // If user is a patient, fetch their doctors
  const { data: patientRelationships, isLoading: loadingPatient } = useQuery({
    queryKey: ['patient-doctors', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_patient_relationships')
        .select(`
          *,
          doctor:profiles!doctor_patient_relationships_doctor_id_fkey(
            id,
            full_name,
            email
          ),
          doctor_profile:doctor_profiles!doctor_patient_relationships_doctor_id_fkey(
            specialization,
            clinic_name,
            is_verified
          )
        `)
        .eq('patient_id', userId)
        .eq('relationship_status', 'active');

      if (error) throw error;
      return data;
    },
    enabled: userRole !== 'doctor',
  });

  // If user is a doctor, fetch their doctor profile
  const { data: doctorProfile, isLoading: loadingDoctor } = useQuery({
    queryKey: ['doctor-profile', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: userRole === 'doctor',
  });

  // Fetch analysis count for patient
  const { data: analysisStats } = useQuery({
    queryKey: ['patient-analysis-stats', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('analysis_results')
        .select('analysis_type, analysis_context')
        .or(`patient_id.eq.${userId},user_id.eq.${userId}`);

      if (error) throw error;

      const stats = {
        total: data.length,
        doctorSupervised: data.filter(a => a.analysis_context === 'doctor_supervised').length,
        selfAnalysis: data.filter(a => a.analysis_context === 'consumer_self').length,
      };

      return stats;
    },
    enabled: userRole !== 'doctor',
  });

  // Fetch patient count for doctor
  const { data: patientCount } = useQuery({
    queryKey: ['doctor-patient-count', userId],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('doctor_patient_relationships')
        .select('id', { count: 'exact', head: true })
        .eq('doctor_id', userId)
        .eq('relationship_status', 'active');

      if (error) throw error;
      return count || 0;
    },
    enabled: userRole === 'doctor',
  });

  if (loadingPatient || loadingDoctor) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Medical Relationships
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground">Loading...</div>
        </CardContent>
      </Card>
    );
  }

  // Render for Doctor
  if (userRole === 'doctor' && doctorProfile) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCircle className="w-5 h-5" />
            Doctor Profile
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-muted-foreground">Verification Status</div>
              <Badge variant={doctorProfile.is_verified ? 'default' : 'secondary'} className="mt-1">
                {doctorProfile.is_verified ? 'Verified' : 'Pending Verification'}
              </Badge>
            </div>
            <div>
              <div className="text-sm text-muted-foreground">Active Patients</div>
              <div className="text-2xl font-bold">{patientCount}</div>
            </div>
          </div>

          {doctorProfile.specialization && doctorProfile.specialization.length > 0 && (
            <div>
              <div className="text-sm text-muted-foreground mb-2">Specializations</div>
              <div className="flex flex-wrap gap-2">
                {doctorProfile.specialization.map((spec, idx) => (
                  <Badge key={idx} variant="outline">{spec}</Badge>
                ))}
              </div>
            </div>
          )}

          {doctorProfile.clinic_name && (
            <div>
              <div className="text-sm text-muted-foreground">Clinic</div>
              <div className="font-medium">{doctorProfile.clinic_name}</div>
            </div>
          )}

          <Button 
            variant="outline" 
            className="w-full"
            onClick={() => navigate(`/admin/doctors/${userId}`)}
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            View Full Doctor Profile
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Render for Patient
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="w-5 h-5" />
          Medical Relationships
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {analysisStats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4 bg-accent/50 rounded-lg">
            <div className="text-center">
              <div className="text-2xl font-bold">{analysisStats.total}</div>
              <div className="text-xs text-muted-foreground">Total Analyses</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{analysisStats.doctorSupervised}</div>
              <div className="text-xs text-muted-foreground">Doctor Supervised</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{analysisStats.selfAnalysis}</div>
              <div className="text-xs text-muted-foreground">Self Analysis</div>
            </div>
          </div>
        )}

        {patientRelationships && patientRelationships.length > 0 ? (
          <div className="space-y-3">
            <div className="text-sm font-medium">Assigned Doctors</div>
            {patientRelationships.map((rel: any) => (
              <div key={rel.id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserCircle className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium">{rel.doctor?.full_name || 'Unknown Doctor'}</span>
                    {rel.doctor_profile?.is_verified && (
                      <Badge variant="default" className="text-xs">Verified</Badge>
                    )}
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => navigate(`/admin/doctors/${rel.doctor_id}`)}
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                </div>

                {rel.doctor_profile?.specialization && rel.doctor_profile.specialization.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {rel.doctor_profile.specialization.map((spec: string, idx: number) => (
                      <Badge key={idx} variant="outline" className="text-xs">{spec}</Badge>
                    ))}
                  </div>
                )}

                {rel.doctor_profile?.clinic_name && (
                  <div className="text-xs text-muted-foreground">
                    {rel.doctor_profile.clinic_name}
                  </div>
                )}

                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Since {format(new Date(rel.created_at), 'PP')}
                  </div>
                  {rel.consent_given && (
                    <Badge variant="outline" className="text-xs">Consent Given</Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-6 text-sm text-muted-foreground">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
            No doctor relationships found
          </div>
        )}
      </CardContent>
    </Card>
  );
}
