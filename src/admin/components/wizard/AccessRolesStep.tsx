import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { KeyRound } from 'lucide-react';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';
import { StepProps } from './types';

const PORTALS: { key: string; label: string; description: string }[] = [
  { key: 'clinic_admin', label: 'Clinic Admin', description: 'Full clinic settings & operations' },
  { key: 'doctor', label: 'Doctor Portal', description: 'DermaSheet, appointments, prescriptions' },
  { key: 'staff', label: 'Staff Portal', description: 'Reception, billing, inventory' },
  { key: 'kiosk', label: 'Kiosk', description: 'Patient self check-in & booking' },
  { key: 'consumer', label: 'Consumer App', description: 'Patient-facing app & reports' },
  { key: 'dermatoscope', label: 'Dermatoscope Mobile', description: 'USB scope imaging workflow' },
  { key: 'gp_derma', label: 'GP Derma', description: 'General practitioner tele-derma' },
  { key: 'academy', label: 'Academy', description: 'Training & certification' },
];

export const AccessRolesStep: React.FC<StepProps> = ({ data, onChange }) => {
  const enabled = new Set(data.access.enabled_portals);
  const toggle = (key: string) => {
    const next = new Set(enabled);
    next.has(key) ? next.delete(key) : next.add(key);
    onChange({ access: { ...data.access, enabled_portals: [...next] } });
  };

  return (
    <div className="space-y-4">
      <div className="text-center mb-2">
        <div className="inline-flex items-center gap-2">
          <h3 className="text-lg font-semibold">Access & Roles</h3>
          <SectionInfoTooltip
            title="Portal Access & Security Entitlements"
            description="Toggle portal access permissions to control which application interfaces are active for your clinic."
            guidelines={[
              'Enable portals appropriate to your clinical practice workflow',
              'Disable modules not in use (e.g. Kiosk if no self-check-in hardware is deployed)',
              'Detailed role-to-feature matrix can be further fine-tuned in Clinic Settings'
            ]}
            example="Doctor Portal, Staff Portal, Kiosk Check-In"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Enable the portals this clinic is licensed to use. Role-permission fine-tuning is available in Settings → Access after onboarding.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="h-4 w-4" /> Enabled Portals
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {PORTALS.map((p) => (
            <div key={p.key} className="flex items-center justify-between border-b last:border-0 pb-3 last:pb-0">
              <div>
                <Label className="text-sm font-medium">{p.label}</Label>
                <p className="text-xs text-muted-foreground">{p.description}</p>
              </div>
              <Switch checked={enabled.has(p.key)} onCheckedChange={() => toggle(p.key)} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};
