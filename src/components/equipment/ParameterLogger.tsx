import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Activity, Thermometer, Target, Zap, Settings2, FileText } from 'lucide-react';
import {
  useDeviceParameters,
  CreateDeviceParameterInput,
  DeviceType,
  CoolingType,
  EndpointReaction,
  DEVICE_TYPES,
  COOLING_TYPES,
  ENDPOINT_REACTIONS,
  TREATMENT_ZONES,
} from '@/hooks/useDeviceParameters';

interface ParameterLoggerProps {
  clinicId: string;
  patientId?: string;
  doctorId?: string;
  procedureSessionId?: string;
  resourceId?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export const ParameterLogger: React.FC<ParameterLoggerProps> = ({
  clinicId,
  patientId,
  doctorId,
  procedureSessionId,
  resourceId,
  onSuccess,
  onCancel,
}) => {
  const { createLog } = useDeviceParameters(clinicId);
  
  const [formData, setFormData] = useState<Partial<CreateDeviceParameterInput>>({
    clinic_id: clinicId,
    patient_id: patientId,
    doctor_id: doctorId,
    procedure_session_id: procedureSessionId,
    resource_id: resourceId,
    device_type: 'laser',
    cooling_type: 'contact',
    endpoint_reaction: 'erythema',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.device_type) {
      return;
    }

    await createLog.mutateAsync(formData as CreateDeviceParameterInput);
    onSuccess?.();
  };

  const updateField = <K extends keyof CreateDeviceParameterInput>(
    field: K,
    value: CreateDeviceParameterInput[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Device Information */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-4 w-4" />
            Device Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="device_type">Device Type *</Label>
              <Select
                value={formData.device_type}
                onValueChange={(v) => updateField('device_type', v as DeviceType)}
              >
                <SelectTrigger id="device_type">
                  <SelectValue placeholder="Select device type" />
                </SelectTrigger>
                <SelectContent>
                  {DEVICE_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="device_model">Device Model</Label>
              <Input
                id="device_model"
                placeholder="e.g., Cutera Excel V+"
                value={formData.device_model || ''}
                onChange={(e) => updateField('device_model', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Core Laser Parameters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Zap className="h-4 w-4" />
            Energy Parameters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fluence">Fluence (J/cm²)</Label>
              <Input
                id="fluence"
                type="number"
                step="0.1"
                placeholder="e.g., 12.5"
                value={formData.fluence || ''}
                onChange={(e) => updateField('fluence', e.target.value ? parseFloat(e.target.value) : undefined)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pulse_duration">Pulse Duration (ms)</Label>
              <Input
                id="pulse_duration"
                type="number"
                step="0.1"
                placeholder="e.g., 30"
                value={formData.pulse_duration || ''}
                onChange={(e) => updateField('pulse_duration', e.target.value ? parseFloat(e.target.value) : undefined)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="spot_size">Spot Size (mm)</Label>
              <Input
                id="spot_size"
                type="number"
                step="0.5"
                placeholder="e.g., 10"
                value={formData.spot_size || ''}
                onChange={(e) => updateField('spot_size', e.target.value ? parseFloat(e.target.value) : undefined)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="frequency">Frequency (Hz)</Label>
              <Input
                id="frequency"
                type="number"
                step="0.1"
                placeholder="e.g., 2"
                value={formData.frequency || ''}
                onChange={(e) => updateField('frequency', e.target.value ? parseFloat(e.target.value) : undefined)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="wavelength">Wavelength (nm)</Label>
            <Input
              id="wavelength"
              type="number"
              placeholder="e.g., 1064"
              className="max-w-[200px]"
              value={formData.wavelength || ''}
              onChange={(e) => updateField('wavelength', e.target.value ? parseInt(e.target.value) : undefined)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Cooling Settings */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Thermometer className="h-4 w-4" />
            Cooling Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cooling_type">Cooling Type</Label>
              <Select
                value={formData.cooling_type}
                onValueChange={(v) => updateField('cooling_type', v as CoolingType)}
              >
                <SelectTrigger id="cooling_type">
                  <SelectValue placeholder="Select cooling type" />
                </SelectTrigger>
                <SelectContent>
                  {COOLING_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cooling_temperature">Temperature (°C)</Label>
              <Input
                id="cooling_temperature"
                type="number"
                step="1"
                placeholder="e.g., -4"
                value={formData.cooling_temperature || ''}
                onChange={(e) => updateField('cooling_temperature', e.target.value ? parseFloat(e.target.value) : undefined)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cooling_duration">Duration (ms)</Label>
              <Input
                id="cooling_duration"
                type="number"
                step="10"
                placeholder="e.g., 100"
                value={formData.cooling_duration || ''}
                onChange={(e) => updateField('cooling_duration', e.target.value ? parseFloat(e.target.value) : undefined)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Treatment Zone */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Target className="h-4 w-4" />
            Treatment Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="treatment_zone">Treatment Zone</Label>
              <Select
                value={formData.treatment_zone}
                onValueChange={(v) => updateField('treatment_zone', v)}
              >
                <SelectTrigger id="treatment_zone">
                  <SelectValue placeholder="Select zone" />
                </SelectTrigger>
                <SelectContent>
                  {TREATMENT_ZONES.map((zone) => (
                    <SelectItem key={zone.value} value={zone.value}>
                      {zone.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="passes_count">Number of Passes</Label>
              <Input
                id="passes_count"
                type="number"
                placeholder="e.g., 3"
                value={formData.passes_count || ''}
                onChange={(e) => updateField('passes_count', e.target.value ? parseInt(e.target.value) : undefined)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="total_pulses">Total Pulses</Label>
              <Input
                id="total_pulses"
                type="number"
                placeholder="e.g., 250"
                value={formData.total_pulses || ''}
                onChange={(e) => updateField('total_pulses', e.target.value ? parseInt(e.target.value) : undefined)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Outcome & Notes */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4" />
            Outcome & Notes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="endpoint_reaction">Endpoint Reaction</Label>
            <Select
              value={formData.endpoint_reaction}
              onValueChange={(v) => updateField('endpoint_reaction', v as EndpointReaction)}
            >
              <SelectTrigger id="endpoint_reaction" className="max-w-[300px]">
                <SelectValue placeholder="Select reaction" />
              </SelectTrigger>
              <SelectContent>
                {ENDPOINT_REACTIONS.map((reaction) => (
                  <SelectItem key={reaction.value} value={reaction.value}>
                    {reaction.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Any additional observations or notes..."
              value={formData.notes || ''}
              onChange={(e) => updateField('notes', e.target.value)}
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-end gap-3">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={createLog.isPending}>
          {createLog.isPending ? 'Saving...' : 'Save Parameters'}
        </Button>
      </div>
    </form>
  );
};

export default ParameterLogger;
