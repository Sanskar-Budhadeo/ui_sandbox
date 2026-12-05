import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { useClinicDoctorIds } from '@/hooks/useClinicDoctorIds';

interface PatientSelection {
  patientId: string;
  beforeImageId: string;
  afterImageId: string;
  patientName: string;
  treatmentType: string;
}

export default function BulkPostCreation() {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith('/clinic-admin') ? '/clinic-admin' : '/doctor';
  const [selectedPatients, setSelectedPatients] = useState<PatientSelection[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedCount, setProcessedCount] = useState(0);
  const { doctorIds } = useClinicDoctorIds();

  const { data: eligiblePatients, isLoading } = useQuery({
    queryKey: ['bulk-eligible-patients', doctorIds],
    queryFn: async () => {
      // Get patients with consent
      const { data: consents, error: consentError } = await supabase
        .from('patient_marketing_consent')
        .select(`
          patient_id,
          patient:profiles!patient_id (
            id,
            full_name
          )
        `)
        .in('doctor_id', doctorIds)
        .eq('consent_given', true);

      if (consentError) throw consentError;

      // Get photo profiles for these patients
      const patientIds = consents?.map(c => c.patient_id) || [];
      
      const { data: photos, error: photoError } = await supabase
        .from('patient_photo_profiles')
        .select('*')
        .in('patient_id', patientIds)
        .order('capture_date', { ascending: false });

      if (photoError) throw photoError;

      // Group by patient and find before/after pairs
      const patientGroups = photos?.reduce((acc: any, photo) => {
        if (!acc[photo.patient_id]) {
          acc[photo.patient_id] = [];
        }
        acc[photo.patient_id].push(photo);
        return acc;
      }, {});

      // Find valid before/after pairs for each patient
      const eligible = [];
      for (const consent of (consents || [])) {
        const patientPhotos = patientGroups[consent.patient_id] || [];
        if (patientPhotos.length >= 2) {
          const sorted = patientPhotos.sort((a: any, b: any) => 
            new Date(a.capture_date).getTime() - new Date(b.capture_date).getTime()
          );
          
          eligible.push({
            patientId: consent.patient_id,
            patientName: consent.patient.full_name || 'Unnamed Patient',
            beforeImage: sorted[0],
            afterImage: sorted[sorted.length - 1],
            treatmentType: sorted[0].profile_type || 'general'
          });
        }
      }

      return eligible;
    },
    enabled: doctorIds.length > 0
  });

  const handleTogglePatient = (patient: any) => {
    const selection: PatientSelection = {
      patientId: patient.patientId,
      beforeImageId: patient.beforeImage.id,
      afterImageId: patient.afterImage.id,
      patientName: patient.patientName,
      treatmentType: patient.treatmentType
    };

    setSelectedPatients(prev => {
      const exists = prev.find(p => p.patientId === selection.patientId);
      if (exists) {
        return prev.filter(p => p.patientId !== selection.patientId);
      }
      return [...prev, selection];
    });
  };

  const handleBulkGenerate = async () => {
    if (selectedPatients.length === 0) return;

    setIsProcessing(true);
    setProcessedCount(0);

    try {
      for (let i = 0; i < selectedPatients.length; i++) {
        const patient = selectedPatients[i];
        
        // Call edge function to generate caption
        const { data: captionData, error: captionError } = await supabase.functions.invoke(
          'generate-marketing-caption',
          {
            body: {
              treatment_type: patient.treatmentType,
              zone_name: patient.treatmentType,
              duration_days: 90,
              tone: 'professional'
            }
          }
        );

        if (captionError) throw captionError;

        // Save as draft (without composed image for now)
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');

        const { error: insertError } = await supabase
          .from('marketing_posts')
          .insert({
            doctor_id: user.id,
            patient_id: patient.patientId,
            before_image_id: patient.beforeImageId,
            after_image_id: patient.afterImageId,
            generated_caption: captionData.caption,
            hashtags: captionData.hashtags,
            treatment_type: patient.treatmentType,
            post_status: 'draft',
            notes: 'Created via bulk generation'
          });

        if (insertError) throw insertError;

        setProcessedCount(i + 1);
      }

      toast.success(`Successfully created ${selectedPatients.length} draft posts`);
      navigate(`${basePath}/marketing/history`);
    } catch (error) {
      console.error('Bulk generation error:', error);
      toast.error('Failed to generate some posts');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`${basePath}/marketing`)}
            disabled={isProcessing}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="sr-only">Bulk Post Creation</h1>
            <p className="text-sm text-muted-foreground">
              Select multiple patients to generate draft posts with AI captions
            </p>
          </div>
          <Button
            onClick={handleBulkGenerate}
            disabled={selectedPatients.length === 0 || isProcessing}
            size="lg"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {processedCount} / {selectedPatients.length}
              </>
            ) : (
              `Generate ${selectedPatients.length} Posts`
            )}
          </Button>
        </div>

        {isLoading ? (
          <Card className="p-6">Loading eligible patients...</Card>
        ) : !eligiblePatients || eligiblePatients.length === 0 ? (
          <Card className="p-6">
            <div className="text-center py-8">
              <p className="text-muted-foreground">
                No eligible patients found with consent and before/after images
              </p>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {eligiblePatients.map((patient: any) => {
              const isSelected = selectedPatients.some(p => p.patientId === patient.patientId);
              
              return (
                <Card
                  key={patient.patientId}
                  className={`p-4 cursor-pointer transition-all ${
                    isSelected ? 'ring-2 ring-primary' : 'hover:shadow-md'
                  }`}
                  onClick={() => handleTogglePatient(patient)}
                >
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => handleTogglePatient(patient)}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <h4 className="font-medium mb-2">{patient.patientName}</h4>
                      <div className="grid grid-cols-2 gap-2 mb-2">
                        <div>
                          <img
                            src={patient.beforeImage.image_url}
                            alt="Before"
                            className="w-full aspect-square object-cover rounded"
                          />
                          <p className="text-xs text-center mt-1">
                            {format(new Date(patient.beforeImage.capture_date), 'MMM d')}
                          </p>
                        </div>
                        <div>
                          <img
                            src={patient.afterImage.image_url}
                            alt="After"
                            className="w-full aspect-square object-cover rounded"
                          />
                          <p className="text-xs text-center mt-1">
                            {format(new Date(patient.afterImage.capture_date), 'MMM d')}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground capitalize">
                        {patient.treatmentType.replace('_', ' ')}
                      </p>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
  );
}
