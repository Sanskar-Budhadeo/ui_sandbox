import { useState, useRef } from 'react';
import { Camera, Upload, Loader2, Trash2 } from 'lucide-react';
import Webcam from 'react-webcam';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface ProfilePhotoUploadProps {
  userId: string;
  currentPhotoUrl: string | null;
  userName: string;
  onPhotoUploaded: (url: string) => void;
  /** Storage folder owner (the signed-in user) when editing a family member's photo */
  storageFolderId?: string;
}

export const ProfilePhotoUpload = ({
  userId,
  currentPhotoUrl,
  userName,
  onPhotoUploaded,
  storageFolderId,
}: ProfilePhotoUploadProps) => {
  const [isUploading, setIsUploading] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [showRemoveDialog, setShowRemoveDialog] = useState(false);
  const webcamRef = useRef<Webcam>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const stopCamera = () => {
    setShowCamera(false);
    setVideoError(null);
  };

  const startCameraSimple = () => {
    setVideoError(null);
    setShowCamera(true);
  };

  const capturePhoto = async () => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (!imageSrc) return;

    try {
      const response = await fetch(imageSrc);
      const blob = await response.blob();
      await uploadPhoto(blob);
    } catch (err) {
      console.error('Error capturing photo from webcam:', err);
      toast.error('Failed to capture photo. Please try again.');
    } finally {
      stopCamera();
    }
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size must be less than 5MB');
        return;
      }
      await uploadPhoto(file);
    }
    // Reset input to allow selecting the same file again
    event.target.value = '';
  };

  const uploadPhoto = async (file: Blob) => {
    setIsUploading(true);
    console.log('Starting photo upload...');
    try {
      // Upload to Supabase storage with user ID in folder path for RLS
      const fileExt = 'jpg';
      const fileName = `${Date.now()}.${fileExt}`;
      const filePath = `profile-photos/${storageFolderId || userId}/${fileName}`;

      console.log('Uploading to:', filePath);
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('public-img')
        .upload(filePath, file, {
          contentType: 'image/jpeg',
          upsert: true
        });

      if (uploadError) {
        console.error('Storage upload error:', uploadError);
        throw new Error(`Upload failed: ${uploadError.message}`);
      }

      console.log('Upload successful, getting public URL...');
      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('public-img')
        .getPublicUrl(filePath);

      console.log('Updating profile with URL:', publicUrl);
      // Update profile with new photo URL
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', userId);

      if (updateError) {
        console.error('Profile update error:', updateError);
        throw new Error(`Profile update failed: ${updateError.message}`);
      }

      console.log('Photo upload completed successfully');
      onPhotoUploaded(publicUrl);
      toast.success('Profile photo updated successfully!');
    } catch (error: any) {
      console.error('Photo upload error:', error);
      toast.error(error.message || 'Failed to upload photo. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const removePhoto = async () => {
    try {
      setIsUploading(true);
      console.log('Starting photo removal...');
      
      // Extract file path from URL if exists
      if (currentPhotoUrl) {
        const urlParts = currentPhotoUrl.split('/');
        const filePath = `profile-photos/${userId}/${urlParts[urlParts.length - 1]}`;
        
        console.log('Deleting from storage:', filePath);
        // Delete from storage
        const { error: storageError } = await supabase.storage
          .from('public-img')
          .remove([filePath]);
          
        if (storageError) {
          console.error('Storage deletion error:', storageError);
          // Continue anyway to update profile
        }
      }

      console.log('Updating profile to remove avatar URL...');
      // Update profile to remove avatar URL
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: null })
        .eq('id', userId);

      if (updateError) {
        console.error('Profile update error:', updateError);
        throw new Error(`Failed to update profile: ${updateError.message}`);
      }

      console.log('Photo removal completed successfully');
      toast.success("Profile photo removed successfully!");
      onPhotoUploaded(null);
      setShowRemoveDialog(false);
    } catch (error: any) {
      console.error('Error removing photo:', error);
      toast.error(error.message || "Failed to remove photo. Please try again.");
    } finally {
      setIsUploading(false);
    }
  };


  return (
    <div className="flex items-center gap-2 sm:gap-3 min-w-0 w-full">
      {!showCamera ? (
        <>
          <Avatar className="h-12 w-12 sm:h-16 sm:w-16 flex-shrink-0">
            <AvatarImage src={currentPhotoUrl || undefined} alt={userName} />
            <AvatarFallback className="bg-primary text-primary-foreground text-sm sm:text-lg">
              {getInitials(userName)}
            </AvatarFallback>
          </Avatar>

          {!currentPhotoUrl && (
            <div className="flex-1 min-w-0">
              <p className="text-[10px] sm:text-xs text-muted-foreground font-medium truncate">
                Add a photo
              </p>
              <div className="flex flex-wrap gap-1 mt-1">
                <Button
                  onClick={startCameraSimple}
                  disabled={isUploading}
                  variant="outline"
                  size="sm"
                  className="h-6 text-[10px] px-2 sm:h-8 sm:text-xs sm:px-3"
                >
                  <Camera className="h-3 w-3 sm:mr-1" />
                  <span className="text-xs">Take</span>
                </Button>
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  variant="outline"
                  size="sm"
                  className="h-6 text-[10px] px-2 sm:h-8 sm:text-xs sm:px-3"
                >
                  {isUploading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <>
                      <Upload className="h-3 w-3 sm:mr-1" />
                      <span className="text-xs">Upload</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {currentPhotoUrl && (
            <div className="flex flex-wrap gap-1 sm:gap-2 min-w-0 flex-1">
              <Button
                onClick={startCameraSimple}
                disabled={isUploading}
                variant="outline"
                size="sm"
                className="h-8 text-xs px-3 sm:h-9"
                title="Take new photo"
              >
                <Camera className="h-3 w-3 sm:mr-1.5 text-indigo-950" />
                <span className="text-xs">Take</span>
              </Button>
              <Button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                variant="outline"
                size="sm"
                className="group h-8 text-xs px-3 sm:h-9 hover:bg-amber-50 hover:border-amber-700 hover:text-amber-700 focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2"
                title="Upload new photo"
              >
                {isUploading ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <>
                    <Upload className="h-3 w-3 sm:mr-1.5 text-amber-700 transition-colors group-hover:text-amber-800" />
                    <span className="text-xs">Upload</span>
                  </>
                )}
              </Button>
              <Button
                onClick={() => setShowRemoveDialog(true)}
                disabled={isUploading}
                variant="outline"
                size="sm"
                className="h-8 text-xs px-3 sm:h-9 text-destructive hover:text-destructive hover:bg-destructive/10"
                title="Remove photo"
              >
                <Trash2 className="h-3 w-3 sm:mr-1.5" />
                <span className="text-xs">Remove</span>
              </Button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
          />
        </>
      ) : (
        <div className="fixed inset-0 z-modal bg-background/95 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md space-y-3 sm:space-y-4">
            <div className="relative">
              <Webcam
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                videoConstraints={{ 
                  facingMode: 'user', 
                  width: { ideal: 1280 }, 
                  height: { ideal: 720 } 
                }}
                mirrored={true}
                onUserMedia={() => { 
                  console.log('Camera stream started');
                  setVideoError(null); 
                }}
                onUserMediaError={(e) => { 
                  console.error('Webcam error:', e); 
                  setVideoError('Failed to access camera. Please check permissions.'); 
                }}
                className="w-full aspect-video rounded-lg border object-cover bg-black"
              />
              {videoError && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/80">
                  <div className="text-center space-y-3 px-4">
                    <p className="text-xs sm:text-sm text-destructive font-medium">{videoError}</p>
                    <div className="flex gap-2 justify-center">
                      <Button size="sm" onClick={startCameraSimple}>
                        Retry
                      </Button>
                      <Button size="sm" variant="outline" onClick={stopCamera}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="flex gap-2 justify-center">
              <Button onClick={capturePhoto} disabled={isUploading || !!videoError} size="sm">
                {isUploading ? (
                  <>
                    <Loader2 className="mr-2 h-3 w-3 sm:h-4 sm:w-4 animate-spin" />
                    <span className="text-xs sm:text-sm">Uploading...</span>
                  </>
                ) : (
                  <>
                    <Camera className="mr-2 h-3 w-3 sm:h-4 sm:w-4" />
                    <span className="text-xs sm:text-sm">Capture</span>
                  </>
                )}
              </Button>
              <Button onClick={stopCamera} variant="outline" size="sm">
                <span className="text-xs sm:text-sm">Cancel</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      <AlertDialog open={showRemoveDialog} onOpenChange={setShowRemoveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Profile Photo</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove your profile photo? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUploading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={removePhoto}
              disabled={isUploading}
              className="bg-destructive hover:bg-destructive/90"
            >
              {isUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Removing...
                </>
              ) : (
                'Remove Photo'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
