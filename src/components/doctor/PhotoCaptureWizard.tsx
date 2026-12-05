import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Webcam from 'react-webcam';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { PoseGuideOverlay, PoseType } from '@/components/camera/PoseGuideOverlay';
import { 
  Camera, 
  Check, 
  RotateCcw, 
  ArrowRight, 
  ArrowLeft,
  Upload,
  FileImage
} from 'lucide-react';

interface PhotoCaptureWizardProps {
  profileType: 'face' | 'hair' | 'skin_area';
  patientId: string;
  doctorId: string;
  onComplete: (photoProfiles: any[]) => void;
  onCancel: () => void;
}

const ZONE_CONFIGURATIONS = {
  face: [
    { name: 'forehead', label: 'Forehead', description: 'Center the forehead in frame' },
    { name: 'left_cheek', label: 'Left Cheek', description: 'Focus on left cheek area' },
    { name: 'right_cheek', label: 'Right Cheek', description: 'Focus on right cheek area' },
    { name: 'chin', label: 'Chin & Jawline', description: 'Capture chin and jaw area' },
    { name: 'around_eyes', label: 'Eye Area', description: 'Focus on around both eyes' },
    { name: 'nose_area', label: 'Nose Area', description: 'Center the nose in frame' }
  ],
  hair: [
    { name: 'scalp_front', label: 'Front Scalp', description: 'Hairline and front scalp area' },
    { name: 'scalp_crown', label: 'Crown Area', description: 'Top of head, crown region' },
    { name: 'scalp_back', label: 'Back Scalp', description: 'Back of head and neck area' },
    { name: 'scalp_left', label: 'Left Side', description: 'Left side of scalp' },
    { name: 'scalp_right', label: 'Right Side', description: 'Right side of scalp' },
    { name: 'hair_strands', label: 'Hair Strands', description: 'Close-up of hair texture' }
  ],
  skin_area: [
    { name: 'problem_area_1', label: 'Primary Concern', description: 'Main area of concern' },
    { name: 'problem_area_2', label: 'Secondary Area', description: 'Additional problem area' },
    { name: 'comparison_area', label: 'Comparison Area', description: 'Normal skin for comparison' }
  ]
};

// Map zone names to PoseGuideOverlay pose types
const ZONE_POSE_MAP: Record<string, PoseType> = {
  forehead: 'front',
  left_cheek: 'left_45',
  right_cheek: 'right_45',
  chin: 'looking_up',
  around_eyes: 'front',
  nose_area: 'front',
  scalp_front: 'front',
  scalp_crown: 'crown',
  scalp_back: 'back',
  scalp_left: 'left_profile',
  scalp_right: 'right_profile',
  hair_strands: 'looking_down',
  problem_area_1: 'front',
  problem_area_2: 'front',
  comparison_area: 'front',
};

export const PhotoCaptureWizard = ({ 
  profileType, 
  patientId, 
  doctorId, 
  onComplete, 
  onCancel 
}: PhotoCaptureWizardProps) => {
  const webcamRef = useRef<Webcam>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentZoneIndex, setCurrentZoneIndex] = useState(0);
  const [capturedPhotos, setCapturedPhotos] = useState<{[key: string]: {url: string, notes: string}}>({});
  const [notes, setNotes] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();

  const zones = ZONE_CONFIGURATIONS[profileType];
  const currentZone = zones[currentZoneIndex];
  const isLastZone = currentZoneIndex === zones.length - 1;
  const isFirstZone = currentZoneIndex === 0;

  const capturePhoto = useCallback(() => {
    if (webcamRef.current) {
      const imageSrc = webcamRef.current.getScreenshot({
        width: 1280,
        height: 720
      });

      if (imageSrc) {
        setCapturedPhotos(prev => ({
          ...prev,
          [currentZone.name]: { url: imageSrc, notes }
        }));
        setNotes('');
        
        toast({
          title: "Photo Captured",
          description: `${currentZone.label} photo saved successfully`
        });

        // Auto-advance to next zone
        if (!isLastZone) {
          setTimeout(() => setCurrentZoneIndex(prev => prev + 1), 500);
        }
      }
    }
  }, [currentZone, notes, isLastZone, toast]);

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const imageSrc = e.target?.result as string;
        setCapturedPhotos(prev => ({
          ...prev,
          [currentZone.name]: { url: imageSrc, notes }
        }));
        setNotes('');
        
        toast({
          title: "Photo Uploaded",
          description: `${currentZone.label} photo uploaded successfully`
        });

        if (!isLastZone) {
          setTimeout(() => setCurrentZoneIndex(prev => prev + 1), 500);
        }
      };
      reader.readAsDataURL(file);
    }
  }, [currentZone, notes, isLastZone, toast]);

  const retakePhoto = () => {
    setCapturedPhotos(prev => {
      const updated = { ...prev };
      delete updated[currentZone.name];
      return updated;
    });
  };

  const navigateZone = (direction: 'next' | 'prev') => {
    if (direction === 'next' && !isLastZone) {
      setCurrentZoneIndex(prev => prev + 1);
    } else if (direction === 'prev' && !isFirstZone) {
      setCurrentZoneIndex(prev => prev - 1);
    }
  };

  const uploadPhotosAndComplete = async () => {
    setIsUploading(true);
    const photoProfiles = [];

    try {
      for (const [zoneName, photoData] of Object.entries(capturedPhotos)) {
        // Convert base64 to blob
        const response = await fetch(photoData.url);
        const blob = await response.blob();
        
        // Upload to Supabase Storage (you'll need to set up a bucket)
        const fileName = `${patientId}_${profileType}_${zoneName}_${Date.now()}.jpg`;
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('patient-photos')
          .upload(fileName, blob);

        if (uploadError) {
          console.error('Upload error:', uploadError);
          continue;
        }

        // Get public URL
        const { data: urlData } = await supabase.storage
          .from('patient-photos')
          .createSignedUrl(fileName, 60 * 60 * 24 * 365);

        // Save to database
        const { data: profileData, error: dbError } = await supabase
          .from('patient_photo_profiles')
          .insert({
            patient_id: patientId,
            doctor_id: doctorId,
            profile_type: profileType,
            zone_name: zoneName,
            image_url: urlData?.signedUrl ?? '',
            notes: photoData.notes,
            metadata: {
              region: zoneName,
              angle: ZONE_POSE_MAP[zoneName] || 'front',
              capture_device: navigator.userAgent,
              captured_at: new Date().toISOString(),
              facing_mode: 'user',
            },
          } as any)
          .select()
          .single();

        if (dbError) {
          console.error('Database error:', dbError);
          continue;
        }

        photoProfiles.push(profileData);
      }

      toast({
        title: "Photos Saved",
        description: `${photoProfiles.length} photos uploaded successfully`
      });

      onComplete(photoProfiles);
    } catch (error) {
      console.error('Error uploading photos:', error);
      toast({
        title: "Upload Error",
        description: "Failed to save some photos. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
    }
  };

  const completedZones = Object.keys(capturedPhotos).length;
  const totalZones = zones.length;
  const progress = (completedZones / totalZones) * 100;

  return (
    <div className="max-w-4xl mx-auto p-6">
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        className="hidden"
        onChange={handleFileUpload}
      />

      {/* Progress Header */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <h2 className="text-2xl font-bold">
            {profileType.charAt(0).toUpperCase() + profileType.slice(1)} Profile Capture
          </h2>
          <Badge variant="secondary">
            {completedZones} / {totalZones} Complete
          </Badge>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Camera/Photo Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>{currentZone.label}</span>
              <Badge variant={capturedPhotos[currentZone.name] ? "default" : "outline"}>
                {capturedPhotos[currentZone.name] ? "Captured" : "Pending"}
              </Badge>
            </CardTitle>
            <CardDescription>{currentZone.description}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Camera/Preview */}
              <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
                {capturedPhotos[currentZone.name] ? (
                  <img 
                    src={capturedPhotos[currentZone.name].url}
                    alt={currentZone.label}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <Webcam
                      ref={webcamRef}
                      audio={false}
                      screenshotFormat="image/jpeg"
                      className="w-full h-full object-cover"
                      mirrored={false}
                      videoConstraints={{
                        width: 1280,
                        height: 720,
                        facingMode: "user"
                      }}
                    />
                    {/* Guided pose overlay */}
                    {ZONE_POSE_MAP[currentZone.name] && (
                      <PoseGuideOverlay
                        pose={ZONE_POSE_MAP[currentZone.name]}
                        isActive={true}
                      />
                    )}
                  </>
                )}
              </div>

              {/* Capture Controls */}
              <div className="flex justify-center gap-2">
                {capturedPhotos[currentZone.name] ? (
                  <Button onClick={retakePhoto} variant="outline">
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Retake
                  </Button>
                ) : (
                  <>
                    <Button onClick={capturePhoto}>
                      <Camera className="w-4 h-4 mr-2" />
                      Capture
                    </Button>
                    <Button 
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      Upload
                    </Button>
                  </>
                )}
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Notes for {currentZone.label}
                </label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add any observations or notes..."
                  rows={3}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Zone Navigation */}
        <Card>
          <CardHeader>
            <CardTitle>Capture Progress</CardTitle>
            <CardDescription>Navigate between different zones</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {zones.map((zone, index) => (
                <motion.div
                  key={zone.name}
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${
                    index === currentZoneIndex 
                      ? 'border-blue-500 bg-blue-50' 
                      : capturedPhotos[zone.name]
                      ? 'border-green-500 bg-green-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setCurrentZoneIndex(index)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{zone.label}</p>
                      <p className="text-sm text-gray-600">{zone.description}</p>
                    </div>
                    {capturedPhotos[zone.name] && (
                      <Check className="w-5 h-5 text-green-600" />
                    )}
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Navigation Controls */}
            <div className="flex justify-between mt-6">
              <Button
                variant="outline"
                onClick={() => navigateZone('prev')}
                disabled={isFirstZone}
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Previous
              </Button>
              
              {completedZones === totalZones ? (
                <Button 
                  onClick={uploadPhotosAndComplete}
                  disabled={isUploading}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {isUploading ? 'Saving...' : 'Complete Analysis'}
                </Button>
              ) : (
                <Button
                  onClick={() => navigateZone('next')}
                  disabled={isLastZone}
                >
                  Next
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              )}
            </div>

            <div className="mt-4 pt-4 border-t">
              <Button
                variant="ghost"
                onClick={onCancel}
                className="w-full"
              >
                Cancel Analysis
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
