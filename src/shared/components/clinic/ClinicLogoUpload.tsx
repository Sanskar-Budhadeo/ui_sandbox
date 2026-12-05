import React, { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Upload, X, Image as ImageIcon } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface ClinicLogoUploadProps {
  logoUrl: string | null;
  onLogoUrlChange: (url: string | null) => void;
}

export const ClinicLogoUpload: React.FC<ClinicLogoUploadProps> = ({
  logoUrl,
  onLogoUrlChange,
}) => {
  const [uploading, setUploading] = useState(false);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (PNG, JPG, or SVG)');
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error('File size must be less than 2MB');
      return;
    }

    setUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const fileExt = file.name.split('.').pop();
      const fileName = `clinic-logo-${user.id}-${Date.now()}.${fileExt}`;

      // Upload to doctor-branding bucket
      const { data, error } = await supabase.storage
        .from('doctor-branding')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (error) throw error;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('doctor-branding')
        .getPublicUrl(data.path);

      onLogoUrlChange(publicUrl);
      toast.success('Clinic logo uploaded successfully! Don\'t forget to save your settings.');
    } catch (error) {
      console.error('Error uploading logo:', error);
      toast.error('Failed to upload logo');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveLogo = () => {
    onLogoUrlChange(null);
    toast.success('Logo removed. Don\'t forget to save your settings.');
  };

  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-2">
        <ImageIcon className="h-4 w-4" />
        Clinic Logo
      </Label>
      <p className="text-sm text-muted-foreground">
        Upload your clinic logo. Recommended size: 200x80px or similar aspect ratio.
      </p>
      
      <div className="mt-2">
        {logoUrl ? (
          <div className="relative inline-block">
            <div className="border rounded-lg p-4 bg-background">
              <img 
                src={logoUrl} 
                alt="Clinic Logo" 
                className="h-20 w-auto max-w-[200px] object-contain" 
              />
            </div>
            <Button aria-label="Close"
              size="icon"
              variant="destructive"
              className="absolute -top-2 -right-2 h-7 w-7"
              onClick={handleRemoveLogo}
              type="button"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="border-2 border-dashed rounded-lg p-6 text-center hover:border-primary/50 transition-colors">
            <Input
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/svg+xml"
              onChange={handleLogoUpload}
              disabled={uploading}
              className="hidden"
              id="clinic-logo-upload"
            />
            <label 
              htmlFor="clinic-logo-upload" 
              className="cursor-pointer block"
            >
              <Upload className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
              <p className="text-sm font-medium">
                {uploading ? 'Uploading...' : 'Click to upload clinic logo'}
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                PNG, JPG, or SVG • Max 2MB
              </p>
            </label>
          </div>
        )}
      </div>
      
      <p className="text-xs text-muted-foreground">
        This logo will appear in your kiosk interface and printed reports alongside the Medikno logo.
      </p>
    </div>
  );
};

export default ClinicLogoUpload;
