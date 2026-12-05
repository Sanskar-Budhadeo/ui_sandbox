import React from 'react';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { Monitor } from 'lucide-react';
import { Card } from '@/components/ui/card';

interface KioskBrandingHeaderProps {
  clinicName: string;
  clinicLogoUrl?: string | null;
  branchName?: string;
  deviceName?: string;
  showMediknoLogo?: boolean;
}

export const KioskBrandingHeader: React.FC<KioskBrandingHeaderProps> = ({
  clinicName,
  clinicLogoUrl,
  branchName,
  deviceName,
  showMediknoLogo = true,
}) => {
  return (
    <Card className="p-6 mb-6 border-2">
      <div className="flex items-center justify-between">
        {/* Left side - Branding */}
        <div className="flex items-center gap-6">
          {/* Medikno Logo */}
          {showMediknoLogo && (
            <div className="flex flex-col items-center">
              <MediKnoLogo size="md" animated={false} />
              <span className="text-xs text-muted-foreground mt-1">Powered by</span>
            </div>
          )}
          
          {/* Clinic Branding */}
          <div className="flex items-center gap-4 border-l pl-6">
            {clinicLogoUrl && (
              <div className="flex-shrink-0">
                <img 
                  src={clinicLogoUrl} 
                  alt={`${clinicName} Logo`} 
                  className="h-16 w-auto max-w-[120px] object-contain"
                />
              </div>
            )}
            
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                {clinicName}
              </h2>
              {branchName && (
                <p className="text-sm text-muted-foreground">
                  {branchName}
                </p>
              )}
            </div>
          </div>
        </div>
        
        {/* Right side - Device Info */}
        {deviceName && (
          <div className="flex items-center gap-2 px-4 py-2 bg-muted rounded-lg">
            <Monitor className="h-5 w-5 text-muted-foreground" />
            <span className="text-sm font-medium">{deviceName}</span>
          </div>
        )}
      </div>
    </Card>
  );
};
