import { ReferralFields } from '@/shared/components/patients/ReferralFields';
import { emptyReferral, hasReferral, type ReferralValue } from '@/lib/patients/patientReferral';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { PhoneInput } from '@/components/ui/phone-input';
import { patientPhoneSchema } from '@/components/appointments/appointmentSchema';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EnhancedCard } from '@/components/ui/enhanced-card';
import { Checkbox } from '@/components/ui/checkbox';
import { X } from 'lucide-react';
import { usePatientDobRequirement } from '@/hooks/usePatientDobRequirement';

const patientSchema = z.object({
  full_name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Invalid email address').max(255).optional().or(z.literal('')),
  phone: patientPhoneSchema,
  birth_date: z.string(),
  gender: z.string().min(1, 'Gender is required'),
  medical_conditions: z.array(z.string()).optional(),
  allergies: z.string().optional()
});

type PatientFormData = z.infer<typeof patientSchema>;

interface KioskNewPatientFormProps {
  onSubmit: (data: PatientFormData & { referral?: ReferralValue }) => void;
  onCancel: () => void;
  clinicId?: string;
}

const COMMON_CONDITIONS = [
  'Diabetes',
  'Hypertension',
  'Asthma',
  'Heart Disease',
  'Arthritis'
];

export const KioskNewPatientForm = ({ onSubmit, onCancel, clinicId }: KioskNewPatientFormProps) => {
  const { requirePatientDob, dobPolicyLoading, dobPolicyError } = usePatientDobRequirement(clinicId);
  const [referral, setReferral] = useState<ReferralValue>(emptyReferral);
  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);

  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<PatientFormData>({
    resolver: zodResolver(patientSchema.superRefine((data, ctx) => {
      if (requirePatientDob && !data.birth_date) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['birth_date'], message: 'Date of birth is required' });
    }))
  });

  const handleFormSubmit = (data: PatientFormData) => {
    const submitData = {
      ...data,
      medical_conditions: selectedConditions,
      referral: hasReferral(referral) ? referral : undefined,
    };
    onSubmit(submitData);
  };

  const toggleCondition = (condition: string) => {
    setSelectedConditions(prev =>
      prev.includes(condition)
        ? prev.filter(c => c !== condition)
        : [...prev, condition]
    );
  };

  return (
    <div className="space-y-3">
      <div className="text-center">
        <h2 className="text-xl font-bold text-foreground">New Patient Registration</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Please fill in your information
        </p>
      </div>

      <form autoComplete="off" onSubmit={handleSubmit(handleFormSubmit)} className="space-y-3">
        <EnhancedCard className="p-4 space-y-3">
          {/* Full Name */}
          <div className="space-y-1.5">
            <Label htmlFor="full_name" className="text-sm font-medium">
              Full Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="full_name"
              {...register('full_name')}
              placeholder="Enter your full name"
              className="h-10 text-sm"
              aria-invalid={errors.full_name ? 'true' : 'false'}
            />
            {errors.full_name && (
              <p className="text-xs text-destructive">{errors.full_name.message}</p>
            )}
          </div>

          {/* Email */}
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-sm font-medium">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              {...register('email')}
              placeholder="your.email@example.com"
              className="h-10 text-sm"
              aria-invalid={errors.email ? 'true' : 'false'}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          {/* Phone */}
          <div className="space-y-1.5">
            <Label htmlFor="phone" className="text-sm font-medium">
              Phone Number <span className="text-destructive">*</span>
            </Label>
            <Controller control={control} name="phone" defaultValue="" render={({ field }) => (
              <PhoneInput {...field} id="phone" className="h-10 text-sm" aria-invalid={!!errors.phone} />
            )} />
            {errors.phone && (
              <p className="text-xs text-destructive">{errors.phone.message}</p>
            )}
          </div>

          {/* Date of Birth */}
          <div className="space-y-1.5">
            <Label htmlFor="birth_date" className="text-sm font-medium">
              Date of Birth {requirePatientDob ? <span className="text-destructive">*</span> : '(Optional)'}
            </Label>
            <Input
              id="birth_date"
              type="date"
              {...register('birth_date')}
              className="h-10 text-sm"
              aria-invalid={errors.birth_date ? 'true' : 'false'}
            />
            {errors.birth_date && (
              <p className="text-xs text-destructive">{errors.birth_date.message}</p>
            )}
          </div>

          {/* Gender */}
          <div className="space-y-1.5">
            <Label htmlFor="gender" className="text-sm font-medium">
              Gender <span className="text-destructive">*</span>
            </Label>
            <select
              id="gender"
              {...register('gender')}
              className="w-full h-10 px-3 text-sm rounded-md border border-input bg-background"
            >
              <option value="">Select gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
            {errors.gender && (
              <p className="text-xs text-destructive">{errors.gender.message}</p>
            )}
          </div>

          {/* Medical Conditions */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">
              Medical Conditions <span className="text-muted-foreground text-xs">(Optional)</span>
            </Label>
            <div className="grid grid-cols-2 gap-2">
              {COMMON_CONDITIONS.map((condition) => (
                <div key={condition} className="flex items-center space-x-2">
                  <Checkbox
                    id={condition}
                    checked={selectedConditions.includes(condition)}
                    onCheckedChange={() => toggleCondition(condition)}
                    className="h-4 w-4"
                  />
                  <Label
                    htmlFor={condition}
                    className="text-xs cursor-pointer select-none"
                  >
                    {condition}
                  </Label>
                </div>
              ))}
            </div>
            {selectedConditions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {selectedConditions.map((condition) => (
                  <span
                    key={condition}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-secondary text-secondary-foreground rounded-full text-xs"
                  >
                    {condition}
                    <button
                      type="button"
                      onClick={() => toggleCondition(condition)}
                      className="hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Allergies */}
          <div className="space-y-1.5 pb-2">
            <Label htmlFor="allergies" className="text-sm font-medium">
              Allergies <span className="text-muted-foreground text-xs">(Optional)</span>
            </Label>
            <Input
              id="allergies"
              {...register('allergies')}
              placeholder="List any allergies (comma separated)"
              className="h-10 text-sm"
            />
          </div>
          {clinicId && (
            <div className="pb-2">
              <ReferralFields clinicId={clinicId} value={referral} onChange={setReferral} />
            </div>
          )}
        </EnhancedCard>

        {/* Action Buttons - Sticky at bottom */}
        <div className="flex gap-3 pt-2 pb-safe">
          <EnhancedButton
            type="button"
            variant="outline"
            size="default"
            onClick={onCancel}
            className="flex-1 h-10"
          >
            Cancel
          </EnhancedButton>
          <EnhancedButton
            type="submit"
            size="default"
            disabled={isSubmitting || dobPolicyLoading || !!dobPolicyError}
            className="flex-1 h-10"
          >
            {isSubmitting ? 'Submitting...' : 'Continue'}
          </EnhancedButton>
        </div>
      </form>
    </div>
  );
};
