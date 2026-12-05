import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Building2, Phone, Mail, MapPin, Shield } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';
import { StepProps } from './types';

export const ClinicBasicInfoStep: React.FC<StepProps> = ({ data, onChange, errors = {} }) => {
  const { data: licenseTiers } = useQuery({
    queryKey: ['license-tiers-active'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('license_tiers')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const selectedTier = licenseTiers?.find((t) => t.id === data.license_tier_id);

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-2">
          <h3 className="text-lg font-semibold">Basic Information</h3>
          <SectionInfoTooltip
            title="Clinic Basic Information"
            description="Enter official clinic legal credentials, contact points, and registered address."
            guidelines={[
              'Clinic name will be printed on all digital prescriptions, bills, and tax receipts',
              'License tier dictates maximum branches, doctor accounts, and feature tiers',
              'Registered email and phone are used for system alerts and critical updates'
            ]}
            example="Dr. Jane Aesthetic Dermatology Clinic, License Tier: Growth"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Enter the clinic's essential details
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            Clinic Name <span className="text-destructive">*</span>
          </Label>
          <Input
            value={data.clinic_name}
            onChange={(e) => onChange({ clinic_name: e.target.value })}
            placeholder="Enter clinic name"
            autoFocus
            aria-invalid={!!errors.clinic_name}
          />
          {errors.clinic_name && <p className="text-xs text-destructive">{errors.clinic_name}</p>}
        </div>

        {/* License Tier */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            License Tier
          </Label>
          <Select
            value={data.license_tier_id || '__none__'}
            onValueChange={(value) => onChange({ license_tier_id: value === '__none__' ? '' : value })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select a license tier" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">No tier selected</SelectItem>
              {licenseTiers?.map((tier) => (
                <SelectItem key={tier.id} value={tier.id}>
                  {tier.tier_label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedTier && (
            <div className="flex flex-wrap gap-2 mt-1">
              <Badge variant="secondary">
                {selectedTier.max_branches} branches
              </Badge>
              <Badge variant="secondary">
                {selectedTier.max_kiosks} kiosks
              </Badge>
              {selectedTier.description && (
                <p className="text-xs text-muted-foreground w-full mt-1">
                  {selectedTier.description}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Phone className="h-4 w-4" />
              Mobile Phone
            </Label>
            <Input
              value={data.phone}
              onChange={(e) => onChange({ phone: e.target.value })}
              placeholder="+91 9876543210"
              aria-invalid={!!errors.phone}
            />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-muted-foreground" />
              Landline Phone (Optional)
            </Label>
            <Input
              value={data.landline_phone || ''}
              onChange={(e) => onChange({ landline_phone: e.target.value })}
              placeholder="044 23456789"
            />
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Email Address
            </Label>
            <Input
              type="email"
              value={data.email}
              onChange={(e) => onChange({ email: e.target.value })}
              placeholder="clinic@example.com"
              aria-invalid={!!errors.email}
            />
            {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            Full Address
          </Label>
          <Textarea
            value={data.address}
            onChange={(e) => onChange({ address: e.target.value })}
            placeholder="Enter complete address including city and PIN code"
            rows={3}
          />
        </div>
      </div>
    </div>
  );
};
