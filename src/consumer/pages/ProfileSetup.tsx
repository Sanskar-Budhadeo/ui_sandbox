import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from '../hooks/useAuth';
import { useUserProfile } from '@/hooks/useUserProfile';
import { composePatientFullName, splitPatientFullName } from '@/lib/patients/patientNameParts';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, Camera, CheckCircle, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

// Enhanced schema with proper validation
const profileSchema = z.object({
  first_name: z.string().min(1, "First name is required").max(50, "First name must be less than 50 characters"),
  middle_name: z.string().max(50, "Middle name must be less than 50 characters").optional().or(z.literal('')),
  last_name: z.string().min(1, "Last name is required").max(50, "Last name must be less than 50 characters"),
  full_name: z.string().optional(),
  gender: z.string().optional(),
  birth_date: z.string().optional().nullable(),
  medical_conditions: z.array(z.string()).default([]),
  allergies: z.array(z.string()).default([]),
  preferred_categories: z.array(z.string()).default([]),
  height: z.number().nullable().optional(),
  weight: z.number().nullable().optional(),
  phone: z.string()
    .min(10, "Phone number is required")
    .regex(
      /^(\+91[\-\s]?)?[0]?(91)?[6789]\d{9}$/,
      "Please enter a valid Indian mobile number (e.g., +91 9876543210 or 9876543210)"
    ),
  address_line1: z.string().optional(),
  address_line2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postal_code: z.string().optional(),
  country: z.string().default('India'),
});

type ProfileSetupValues = z.infer<typeof profileSchema>;

const ProfileSetup = () => {
  const { user, session, loading: authLoading } = useAuth();
  const { refetch: refetchProfile } = useUserProfile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [stepErrors, setStepErrors] = useState<Record<number, string[]>>({});
  
  const totalSteps = 4;

  // Extract first, optional middle, and last name from metadata
  const initialFullName = user?.user_metadata?.full_name || '';
  const parsedInitialName = splitPatientFullName(initialFullName);
  const initialFirstName = user?.user_metadata?.first_name || parsedInitialName.firstName;
  const initialMiddleName = user?.user_metadata?.middle_name || parsedInitialName.middleName;
  const initialLastName = user?.user_metadata?.last_name || parsedInitialName.lastName;

  // Form with correctly typed default values
  const form = useForm<ProfileSetupValues>({
    resolver: zodResolver(profileSchema),
    mode: "onChange", // Enable real-time validation
    defaultValues: {
      first_name: initialFirstName,
      middle_name: initialMiddleName,
      last_name: initialLastName,
      full_name: initialFullName,
      gender: '',
      birth_date: '',
      medical_conditions: [],
      allergies: [],
      preferred_categories: [],
      height: null,
      weight: null,
      phone: user?.phone || '',
      address_line1: '',
      address_line2: '',
      city: '',
      state: '',
      postal_code: '',
      country: 'India',
    },
  });

  // Authentication guard - redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      console.log("No user found, redirecting to login");
      navigate("/login");
    }
  }, [user, authLoading, navigate]);

  // Check if profile is already completed
  useEffect(() => {
    const checkExistingProfile = async () => {
      if (!user) return;
      
      try {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('profile_completed')
          .eq('id', user.id)
          .single();
        
        if (!error && profile?.profile_completed === true) {
          console.log('Profile already completed, redirecting to dashboard');
          navigate('/dashboard', { replace: true });
        }
      } catch (error) {
        console.error('Error checking existing profile:', error);
      }
    };

    checkExistingProfile();
  }, [user, navigate]);

  // Show loading screen while determining auth state
  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-br from-medicine-light via-white to-purple-50">
        <div className="flex-grow flex items-center justify-center p-4">
          <div className="text-center space-y-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-medicine-primary mx-auto"></div>
            <p className="text-gray-600">Setting up your profile...</p>
          </div>
        </div>
      </div>
    );
  }

  // Don't render anything if user is not authenticated (redirect will handle this)
  if (!user) {
    return null;
  }

  // Validation functions for each step
  const validateCurrentStep = async (): Promise<boolean> => {
    const values = form.getValues();
    const errors: string[] = [];

    switch (currentStep) {
      case 1:
        // Validate required fields for step 1
        if (!values.first_name || values.first_name.trim().length === 0) {
          errors.push("First name is required");
        }
        if (!values.last_name || values.last_name.trim().length === 0) {
          errors.push("Last name is required");
        }
        if (!values.phone) {
          errors.push("Phone number is required");
        } else if (!/^(\+91[\-\s]?)?[0]?(91)?[6789]\d{9}$/.test(values.phone)) {
          errors.push("Please enter a valid Indian mobile number");
        }
        break;
      case 2:
        // Address is optional - no validation required
        break;
      case 3:
        // Health profile is optional - no validation required
        break;
      case 4:
        // Interests are optional - no validation required
        break;
    }

    setStepErrors(prev => ({ ...prev, [currentStep]: errors }));
    return errors.length === 0;
  };

  const nextStep = async () => {
    const isValid = await validateCurrentStep();
    if (isValid && currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
      setStepErrors(prev => ({ ...prev, [currentStep]: [] }));
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      setStepErrors(prev => ({ ...prev, [currentStep]: [] }));
    }
  };

  // Check if current step is valid for UI feedback
  const isCurrentStepValid = () => {
    return !stepErrors[currentStep] || stepErrors[currentStep].length === 0;
  };

  // Validate all required fields before final submission
  const validateAllRequiredFields = async (): Promise<boolean> => {
    const values = form.getValues();
    const errors: string[] = [];

    // Validate step 1 required fields
    if (!values.first_name || values.first_name.trim().length === 0) {
      errors.push("First name is required");
    }
    if (!values.last_name || values.last_name.trim().length === 0) {
      errors.push("Last name is required");
    }
    if (!values.phone) {
      errors.push("Phone number is required");
    } else if (!/^(\+91[\-\s]?)?[0]?(91)?[6789]\d{9}$/.test(values.phone)) {
      errors.push("Please enter a valid Indian mobile number");
    }

    if (errors.length > 0) {
      toast({
        variant: "destructive",
        title: "Please complete required fields",
        description: errors.join(", "),
      });
      setCurrentStep(1); // Go back to first step if validation fails
      return false;
    }

    return true;
  };

  const onSubmit = async (values: ProfileSetupValues) => {
    try {
      setLoading(true);
      console.log('Starting profile submission with values:', values);
      
      // Validate all required fields first
      const allFieldsValid = await validateAllRequiredFields();
      if (!allFieldsValid) {
        setLoading(false);
        return;
      }
      
      if (!user) {
        throw new Error('User not authenticated');
      }
      
      const combinedFullName = composePatientFullName({
        firstName: values.first_name,
        middleName: values.middle_name,
        lastName: values.last_name,
      }) || values.full_name || '';

      // Update user metadata in auth first to preserve first_name / middle_name / last_name
      try {
        await supabase.auth.updateUser({
          data: {
            first_name: values.first_name?.trim() || null,
            middle_name: values.middle_name?.trim() || null,
            last_name: values.last_name?.trim() || null,
            full_name: combinedFullName,
          }
        });
      } catch (metaErr) {
        console.warn('Metadata update non-fatal error:', metaErr);
      }

      // Prepare the profile data with proper type conversions (omitting first_name/last_name from profiles table payload)
      const profileData: Record<string, any> = {
        id: user.id,
        full_name: combinedFullName,
        gender: values.gender || null,
        birth_date: values.birth_date || null,
        medical_conditions: values.medical_conditions || [],
        allergies: values.allergies || [],
        preferred_categories: values.preferred_categories || [],
        height: values.height || null,
        weight: values.weight || null,
        avatar_url: avatarUrl,
        profile_completed: true, // Explicitly set to true
        phone: values.phone,
        address_line1: values.address_line1 || null,
        address_line2: values.address_line2 || null,
        city: values.city || null,
        state: values.state || null,
        postal_code: values.postal_code || null,
        country: values.country || 'India',
        email: user.email || null,
        updated_at: new Date().toISOString(),
      };

      console.log('Prepared profile data:', profileData);

      // Use UPSERT to handle both INSERT and UPDATE cases
      let { error } = await supabase
        .from('profiles')
        .upsert(profileData as any, { 
          onConflict: 'id',
          ignoreDuplicates: false 
        });

      // Handle idx_profiles_identity_unique constraint conflict fallback
      if (error && (error.message?.includes('idx_profiles_identity_unique') || error.code === '23505')) {
        console.warn('Identity conflict detected, updating non-identity fields by user ID...');
        const { phone, full_name, birth_date, gender, ...nonIdentityData } = profileData;
        const fallbackRes = await supabase
          .from('profiles')
          .update(nonIdentityData as any)
          .eq('id', user.id);
        error = fallbackRes.error;
      }

      if (error) {
        console.error('Profile upsert error:', error);
        throw error;
      }

      console.log('✅ PROFILE SETUP: Profile successfully saved');

      // Invalidate and refetch user profile cache
      await queryClient.invalidateQueries({ queryKey: ['user-profile'] });
      await refetchProfile();
      
      console.log('✅ PROFILE SETUP: Profile cache invalidated and refetched');

      toast({
        title: "Profile Completed!",
        description: "Your profile has been set up successfully.",
        className: "bg-medicine-light border-medicine-primary",
      });
      
      // Navigate immediately - no setTimeout needed since we've updated the cache
      console.log('✅ PROFILE SETUP: Navigating to dashboard immediately');
      navigate('/dashboard', { replace: true });
      
    } catch (error: any) {
      console.error('Profile submission error:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to update profile. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      const file = event.target.files?.[0];
      if (!file || !user) return;
      
      setAvatarUploading(true);
      
      // Upload the avatar image
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}-${Math.random().toString(36).substring(2)}.${fileExt}`;
      const filePath = `avatars/${fileName}`;
      
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file);
        
      if (uploadError) throw uploadError;
      
      // Get the public URL for the avatar
      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);
        
      setAvatarUrl(publicUrl);
      
      toast({
        title: "Avatar Updated",
        description: "Your profile image has been uploaded.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Avatar Upload Failed",
        description: error.message,
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  const categories = [
    { id: 'medicine', label: 'Medicine Analysis' },
    { id: 'cosmetic', label: 'Cosmetic Analysis' },
    { id: 'skin', label: 'Skin Analysis' },
    { id: 'hair', label: 'Hair Analysis' },
  ];
  
  // Determine which step to render
  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h3 className="text-xl font-semibold">Personal Information</h3>
              <p className="text-sm text-gray-500">Required information to get started</p>
              <div className="flex items-center justify-center gap-1 mt-2">
                <span className="text-red-500">*</span>
                <span className="text-xs text-gray-400">Required fields</span>
              </div>
            </div>
            
            <div className="flex justify-center mb-8">
              <div className="relative">
                <Avatar className="h-24 w-24 border-2 border-medicine-primary/20">
                  <AvatarImage src={avatarUrl || ''} />
                  <AvatarFallback className="bg-medicine-light text-medicine-primary text-xl">
                    {form.watch('first_name')?.charAt(0) || form.watch('full_name')?.charAt(0) || user?.email?.charAt(0) || 'U'}
                  </AvatarFallback>
                </Avatar>
                <label htmlFor="avatar-upload" className="absolute -bottom-2 -right-2 bg-medicine-primary text-white p-1 rounded-full cursor-pointer hover:bg-medicine-primary/80">
                  <Camera size={16} />
                  <input 
                    type="file" 
                    id="avatar-upload" 
                    className="hidden" 
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    disabled={avatarUploading}
                  />
                </label>
                {avatarUploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-full">
                    <Loader2 className="h-5 w-5 animate-spin text-white" />
                  </div>
                )}
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="first_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1">
                      First Name
                      <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="John" autoComplete="given-name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="middle_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Middle Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Optional" autoComplete="additional-name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="last_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1">
                      Last Name
                      <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="Doe" autoComplete="family-name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-1">
                    Phone Number
                    <span className="text-red-500">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input 
                      type="tel" 
                      autoComplete="tel"
                      placeholder="+91 98765 43210 or 9876543210" 
                      {...field} 
                    />
                  </FormControl>
                  <p className="text-xs text-gray-500 mt-1">
                    Enter a valid Indian mobile number (10 digits starting with 6-9)
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Gender (Optional)</FormLabel>
                    <Select 
                      onValueChange={field.onChange} 
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select gender" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="non-binary">Non-binary</SelectItem>
                        <SelectItem value="prefer-not-to-say">Prefer not to say</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="birth_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date of Birth (Optional)</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Display step validation errors */}
            {stepErrors[1] && stepErrors[1].length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-red-500" />
                  <span className="text-sm font-medium text-red-700">Please fix the following:</span>
                </div>
                <ul className="mt-2 text-sm text-red-600 list-disc list-inside">
                  {stepErrors[1].map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        );
        
      case 2:
        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h3 className="text-xl font-semibold">Address Information</h3>
              <p className="text-sm text-gray-500">Optional - for subscription purchases as per Indian regulations</p>
              <p className="text-xs text-green-600 mt-1">You can skip this section and add it later</p>
            </div>
            
            <FormField
              control={form.control}
              name="address_line1"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address Line 1 (Optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="Street address, building name" autoComplete="address-line1" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="address_line2"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address Line 2 (Optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="Apartment, suite, floor" autoComplete="address-line2" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="city"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>City (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Mumbai" autoComplete="address-level2" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="state"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>State (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Maharashtra" autoComplete="address-level1" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="postal_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Postal Code (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="400001" autoComplete="postal-code" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="country"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Country</FormLabel>
                    <FormControl>
                      <Input placeholder="India" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>
        );
        
      case 3:
        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h3 className="text-xl font-semibold">Health Information</h3>
              <p className="text-sm text-gray-500">Optional - helps us personalize your results</p>
              <p className="text-xs text-green-600 mt-1">You can skip this section and add it later</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="height"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Height (cm) - Optional</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        step="0.1" 
                        placeholder="175.5" 
                        value={field.value || ''}
                        onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="weight"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Weight (kg) - Optional</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        step="0.1" 
                        placeholder="70.5" 
                        value={field.value || ''}
                        onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            
            <div className="space-y-4">
              <div>
                <FormLabel>Medical Conditions (Optional)</FormLabel>
                <Input 
                  placeholder="Press Enter to add medical conditions..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        const current = form.getValues('medical_conditions');
                        form.setValue('medical_conditions', [...current, value]);
                        e.currentTarget.value = '';
                      }
                    }
                  }}
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {form.watch('medical_conditions').map((condition, index) => (
                    <span 
                      key={index}
                      className="bg-medicine-light text-medicine-primary px-2 py-1 rounded text-sm cursor-pointer"
                      onClick={() => {
                        const current = form.getValues('medical_conditions');
                        form.setValue('medical_conditions', current.filter((_, i) => i !== index));
                      }}
                    >
                      {condition} ×
                    </span>
                  ))}
                </div>
              </div>
              
              <div>
                <FormLabel>Allergies (Optional)</FormLabel>
                <Input 
                  placeholder="Press Enter to add allergies..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        const current = form.getValues('allergies');
                        form.setValue('allergies', [...current, value]);
                        e.currentTarget.value = '';
                      }
                    }
                  }}
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {form.watch('allergies').map((allergy, index) => (
                    <span 
                      key={index}
                      className="bg-medicine-light text-medicine-primary px-2 py-1 rounded text-sm cursor-pointer"
                      onClick={() => {
                        const current = form.getValues('allergies');
                        form.setValue('allergies', current.filter((_, i) => i !== index));
                      }}
                    >
                      {allergy} ×
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
        
      case 4:
        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h3 className="text-xl font-semibold">Preferences</h3>
              <p className="text-sm text-gray-500">Optional - select categories you're interested in</p>
              <p className="text-xs text-green-600 mt-1">You can skip this and explore all features later</p>
            </div>
            
            <div className="space-y-4">
              {categories.map((category) => (
                <div key={category.id} className="flex items-center space-x-2">
                  <Checkbox 
                    id={`category-${category.id}`}
                    checked={form.watch('preferred_categories').includes(category.id)}
                    onCheckedChange={(checked) => {
                      const currentCategories = form.watch('preferred_categories');
                      if (checked) {
                        form.setValue('preferred_categories', [...currentCategories, category.id]);
                      } else {
                        form.setValue('preferred_categories', currentCategories.filter(c => c !== category.id));
                      }
                    }}
                    className={
                      category.id === 'medicine' ? 'border-medicine-primary data-[state=checked]:bg-medicine-primary' :
                      category.id === 'cosmetic' ? 'border-cosmetic-primary data-[state=checked]:bg-cosmetic-primary' :
                      category.id === 'skin' ? 'border-skin-primary data-[state=checked]:bg-skin-primary' :
                      'border-hair-primary data-[state=checked]:bg-hair-primary'
                    }
                  />
                  <label 
                    htmlFor={`category-${category.id}`}
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    {category.label}
                  </label>
                </div>
              ))}
            </div>
            
            <div className="mt-8 pt-4 border-t">
              <p className="text-sm text-gray-500">
                By completing your profile, you're helping us provide the most accurate and personalized analysis for your needs.
              </p>
            </div>
          </div>
        );
      
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-medicine-light via-white to-purple-50">
      <div className="flex-grow flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <Card className="border border-medicine-primary/20 shadow-lg">
            <CardHeader className="pb-4">
              <CardTitle className="text-2xl text-center">Complete Your Profile</CardTitle>
            </CardHeader>
            
            <div className="px-6 py-2">
              <div className="flex items-center justify-between mb-4">
                {Array.from({ length: totalSteps }).map((_, index) => (
                  <div key={index} className="flex items-center">
                    <div className="flex flex-col items-center">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        index + 1 === currentStep 
                          ? 'bg-medicine-primary text-white' 
                          : index + 1 < currentStep 
                            ? 'bg-green-500 text-white'
                            : 'bg-gray-200 text-gray-500'
                      }`}>
                        {index + 1 < currentStep ? <CheckCircle size={16} /> : index + 1}
                      </div>
                      <span className="text-xs mt-1">{
                        index === 0 ? 'Personal' :
                        index === 1 ? 'Address' :
                        index === 2 ? 'Health' :
                        'Interests'
                      }</span>
                    </div>
                    {index < totalSteps - 1 && (
                      <div className={`flex-1 h-0.5 mx-2 ${
                        index + 1 < currentStep ? 'bg-green-500' : 'bg-gray-200'
                      }`} />
                    )}
                  </div>
                ))}
              </div>
              
              <Separator className="mb-6" />
              
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  {renderStep()}
                  
                  <div className="flex justify-between mt-8">
                    {currentStep > 1 && (
                      <Button 
                        type="button" 
                        variant="outline" 
                        onClick={prevStep}
                      >
                        Back
                      </Button>
                    )}
                    <div className="flex-1" />
                    {currentStep < totalSteps ? (
                      <Button 
                        type="button" 
                        onClick={nextStep}
                      >
                        Next
                      </Button>
                    ) : (
                      <Button 
                        type="submit" 
                        disabled={loading}
                      >
                        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Complete Profile
                      </Button>
                    )}
                  </div>
                </form>
              </Form>
            </div>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default ProfileSetup;
