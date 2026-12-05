import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { X, Loader2, UserCheck, User, Stethoscope, Plus } from 'lucide-react';
import { normalizePhone, validatePhone, sanitizePhoneInput } from '@/lib/phone';
import { PhoneInput } from '@/components/ui/phone-input';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';
import { patientEditError } from '@/lib/patients/patientEditValidation';
import { composePatientFullName, splitPatientFullName } from '@/lib/patients/patientNameParts';

interface EditPatientDialogProps {
  patientId: string;
  clinicId?: string | null;
  initialData: {
    full_name: string;
    email: string | null;
    phone: string | null;
    birth_date: string | null;
    gender: string | null;
    medical_conditions: string[] | null;
    allergies: string[] | null;
  };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPatientUpdated: () => void;
}

export const EditPatientDialog: React.FC<EditPatientDialogProps> = ({ 
  patientId, 
  clinicId,
  initialData, 
  open, 
  onOpenChange,
  onPatientUpdated 
}) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState(() => {
    const parts = splitPatientFullName(initialData.full_name);
    return {
      ...parts,
      patientName: composePatientFullName(parts) || initialData.full_name || '',
      patientEmail: patientContactEmail(initialData.email),
      phone: normalizePhone(initialData.phone),
      birthDate: initialData.birth_date || '',
      gender: initialData.gender || '',
      medicalConditions: initialData.medical_conditions || [],
      allergies: initialData.allergies || [],
    };
  });
  const [newCondition, setNewCondition] = useState('');
  const [newAllergy, setNewAllergy] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const { toast } = useToast();

  // Reset form when dialog opens with new data
  const initKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const key = open ? patientId : null;
    if (key === initKeyRef.current) return; // never reset while typing
    initKeyRef.current = key;
    if (open) {
      const parts = splitPatientFullName(initialData.full_name);
      setFormData({
        ...parts,
        patientName: composePatientFullName(parts) || initialData.full_name || '',
        patientEmail: patientContactEmail(initialData.email),
        phone: normalizePhone(initialData.phone),
        birthDate: initialData.birth_date || '',
        gender: initialData.gender || '',
        medicalConditions: initialData.medical_conditions || [],
        allergies: initialData.allergies || []
      });
      setPhoneTouched(false);
    }
  }, [open, patientId, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const validationError = patientEditError(formData.patientName, formData.phone, formData.patientEmail);
    if (!clinicId || validationError) {
      toast({ title: 'Cannot save patient', description: validationError || 'Select the current clinic before editing.', variant: 'destructive' });
      return;
    }
    
    const normalizedPhone = normalizePhone(formData.phone);

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('update_clinic_patient_profile', {
        p_clinic_id: clinicId,
        p_patient_id: patientId,
        p_changes: {
          full_name: formData.patientName,
          email: formData.patientEmail || null,
          phone: normalizedPhone || null,
          birth_date: formData.birthDate || null,
          gender: formData.gender || null,
          medical_conditions: formData.medicalConditions,
          allergies: formData.allergies,
        },
      });

      if (error) throw error;
      if (!data || typeof data !== 'object' || !('id' in data)) throw new Error('Patient update was not confirmed');

      toast({
        title: "✅ Success",
        description: `${formData.patientName}'s information has been updated successfully.`,
      });

      onOpenChange(false);
      onPatientUpdated();
    } catch (error) {
      console.error('Error updating patient:', error);
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('PHONE_CONFLICT')) {
        toast({
          title: "Duplicate patient detected",
          description: "This phone change would collide with another patient with the same name, DOB and gender. The conflict has been queued for admin review (Merge Patients → Phone Conflicts).",
          variant: "destructive",
        });
      } else {
        toast({
          title: "❌ Error",
          description: msg || "Failed to update patient. Please try again.",
          variant: "destructive"
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const addCondition = () => {
    if (newCondition.trim() && !formData.medicalConditions.includes(newCondition.trim())) {
      setFormData(prev => ({
        ...prev,
        medicalConditions: [...prev.medicalConditions, newCondition.trim()]
      }));
      setNewCondition('');
    }
  };

  const removeCondition = (condition: string) => {
    setFormData(prev => ({
      ...prev,
      medicalConditions: prev.medicalConditions.filter(c => c !== condition)
    }));
  };

  const addAllergy = () => {
    if (newAllergy.trim() && !formData.allergies.includes(newAllergy.trim())) {
      setFormData(prev => ({
        ...prev,
        allergies: [...prev.allergies, newAllergy.trim()]
      }));
      setNewAllergy('');
    }
  };

  const removeAllergy = (allergy: string) => {
    setFormData(prev => ({
      ...prev,
      allergies: prev.allergies.filter(a => a !== allergy)
    }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-[560px] max-h-[85vh] overflow-hidden flex flex-col z-toast"
        overlayClassName="z-toast"
        onPointerDownOutside={(e) => e.stopPropagation()}
        onInteractOutside={(e) => e.stopPropagation()}
      >
        <DialogHeader className="pb-2 space-y-1">
          <DialogTitle className="flex items-center gap-2 text-base">
            <UserCheck className="w-4 h-4 text-primary" />
            Edit Patient Information
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Patient profile contact details are shared across their linked clinics.
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-y-auto flex-1 min-h-0 px-1 -mx-1">
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Basic Information Section */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="p-0.5 bg-primary/10 rounded">
                  <User className="w-3 h-3 text-primary" />
                </div>
                <h3 className="text-xs font-semibold text-foreground">Basic Information</h3>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="space-y-1 min-w-0">
                    <Label htmlFor="edit-firstName" className="text-xs font-medium">
                      First Name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="edit-firstName"
                      value={formData.firstName}
                      onChange={(e) => {
                        const firstName = e.target.value;
                        setFormData(prev => ({
                          ...prev,
                          firstName,
                          patientName: composePatientFullName({
                            firstName,
                            middleName: prev.middleName,
                            lastName: prev.lastName,
                          }),
                        }));
                      }}
                      placeholder="First name"
                      className="h-8 text-xs"
                      autoComplete="given-name"
                      required
                    />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <Label htmlFor="edit-middleName" className="text-xs font-medium">
                      Middle Name
                    </Label>
                    <Input
                      id="edit-middleName"
                      value={formData.middleName}
                      onChange={(e) => {
                        const middleName = e.target.value;
                        setFormData(prev => ({
                          ...prev,
                          middleName,
                          patientName: composePatientFullName({
                            firstName: prev.firstName,
                            middleName,
                            lastName: prev.lastName,
                          }),
                        }));
                      }}
                      placeholder="Optional"
                      className="h-8 text-xs"
                      autoComplete="additional-name"
                    />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <Label htmlFor="edit-lastName" className="text-xs font-medium">
                      Last Name
                    </Label>
                    <Input
                      id="edit-lastName"
                      value={formData.lastName}
                      onChange={(e) => {
                        const lastName = e.target.value;
                        setFormData(prev => ({
                          ...prev,
                          lastName,
                          patientName: composePatientFullName({
                            firstName: prev.firstName,
                            middleName: prev.middleName,
                            lastName,
                          }),
                        }));
                      }}
                      placeholder="Last name"
                      className="h-8 text-xs"
                      autoComplete="family-name"
                    />
                  </div>
                </div>
              
                <div className="space-y-1 min-w-0">
                  <Label htmlFor="patientEmail" className="text-xs font-medium">
                    Email
                  </Label>
                  <Input
                    id="patientEmail"
                    type="email"
                    value={formData.patientEmail}
                    onChange={(e) => setFormData(prev => ({ ...prev, patientEmail: e.target.value }))}
                    placeholder="Email address"
                    className="h-8 text-xs"
                  />
                </div>
                
                <div className="space-y-1 min-w-0">
                  <Label htmlFor="phone" className="text-xs font-medium">
                    Phone
                  </Label>
                  <div>
                    <PhoneInput
                      id="phone"
                      value={formData.phone}
                      onChange={(value) => setFormData(prev => ({ ...prev, phone: value }))}
                      onBlur={() => setPhoneTouched(true)}
                      placeholder="9876543210"
                      className="h-8 text-xs"
                    />
                  </div>
                  {phoneTouched && formData.phone && !validatePhone(formData.phone).valid && (
                    <p className="text-[10px] text-destructive">{validatePhone(formData.phone).error}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="gender" className="text-xs font-medium">
                    Gender <span className="text-destructive">*</span>
                  </Label>
                  <select
                    id="gender"
                    value={formData.gender}
                    onChange={(e) => setFormData(prev => ({ ...prev, gender: e.target.value }))}
                    className="w-full h-8 px-2 rounded-md border border-input bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  >
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                
                <div className="space-y-1">
                  <Label htmlFor="birthDate" className="text-xs font-medium">Birth Date</Label>
                  <Input
                    id="birthDate"
                    type="date"
                    value={formData.birthDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, birthDate: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Medical History Section */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="p-0.5 bg-category-medicine/10 rounded">
                  <Stethoscope className="w-3 h-3 text-category-medicine" />
                </div>
                <h3 className="text-xs font-semibold text-foreground">Medical History</h3>
              </div>

              {/* Medical Conditions */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Medical Conditions</Label>
                <div className="flex gap-1.5">
                  <Input
                    value={newCondition}
                    onChange={(e) => setNewCondition(e.target.value)}
                    placeholder="Add condition"
                    className="h-7 text-xs"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        addCondition();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      addCondition();
                    }}
                    className="h-7 px-2"
                  >
                    <Plus className="w-3 h-3" />
                  </Button>
                </div>
                {formData.medicalConditions.length > 0 && (
                  <div className="flex flex-wrap gap-1 p-1.5 bg-muted/30 rounded">
                    {formData.medicalConditions.map((condition) => (
                      <Badge key={condition} variant="secondary" className="flex items-center gap-0.5 px-1.5 py-0 text-[10px] h-5">
                        {condition}
                        <X 
                          className="w-2.5 h-2.5 cursor-pointer hover:text-destructive" 
                          onClick={() => removeCondition(condition)}
                        />
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Allergies */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Allergies</Label>
                <div className="flex gap-1.5">
                  <Input
                    value={newAllergy}
                    onChange={(e) => setNewAllergy(e.target.value)}
                    placeholder="Add allergy"
                    className="h-7 text-xs"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        addAllergy();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      addAllergy();
                    }}
                    className="h-7 px-2"
                  >
                    <Plus className="w-3 h-3" />
                  </Button>
                </div>
                {formData.allergies.length > 0 && (
                  <div className="flex flex-wrap gap-1 p-1.5 bg-destructive/5 rounded border border-destructive/20">
                    {formData.allergies.map((allergy) => (
                      <Badge key={allergy} variant="destructive" className="flex items-center gap-0.5 px-1.5 py-0 text-[10px] h-5">
                        {allergy}
                        <X 
                          className="w-2.5 h-2.5 cursor-pointer hover:text-destructive-foreground" 
                          onClick={() => removeAllergy(allergy)}
                        />
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>

        {/* Fixed Footer with Action Buttons */}
        <div className="flex justify-end gap-2 pt-2 border-t bg-background">
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-7 text-xs"
          >
            Cancel
          </Button>
          <Button 
            size="sm"
            onClick={handleSubmit}
            disabled={loading || !formData.patientName || (!formData.patientEmail && !formData.phone)}
            className="bg-primary hover:bg-primary/90 h-7 text-xs"
          >
            {loading ? (
              <>
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <UserCheck className="w-3 h-3 mr-1" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
