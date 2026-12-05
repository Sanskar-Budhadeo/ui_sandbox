import React from 'react';
import { ClinicLogoUpload } from '@/shared/components/clinic/ClinicLogoUpload';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';
import { StepProps } from './types';
import { Building2 } from 'lucide-react';

export const ClinicBrandingStep: React.FC<StepProps> = ({ data, onChange }) => {
  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-2">
          <h3 className="text-lg font-semibold">Clinic Branding</h3>
          <SectionInfoTooltip
            title="Clinic Logo & Visual Identity"
            description="Upload your high-resolution clinic emblem or brand logo for customer-facing touchpoints."
            guidelines={[
              'Supported formats: PNG, JPG, WebP, or SVG (transparent background recommended)',
              'Maximum file size: 5 MB; recommended resolution: 512x512 pixels or higher',
              'This logo automatically appears on invoices, digital prescriptions, and the AI letterhead generator'
            ]}
            example="High-res transparent PNG logo"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Upload your clinic logo for a professional appearance
        </p>
      </div>

      <div className="flex flex-col items-center gap-6">
        <ClinicLogoUpload
          logoUrl={data.clinic_logo_url}
          onLogoUrlChange={(url) => onChange({ clinic_logo_url: url })}
        />

        {/* Preview Card */}
        <div className="w-full max-w-md p-4 border rounded-lg bg-muted/30">
          <p className="text-xs text-muted-foreground mb-3 text-center">Preview</p>
          <div className="flex items-center gap-3 p-3 bg-background rounded-lg shadow-sm">
            {data.clinic_logo_url ? (
              <img
                src={data.clinic_logo_url}
                alt="Clinic Logo"
                className="h-12 w-12 shrink-0 rounded-lg object-contain bg-muted"
              />
            ) : (
              <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center">
                <Building2 className="h-6 w-6 text-muted-foreground" />
              </div>
            )}
            <div>
              <p className="font-semibold">
                {data.clinic_name || 'Your Clinic Name'}
              </p>
              <p className="text-sm text-muted-foreground">
                {data.address || 'Clinic Address'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
