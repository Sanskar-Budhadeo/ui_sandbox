import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Building, Phone, Mail, MapPin, Stethoscope, Loader2, User, UserPlus, Clock } from 'lucide-react';
import { BranchData, BranchDoctorMode, NewDoctorData } from './types';
import { DoctorPicker } from './DoctorPicker';

interface BranchFormCardProps {
  branch: BranchData;
  onChange: (updates: Partial<BranchData>) => void;
  doctors: any[] | undefined;
  loadingDoctors: boolean;
  label?: string;
  /** Field-level messages: branch_name, branch_code, branch_phone, branch_email,
   *  doctor_id, new_doctor.<field> */
  errors?: Record<string, string>;
}

export const BranchFormCard: React.FC<BranchFormCardProps> = ({
  branch,
  onChange,
  doctors,
  loadingDoctors,
  label,
  errors = {},
}) => {
  const err = (key: string) =>
    errors[key] ? <p className="text-xs text-destructive">{errors[key]}</p> : null;
  const handleNewDoctorChange = (field: keyof NewDoctorData, value: string) => {
    onChange({
      new_doctor: {
        ...branch.new_doctor,
        [field]: value,
      },
    });
  };

  const [roomInput, setRoomInput] = useState('');

  const handleAddRoom = () => {
    const val = roomInput.trim();
    if (val) {
      const existing = branch.rooms || [];
      if (!existing.includes(val)) {
        onChange({ rooms: [...existing, val] });
      }
      setRoomInput('');
    }
  };

  return (
    <div className="space-y-4">
      {label && (
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Building className="h-4 w-4" />
            Branch Name <span className="text-destructive">*</span>
          </Label>
          <Input
            value={branch.branch_name}
            onChange={(e) => onChange({ branch_name: e.target.value })}
            placeholder="Branch Name"
            aria-invalid={!!errors.branch_name}
          />
          {err('branch_name')}
        </div>

        <div className="space-y-2">
          <Label>Branch Code</Label>
          <Input
            value={branch.branch_code}
            onChange={(e) => onChange({ branch_code: e.target.value.toUpperCase() })}
            placeholder="AUTO"
            maxLength={10}
          />
          {err('branch_code') ?? (
            <p className="text-xs text-muted-foreground">Auto-generated if empty</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label className="flex items-center gap-2">
          <MapPin className="h-4 w-4" />
          Branch Address
        </Label>
        <Textarea
          value={branch.branch_address}
          onChange={(e) => onChange({ branch_address: e.target.value })}
          placeholder="Enter branch address"
          rows={2}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Phone className="h-4 w-4" />
            Branch Mobile
          </Label>
          <Input
            value={branch.branch_phone}
            onChange={(e) => onChange({ branch_phone: e.target.value })}
            placeholder="+91 9876543210"
            aria-invalid={!!errors.branch_phone}
          />
          {err('branch_phone')}
        </div>

        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-muted-foreground" />
            Landline (Optional)
          </Label>
          <Input
            value={branch.landline_phone || ''}
            onChange={(e) => onChange({ landline_phone: e.target.value })}
            placeholder="044 23456789"
          />
        </div>

        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            Branch Email
          </Label>
          <Input
            type="email"
            value={branch.branch_email}
            onChange={(e) => onChange({ branch_email: e.target.value })}
            placeholder="branch@clinic.com"
            aria-invalid={!!errors.branch_email}
          />
          {err('branch_email')}
        </div>
      </div>

      {/* Patient Rooms for Branch */}
      <div className="space-y-2 rounded-lg border border-border p-3 bg-muted/20">
        <div className="flex items-center justify-between">
          <Label className="flex items-center gap-2 text-sm font-medium">
            <Building className="h-4 w-4 text-primary" />
            Branch Patient Rooms / Consultation Cabins
          </Label>
          <span className="text-xs text-muted-foreground">Optional</span>
        </div>
        <div className="space-y-2">
          <div className="flex gap-2">
            <Input
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value)}
              placeholder="Type room name (e.g. Room 1, Consultation A, Procedure Room)"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddRoom();
                }
              }}
              onBlur={() => {
                if (roomInput.trim()) {
                  handleAddRoom();
                }
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleAddRoom}
              disabled={!roomInput.trim()}
            >
              Add
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {(branch.rooms && branch.rooms.length > 0) ? (
              branch.rooms.map((room, rIdx) => (
                <span
                  key={rIdx}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20"
                >
                  {room}
                  <button
                    type="button"
                    className="hover:text-destructive font-bold ml-1"
                    onClick={() => {
                      onChange({ rooms: (branch.rooms || []).filter((_, i) => i !== rIdx) });
                    }}
                  >
                    ×
                  </button>
                </span>
              ))
            ) : (
              <p className="text-xs text-muted-foreground italic">
                No rooms added yet. Type a name and click Add or press Enter.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Doctor Assignment Mode */}
      <div className="space-y-3">
        <Label className="flex items-center gap-2">
          <Stethoscope className="h-4 w-4" />
          Doctor Assignment
        </Label>
        <RadioGroup
          value={branch.doctor_mode}
          onValueChange={(value) => onChange({ doctor_mode: value as BranchDoctorMode, doctor_id: '' })}
          className="space-y-3"
        >
          <div className="flex items-start space-x-3">
            <RadioGroupItem value="none" id={`none-${branch.branch_name}`} className="mt-1" />
            <Label htmlFor={`none-${branch.branch_name}`} className="flex items-center gap-2 cursor-pointer text-sm">
              <Clock className="h-3.5 w-3.5" /> No Doctor
            </Label>
          </div>

          <div className="flex items-start space-x-3">
            <RadioGroupItem value="existing" id={`existing-${branch.branch_name}`} className="mt-1" />
            <div className="flex-1 space-y-2">
              <Label htmlFor={`existing-${branch.branch_name}`} className="flex items-center gap-2 cursor-pointer text-sm">
                <User className="h-3.5 w-3.5" /> Select Existing Doctor
              </Label>
              {branch.doctor_mode === 'existing' && (
                <div className="mt-1">
                  <DoctorPicker
                    doctors={doctors as any}
                    value={branch.doctor_id || ''}
                    onChange={(userId) => onChange({ doctor_id: userId })}
                    loading={loadingDoctors}
                  />
                </div>
              )}
              {branch.doctor_mode === 'existing' && err('doctor_id')}
            </div>
          </div>

          <div className="flex items-start space-x-3">
            <RadioGroupItem value="create" id={`create-${branch.branch_name}`} className="mt-1" />
            <div className="flex-1 space-y-2">
              <Label htmlFor={`create-${branch.branch_name}`} className="flex items-center gap-2 cursor-pointer text-sm">
                <UserPlus className="h-3.5 w-3.5" /> Create New Doctor
              </Label>
              {branch.doctor_mode === 'create' && (
                <div className="space-y-3 p-3 bg-muted/30 rounded-lg border">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Full Name *</Label>
                      <Input
                        value={branch.new_doctor.full_name}
                        onChange={(e) => handleNewDoctorChange('full_name', e.target.value)}
                        placeholder="Dr. Jane Smith"
                      />
                      {err('new_doctor.full_name')}
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Email *</Label>
                      <Input
                        type="email"
                        value={branch.new_doctor.email}
                        onChange={(e) => handleNewDoctorChange('email', e.target.value)}
                        placeholder="doctor@example.com"
                      />
                      {err('new_doctor.email')}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Phone *</Label>
                      <Input
                        value={branch.new_doctor.phone}
                        onChange={(e) => handleNewDoctorChange('phone', e.target.value)}
                        placeholder="+91 9876543210"
                      />
                      {err('new_doctor.phone')}
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">License # *</Label>
                      <Input
                        value={branch.new_doctor.medical_license_number}
                        onChange={(e) => handleNewDoctorChange('medical_license_number', e.target.value)}
                        placeholder="MCI-12345"
                      />
                      {err('new_doctor.medical_license_number')}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Specialization *</Label>
                    <Input
                      value={branch.new_doctor.specialization}
                      onChange={(e) => handleNewDoctorChange('specialization', e.target.value)}
                      placeholder="Dermatology, Cosmetology"
                    />
                    {err('new_doctor.specialization')}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Credentials will be generated after clinic creation.
                  </p>
                </div>
              )}
            </div>
          </div>
        </RadioGroup>
      </div>

      <div className="flex items-center justify-between p-3 border rounded-lg">
        <div>
          <Label className="text-sm">Active Status</Label>
          <p className="text-xs text-muted-foreground">Branch is operational</p>
        </div>
        <Switch
          checked={branch.branch_is_active}
          onCheckedChange={(checked) => onChange({ branch_is_active: checked })}
        />
      </div>
    </div>
  );
};
