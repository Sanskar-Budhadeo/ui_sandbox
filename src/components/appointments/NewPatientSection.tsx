import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Phone, Mail, User } from 'lucide-react';
import { NewPatientData } from './appointmentSchema';
import { PATIENT_LANGUAGES } from '@/lib/patientLanguage';

import { DobPicker } from './DobPicker';
import { PhoneInput } from '@/components/ui/phone-input';

interface NewPatientSectionProps {
  requirePatientDob?: boolean;
  data: NewPatientData;
  onChange: (data: NewPatientData) => void;
  errors?: {
    full_name?: string;
    phone?: string;
    email?: string;
    birth_date?: string;
    gender?: string;
  };
}

export const NewPatientSection: React.FC<NewPatientSectionProps> = ({
  data,
  onChange,
  errors,
  requirePatientDob = false,
}) => {
  const [dobUnknown, setDobUnknown] = useState(false);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="full_name">Full Name *</Label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="full_name"
            value={data.full_name}
            onChange={(e) => onChange({ ...data, full_name: e.target.value })}
            placeholder="Enter patient's full name"
            className="pl-10"
          />
        </div>
        {errors?.full_name && (
          <p className="text-xs text-destructive">{errors.full_name}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="phone">Phone Number *</Label>
        <div>
          <PhoneInput
            id="phone"
            value={data.phone}
            onChange={(value) => onChange({ ...data, phone: value })}
          />
        </div>
        {errors?.phone && (
          <p className="text-xs text-destructive">{errors.phone}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email (Optional)</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="email"
            type="email"
            value={data.email || ''}
            onChange={(e) => onChange({ ...data, email: e.target.value })}
            placeholder="patient@email.com"
            className="pl-10"
          />
        </div>
        {errors?.email && (
          <p className="text-xs text-destructive">{errors.email}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label>{dobUnknown ? 'Age' : 'Date of Birth'} {requirePatientDob ? '*' : '(Optional)'}</Label>
          {!dobUnknown ? (
            <DobPicker
              value={data.birth_date || ''}
              onChange={(v) => onChange({ ...data, birth_date: v, age: null as any })}
            />
          ) : (
            <Input
              type="number"
              min={0}
              max={120}
              value={data.age ?? ''}
              onChange={(e) => onChange({ ...data, age: e.target.value ? parseInt(e.target.value, 10) : (null as any), birth_date: '' })}
              placeholder="Age in years"
            />
          )}
          {errors?.birth_date && (
            <p className="text-xs text-destructive">{errors.birth_date}</p>
          )}
          <button
            type="button"
            className="text-[10px] text-muted-foreground hover:text-foreground underline"
            onClick={() => setDobUnknown(v => !v)}
          >
            {dobUnknown ? 'Use date of birth' : "Don't know DOB?"}
          </button>
        </div>

        <div className="space-y-2">
          <Label>Gender *</Label>
          <Select value={data.gender || ''} onValueChange={(v) => onChange({ ...data, gender: v as any })}>
            <SelectTrigger>
              <SelectValue placeholder="Select gender" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
          {errors?.gender && (
            <p className="text-xs text-destructive">{errors.gender}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label>Language</Label>
          <Select
            value={(data as any).language_code || ''}
            onValueChange={(v) => onChange({ ...data, language_code: v } as any)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select language" />
            </SelectTrigger>
            <SelectContent>
              {PATIENT_LANGUAGES.map((l) => (
                <SelectItem key={l.code} value={l.code}>{`${l.code} – ${l.label}`}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

    </div>
  );
};
