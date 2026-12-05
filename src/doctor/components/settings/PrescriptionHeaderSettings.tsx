import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { toast } from 'sonner';
import { FileText, Loader2, Upload, Eye } from 'lucide-react';
import { Json } from '@/integrations/supabase/types';

interface RegistrationDetails {
  council?: string;
  registration_number?: string;
  qualifications?: string;
  additional_info?: string;
}

interface PrescriptionHeaderSettingsProps {
  doctorId: string;
}

export const PrescriptionHeaderSettings: React.FC<PrescriptionHeaderSettingsProps> = ({ doctorId }) => {
  const queryClient = useQueryClient();
  const [headerHtml, setHeaderHtml] = useState('');
  const [footerHtml, setFooterHtml] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');
  const [registrationDetails, setRegistrationDetails] = useState<RegistrationDetails>({});
  const [isUploading, setIsUploading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Fetch doctor profile with prescription settings
  const { data: doctorProfile, isLoading } = useQuery({
    queryKey: ['doctor-profile', doctorId, 'prescription-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select('prescription_header_html, prescription_footer_html, signature_image_url, registration_details, clinic_name, clinic_address, clinic_logo_url, medical_license_number, specialization, clinic_id')
        .eq('user_id', doctorId)
        .single();

      if (error) throw error;

      // Fall back to the clinic record so letterheads never print an empty clinic block
      if (data?.clinic_id && (!data.clinic_name || !data.clinic_address || !data.clinic_logo_url)) {
        const { data: clinic } = await supabase
          .from('clinics')
          .select('clinic_name, address, clinic_logo_url')
          .eq('id', data.clinic_id)
          .maybeSingle();
        if (clinic) {
          return {
            ...data,
            clinic_name: data.clinic_name || clinic.clinic_name,
            clinic_address: data.clinic_address || clinic.address,
            clinic_logo_url: data.clinic_logo_url || clinic.clinic_logo_url,
          };
        }
      }
      return data;
    }
  });


  // Fetch profile for name
  const { data: profile } = useQuery({
    queryKey: ['profile', doctorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, phone, email')
        .eq('id', doctorId)
        .single();
      
      if (error) throw error;
      return data;
    }
  });

  useEffect(() => {
    if (doctorProfile) {
      setHeaderHtml(doctorProfile.prescription_header_html || '');
      setFooterHtml(doctorProfile.prescription_footer_html || '');
      setSignatureUrl(doctorProfile.signature_image_url || '');
      
      // Handle JSON parsing for registration_details
      const regDetails = doctorProfile.registration_details;
      if (regDetails && typeof regDetails === 'object' && !Array.isArray(regDetails)) {
        setRegistrationDetails(regDetails as RegistrationDetails);
      } else {
        setRegistrationDetails({});
      }
    }
  }, [doctorProfile]);

  const updateMutation = useMutation({
    mutationFn: async (updates: {
      prescription_header_html?: string;
      prescription_footer_html?: string;
      signature_image_url?: string;
      registration_details?: Json;
    }) => {
      const { error } = await supabase
        .from('doctor_profiles')
        .update(updates)
        .eq('user_id', doctorId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctor-profile'] });
      toast.success('Prescription settings saved');
    },
    onError: (error) => {
      console.error('Error saving settings:', error);
      toast.error('Failed to save settings');
    }
  });

  const handleSignatureUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file');
      return;
    }

    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${doctorId}/signature.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('doctor-branding')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('doctor-branding')
        .getPublicUrl(fileName);

      setSignatureUrl(publicUrl);
      toast.success('Signature uploaded');
    } catch (error) {
      console.error('Error uploading signature:', error);
      toast.error('Failed to upload signature');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = () => {
    updateMutation.mutate({
      prescription_header_html: headerHtml || null,
      prescription_footer_html: footerHtml || null,
      signature_image_url: signatureUrl || null,
      registration_details: registrationDetails as Json
    });
  };

  const generateDefaultHeader = () => {
    const header = `
<div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px;">
  ${doctorProfile?.clinic_logo_url ? `<img src="${doctorProfile.clinic_logo_url}" alt="Clinic Logo" style="height: 60px; margin-bottom: 10px;" />` : ''}
  <h2 style="margin: 0; font-size: 24px;">${doctorProfile?.clinic_name || 'Clinic Name'}</h2>
  <p style="margin: 5px 0; font-size: 12px;">${doctorProfile?.clinic_address || 'Clinic Address'}</p>
  <p style="margin: 5px 0; font-size: 14px; font-weight: bold;">Dr. ${profile?.full_name || 'Doctor Name'}</p>
  <p style="margin: 2px 0; font-size: 12px;">${doctorProfile?.specialization?.join(', ') || 'Specialization'}</p>
  <p style="margin: 2px 0; font-size: 11px;">Reg. No: ${registrationDetails.registration_number || doctorProfile?.medical_license_number || 'XXXXX'} | ${registrationDetails.council || 'Medical Council'}</p>
  ${profile?.phone ? `<p style="margin: 2px 0; font-size: 11px;">Phone: ${profile.phone}</p>` : ''}
</div>`.trim();
    setHeaderHtml(header);
  };

  const generateDefaultFooter = () => {
    const footer = `
<div data-rx-footer="1" style="margin-top: 16px; border-top: 1px solid #ccc; padding-top: 10px; page-break-inside: avoid; break-inside: avoid;">
  <div style="display: flex; justify-content: space-between; align-items: flex-end;">
    <div style="font-size: 10px; color: #666;">
      <p style="margin: 2px 0;">This prescription is valid for 30 days from the date of issue.</p>
      <p style="margin: 2px 0;">For any queries, contact: ${profile?.phone || 'Phone'} | ${profile?.email || 'Email'}</p>
    </div>
    <div style="text-align: center;">
      ${signatureUrl ? `<img src="${signatureUrl}" alt="Signature" style="height: 40px; margin-bottom: 5px;" />` : '<div style="height: 40px; border-bottom: 1px solid #000; width: 150px; margin-bottom: 5px;"></div>'}
      <p style="margin: 0; font-size: 12px; font-weight: bold;">Dr. ${profile?.full_name || 'Doctor Name'}</p>
    </div>
  </div>
</div>`.trim();
    setFooterHtml(footer);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Prescription Pad Settings
        </CardTitle>
        <CardDescription>
          Configure the header, footer, and branding for your prescriptions
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Registration Details */}
        <div className="space-y-4">
          <h4 className="font-medium">Registration Details</h4>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="council">Medical Council</Label>
              <Input
                id="council"
                value={registrationDetails.council || ''}
                onChange={(e) => setRegistrationDetails({ ...registrationDetails, council: e.target.value })}
                placeholder="e.g., Medical Council of India"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reg_number">Registration Number</Label>
              <Input
                id="reg_number"
                value={registrationDetails.registration_number || ''}
                onChange={(e) => setRegistrationDetails({ ...registrationDetails, registration_number: e.target.value })}
                placeholder="e.g., MCI-12345"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="qualifications">Qualifications</Label>
            <Input
              id="qualifications"
              value={registrationDetails.qualifications || ''}
              onChange={(e) => setRegistrationDetails({ ...registrationDetails, qualifications: e.target.value })}
              placeholder="e.g., MBBS, MD (Dermatology)"
            />
          </div>
        </div>

        <Separator />

        {/* Signature Upload */}
        <div className="space-y-4">
          <h4 className="font-medium">Digital Signature</h4>
          <div className="flex items-center gap-4">
            {signatureUrl ? (
              <div className="border rounded-lg p-2 bg-muted/50">
                <img src={signatureUrl} alt="Signature" className="h-16 object-contain" />
              </div>
            ) : (
              <div className="border rounded-lg p-4 bg-muted/50 text-muted-foreground text-sm">
                No signature uploaded
              </div>
            )}
            <div>
              <Button variant="outline" size="sm" asChild disabled={isUploading}>
                <label className="cursor-pointer">
                  {isUploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                  Upload Signature
                  <input type="file" accept="image/*" onChange={handleSignatureUpload} className="hidden" />
                </label>
              </Button>
              <p className="text-xs text-muted-foreground mt-1">PNG or JPG, max 500KB</p>
            </div>
          </div>
        </div>

        <Separator />

        {/* Header HTML */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium">Prescription Header</h4>
            <Button variant="outline" size="sm" onClick={generateDefaultHeader}>
              Generate Default
            </Button>
          </div>
          <Textarea
            value={headerHtml}
            onChange={(e) => setHeaderHtml(e.target.value)}
            placeholder="Enter custom HTML for prescription header..."
            rows={6}
            className="font-mono text-sm"
          />
        </div>

        <Separator />

        {/* Footer HTML */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium">Prescription Footer</h4>
            <Button variant="outline" size="sm" onClick={generateDefaultFooter}>
              Generate Default
            </Button>
          </div>
          <Textarea
            value={footerHtml}
            onChange={(e) => setFooterHtml(e.target.value)}
            placeholder="Enter custom HTML for prescription footer..."
            rows={6}
            className="font-mono text-sm"
          />
        </div>

        <Separator />

        {/* Preview */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium">Preview</h4>
            <Button variant="outline" size="sm" onClick={() => setShowPreview(!showPreview)}>
              <Eye className="h-4 w-4 mr-2" />
              {showPreview ? 'Hide Preview' : 'Show Preview'}
            </Button>
          </div>
          
          {showPreview && (
            <div className="border rounded-lg p-6 bg-white text-black">
              {/* Header Preview */}
              {headerHtml && (
                <div dangerouslySetInnerHTML={{ __html: headerHtml }} />
              )}
              
              {/* Sample Content */}
              <div className="py-8 min-h-[200px]">
                <p className="text-sm text-muted-foreground italic">
                  [Prescription content will appear here]
                </p>
              </div>
              
              {/* Footer Preview */}
              {footerHtml && (
                <div dangerouslySetInnerHTML={{ __html: footerHtml }} />
              )}
            </div>
          )}
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={updateMutation.isPending}>
            {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save Settings
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
