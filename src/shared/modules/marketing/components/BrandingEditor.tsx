import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Upload, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface BrandingEditorProps {
  clinicName: string;
  onClinicNameChange: (name: string) => void;
  logoUrl: string | null;
  onLogoUrlChange: (url: string | null) => void;
  layoutTemplate: string;
  onLayoutTemplateChange: (template: string) => void;
  outputFormat: 'post' | 'story';
  onOutputFormatChange: (format: 'post' | 'story') => void;
}

export const BrandingEditor: React.FC<BrandingEditorProps> = ({
  clinicName,
  onClinicNameChange,
  logoUrl,
  onLogoUrlChange,
  layoutTemplate,
  onLayoutTemplateChange,
  outputFormat,
  onOutputFormatChange
}) => {
  const [uploading, setUploading] = useState(false);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file');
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
      const fileName = `${user.id}-logo-${Date.now()}.${fileExt}`;

      const { data, error } = await supabase.storage
        .from('doctor-branding')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from('doctor-branding')
        .getPublicUrl(data.path);

      onLogoUrlChange(publicUrl);
      toast.success('Logo uploaded successfully');
    } catch (error) {
      console.error('Error uploading logo:', error);
      toast.error('Failed to upload logo');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveLogo = () => {
    onLogoUrlChange(null);
  };

  return (
    <Card className="p-6 space-y-4">
      <h3 className="text-lg font-semibold">Branding & Layout</h3>

      <div className="space-y-4">
        <div>
          <Label>Clinic/Doctor Name</Label>
          <Input
            value={clinicName}
            onChange={(e) => onClinicNameChange(e.target.value)}
            placeholder="Enter clinic or doctor name"
          />
        </div>

        <div>
          <Label>Logo</Label>
          <div className="mt-2">
            {logoUrl ? (
              <div className="relative inline-block">
                <img src={logoUrl} alt="Logo" className="h-20 w-auto border rounded" />
                <Button aria-label="Close"
                  size="icon"
                  variant="destructive"
                  className="absolute -top-2 -right-2 h-6 w-6"
                  onClick={handleRemoveLogo}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ) : (
              <div className="border-2 border-dashed rounded-lg p-6 text-center">
                <Input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  disabled={uploading}
                  className="hidden"
                  id="logo-upload"
                />
                <label htmlFor="logo-upload" className="cursor-pointer">
                  <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    {uploading ? 'Uploading...' : 'Click to upload logo'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    PNG, JPG up to 2MB
                  </p>
                </label>
              </div>
            )}
          </div>
        </div>

        <div>
          <Label>Output Format</Label>
          <Select value={outputFormat} onValueChange={(v: 'post' | 'story') => onOutputFormatChange(v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="post">Instagram Post (1080x1080)</SelectItem>
              <SelectItem value="story">Instagram Story (1080x1920)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label>Layout Template</Label>
          <Select value={layoutTemplate} onValueChange={onLayoutTemplateChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="classic">Classic Side-by-Side</SelectItem>
              <SelectItem value="stacked">Stacked Vertical</SelectItem>
              <SelectItem value="diagonal">Diagonal Split</SelectItem>
              <SelectItem value="minimal">Minimal with Border</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="pt-4 border-t">
          <p className="text-xs text-muted-foreground">
            Your branding will appear on the composed image with your selected layout template.
          </p>
        </div>
      </div>
    </Card>
  );
};
