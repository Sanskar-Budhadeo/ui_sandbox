import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';

import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { usePatientSessions } from '@/hooks/usePatientSessions';
import { supabase } from '@/integrations/supabase/client';
import { ArrowLeft, User, Eye, Microscope, Scan, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

interface Patient {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
}

const scanCategories = [
  {
    id: 'facial',
    title: 'Facial Analysis',
    description: 'Comprehensive facial dermatological analysis',
    icon: Eye,
    color: 'bg-category-skin-light text-category-skin',
    zones: ['Forehead', 'Cheeks', 'Nose', 'Chin', 'Eye Area'],
  },
  {
    id: 'hair',
    title: 'Hair Analysis', 
    description: 'Detailed trichological scalp and hair assessment',
    icon: Microscope,
    color: 'bg-category-hair-light text-category-hair',
    zones: ['Scalp Crown', 'Temporal Areas', 'Hair Strands', 'Follicle Density'],
  },
  {
    id: 'skin',
    title: 'Targeted Skin Analysis',
    description: 'Body skin condition analysis for targeted assessment',
    icon: Scan,
    color: 'bg-category-skin-light text-category-skin',
    zones: ['Arms', 'Hands', 'Neck', 'Back', 'Problem Areas'],
  }
];

export default function DoctorWorkflowSessionNew() {
  const { user } = useDoctorAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const patientId = searchParams.get('patientId');
  const sessionType = searchParams.get('type') || 'baseline';
  const appointmentId = searchParams.get('appointmentId');
  
  const [patient, setPatient] = useState<Patient | null>(null);
  const [sessionNotes, setSessionNotes] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [step, setStep] = useState<'session' | 'categories'>('session');

  const { createBaselineSession, createFollowUpSession } = usePatientSessions(
    patientId || '', 
    user?.id || ''
  );

  useEffect(() => {
    if (patientId) {
      loadPatientDetails();
    }
  }, [patientId]);

  const loadPatientDetails = async () => {
    if (!patientId) return;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone')
        .eq('id', patientId)
        .single();

      if (error) throw error;
      setPatient(data);
    } catch (error) {
      console.error('Error loading patient:', error);
    }
  };

  const handleCreateSession = async () => {
    if (creating || !patient) return;

    if (!user?.id) {
      toast.error('You must be signed in to create a session.');
      return;
    }

    setCreating(true);
    try {
      // Pre-flight: ensure patient is linked to this doctor (RLS requires it)
      const { data: rel, error: relErr } = await supabase
        .from('clinic_patient_relationships')
        .select('id')
        .eq('clinic_id', await doctorClinicId(user.id))
        .eq('patient_id', patient.id)
        .eq('relationship_status', 'active')
        .maybeSingle();

      if (relErr) {
        console.warn('Relationship check error:', relErr);
      }
      if (!rel) {
        toast.error('Patient is not linked to your practice. Please link them before starting a session.');
        setCreating(false);
        return;
      }

      let sessionData;
      if (sessionType === 'baseline') {
        sessionData = await createBaselineSession({
          session_notes: sessionNotes || undefined,
          appointment_id: appointmentId || undefined,
        });
      } else {
        sessionData = await createFollowUpSession({
          baseline_session_id: '',
          session_notes: sessionNotes || undefined,
          appointment_id: appointmentId || undefined,
        });
      }

      if (!sessionData) throw new Error('Session was not created.');

      setStep('categories');
    } catch (error: any) {
      console.error('Error creating session:', error);
      const msg =
        error?.message ||
        error?.error_description ||
        'Failed to create session. Please try again.';
      toast.error(msg);
    } finally {
      setCreating(false);
    }
  };

  const handleCategoryToggle = (categoryId: string) => {
    setSelectedCategories(prev => 
      prev.includes(categoryId)
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const handleStartScanning = () => {
    if (selectedCategories.length === 0) return;
    
    // Navigate to unified scan interface with standardized parameters
    const params = new URLSearchParams({
      patientId: patientId!,
      sessionType,
      type: selectedCategories[0]?.replace('-analysis', '') || 'facial' // Use first selected category, standardized
    });
    
    navigate(`/doctor/scan?${params.toString()}`);
  };

  if (!patient) {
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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center space-x-4">
            <Button variant="outline" size="sm" onClick={() => navigate('/doctor/workflow/patients')}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Patients
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                New {sessionType === 'baseline' ? 'Baseline' : 'Follow-up'} Session
              </h1>
              <div className="flex items-center gap-2 text-gray-600 text-sm">
                <User className="w-4 h-4" />
                {patient.full_name} • {patient.email}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {step === 'session' && (
          <Card className="max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle>Create Session</CardTitle>
              <CardDescription>
                {sessionType === 'baseline' 
                  ? 'Create the initial baseline session for comprehensive analysis'
                  : 'Create a follow-up session to track progress'
                }
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label htmlFor="notes">Session Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  placeholder={`Add any notes about this ${sessionType} session...`}
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  rows={4}
                />
              </div>

              <div className="bg-blue-50 p-4 rounded-lg">
                <h4 className="font-medium text-blue-900 mb-2">Next Steps:</h4>
                <ul className="text-sm text-blue-700 space-y-1">
                  <li>• Select analysis categories</li>
                  <li>• Capture analysis profiles</li>
                  <li>• Generate AI reports</li>
                  <li>• Review treatment suggestions</li>
                </ul>
              </div>

              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => navigate('/doctor/workflow/patients')}>
                  Cancel
                </Button>
                <Button onClick={handleCreateSession} disabled={creating}>
                  {creating ? 'Creating...' : 'Create Session & Continue'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 'categories' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Select Analysis Categories</CardTitle>
                <CardDescription>
                  Choose which types of analysis to perform in this session
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {scanCategories.map((category) => {
                    const IconComponent = category.icon;
                    const isSelected = selectedCategories.includes(category.id);
                    
                    return (
                      <div
                        key={category.id}
                        className={`p-6 border rounded-lg transition-all cursor-pointer ${
                          isSelected 
                            ? 'border-primary bg-primary/5 shadow-md' 
                            : 'border-gray-200 hover:border-primary/50 hover:shadow-sm'
                        }`}
                        onClick={() => handleCategoryToggle(category.id)}
                      >
                        <div className={`w-12 h-12 rounded-lg ${category.color} flex items-center justify-center mb-4`}>
                          <IconComponent className="w-6 h-6" />
                        </div>
                        
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">
                          {category.title}
                        </h3>
                        
                        <p className="text-gray-600 text-sm mb-4">
                          {category.description}
                        </p>
                        
                        <div className="mb-4">
                          <p className="text-xs font-medium text-gray-700 mb-2">Analysis Areas:</p>
                          <div className="flex flex-wrap gap-1">
                            {category.zones.map((zone) => (
                              <Badge key={zone} variant="secondary" className="text-xs">
                                {zone}
                              </Badge>
                            ))}
                          </div>
                        </div>
                        
                        {isSelected && (
                          <div className="text-primary text-sm font-medium">
                            ✓ Selected for analysis
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep('session')}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Session Details
              </Button>
              
              <Button 
                onClick={handleStartScanning}
                disabled={selectedCategories.length === 0}
                className="bg-green-600 hover:bg-green-700"
              >
                Start Analysis Session
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
