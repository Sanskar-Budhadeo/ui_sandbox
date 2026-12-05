import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PatientSelector } from './components/PatientSelector';
import { ImageSelector } from './components/ImageSelector';
import { CaptionGenerator } from './components/CaptionGenerator';
import { ImageComposer } from './components/ImageComposer';
import { DownloadPreview } from './components/DownloadPreview';

type Step = 'patient' | 'images' | 'caption' | 'branding' | 'download';

export default function CreateMarketingPost() {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith('/clinic-admin') ? '/clinic-admin' : '/doctor';
  const [currentStep, setCurrentStep] = useState<Step>('patient');
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [beforeImage, setBeforeImage] = useState<any>(null);
  const [afterImage, setAfterImage] = useState<any>(null);
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [composedImage, setComposedImage] = useState<string | null>(null);
  const [treatmentType, setTreatmentType] = useState<string>('');

  const steps: { key: Step; label: string }[] = [
    { key: 'patient', label: 'Select Patient' },
    { key: 'images', label: 'Choose Images' },
    { key: 'caption', label: 'AI Caption' },
    { key: 'branding', label: 'Design' },
    { key: 'download', label: 'Download' },
  ];

  const handlePatientSelect = (patient: any) => {
    setSelectedPatient(patient);
    setCurrentStep('images');
  };

  const handleImagesSelect = (before: any, after: any) => {
    setBeforeImage(before);
    setAfterImage(after);
    // Try to infer treatment type from profile type
    const profileType = before.profile_type || after.profile_type;
    if (profileType) {
      setTreatmentType(profileType.replace('_', ' '));
    }
    setCurrentStep('caption');
  };

  const handleCaptionGenerate = (generatedCaption: string, generatedHashtags: string[]) => {
    setCaption(generatedCaption);
    setHashtags(generatedHashtags);
    setCurrentStep('branding');
  };

  const handleImageCompose = (imageUrl: string) => {
    setComposedImage(imageUrl);
    setCurrentStep('download');
  };

  const currentStepIndex = steps.findIndex(s => s.key === currentStep);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`${basePath}/marketing`)}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="sr-only">Create Marketing Post</h1>
            <p className="text-sm text-muted-foreground">
              Step {currentStepIndex + 1} of {steps.length}: {steps[currentStepIndex].label}
            </p>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center gap-2">
          {steps.map((step, index) => (
            <React.Fragment key={step.key}>
              <div
                className={`flex-1 h-2 rounded-full transition-colors ${
                  index <= currentStepIndex ? 'bg-primary' : 'bg-muted'
                }`}
              />
            </React.Fragment>
          ))}
        </div>

        {/* Step Content */}
        {currentStep === 'patient' && (
          <PatientSelector onSelect={handlePatientSelect} />
        )}

        {currentStep === 'images' && selectedPatient && (
          <ImageSelector
            patientId={selectedPatient.id}
            onSelect={handleImagesSelect}
            onBack={() => setCurrentStep('patient')}
          />
        )}

        {currentStep === 'caption' && beforeImage && afterImage && (
          <CaptionGenerator
            beforeImage={beforeImage}
            afterImage={afterImage}
            patientId={selectedPatient.id}
            onGenerate={handleCaptionGenerate}
            onBack={() => setCurrentStep('images')}
          />
        )}

        {currentStep === 'branding' && (
          <ImageComposer
            beforeImage={beforeImage}
            afterImage={afterImage}
            caption={caption}
            onCompose={handleImageCompose}
            onBack={() => setCurrentStep('caption')}
          />
        )}

        {currentStep === 'download' && composedImage && (
          <DownloadPreview
            imageUrl={composedImage}
            caption={caption}
            hashtags={hashtags}
            patientId={selectedPatient.id}
            beforeImageId={beforeImage.id}
            afterImageId={afterImage.id}
            treatmentType={treatmentType}
            onBack={() => setCurrentStep('branding')}
          />
        )}
      </div>
  );
}