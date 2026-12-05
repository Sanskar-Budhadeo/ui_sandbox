import { useState, useEffect, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { CheckCircle, ClipboardList, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';

interface TemplateField {
  key: string;
  label: string;
  type: string;
  enabled: boolean;
  required: boolean;
  options?: string[];
}

export default function PublicEnquiryForm() {
  const { templateId } = useParams<{ templateId: string }>();
  const [searchParams] = useSearchParams();
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [otherService, setOtherService] = useState<string>('');

  // Capture UTM parameters from URL
  const utmParams = useMemo(() => ({
    utm_source: searchParams.get('utm_source') || null,
    utm_medium: searchParams.get('utm_medium') || null,
    utm_campaign: searchParams.get('utm_campaign') || null,
    utm_term: searchParams.get('utm_term') || null,
  }), [searchParams]);

  const [loadingTimedOut, setLoadingTimedOut] = useState(false);

  const { data: template, isLoading, error } = useQuery({
    queryKey: ['public-enquiry-template', templateId],
    queryFn: async () => {
      if (!templateId) throw new Error('No template ID');
      const { data, error } = await supabase
        .from('enquiry_form_templates')
        .select('*, clinics(clinic_name, clinic_logo_url), clinic_branches(branch_name)')
        .eq('id', templateId)
        .eq('is_active', true)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!templateId,
    retry: 2,
    staleTime: 30000,
    networkMode: 'always',
  });

  useEffect(() => {
    if (isLoading) {
      const timer = setTimeout(() => setLoadingTimedOut(true), 5000);
      return () => clearTimeout(timer);
    }
  }, [isLoading]);

  const enabledFields: TemplateField[] = useMemo(() => {
    if (!template) return [];
    const fields = Array.isArray(template.fields)
      ? (template.fields as unknown as TemplateField[]).filter(f => f.enabled)
      : [];
    // Ensure date_of_birth is always available in walk-in enquiry form (Sr. 17)
    if (!fields.some(f => f.key === 'date_of_birth')) {
      const genderIdx = fields.findIndex(f => f.key === 'gender');
      const dobField: TemplateField = {
        key: 'date_of_birth',
        label: 'Date of Birth',
        type: 'date',
        enabled: true,
        required: false,
      };
      if (genderIdx >= 0) {
        fields.splice(genderIdx + 1, 0, dobField);
      } else {
        fields.push(dobField);
      }
    }
    return fields;
  }, [template]);

  const clinicName = (template as any)?.clinics?.clinic_name || 'Clinic';
  const clinicLogo = (template as any)?.clinics?.clinic_logo_url;
  const branchName = (template as any)?.clinic_branches?.branch_name;

  const handleInputChange = (key: string, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const toggleService = (service: string) => {
    setSelectedServices(prev =>
      prev.includes(service) ? prev.filter(s => s !== service) : [...prev, service]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate required fields
    for (const field of enabledFields) {
      if (field.required) {
        if (field.key === 'interested_services') {
          if (selectedServices.length === 0) {
            toast.error(`${field.label} is required`);
            return;
          }
        } else if (!formData[field.key]?.trim()) {
          toast.error(`${field.label} is required`);
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('patient_enquiries').insert({
        clinic_id: template!.clinic_id,
        branch_id: template!.branch_id || null,
        form_template_id: template!.id,
        full_name: formData.full_name || '',
        phone: formData.phone || '',
        email: formData.email || null,
        gender: formData.gender || null,
        date_of_birth: formData.date_of_birth || null,
        purpose: formData.purpose || null,
        interested_services: (() => {
          const arr = [...selectedServices];
          if (otherService.trim()) arr.push(`Other: ${otherService.trim()}`);
          return arr.length > 0 ? arr : null;
        })(),
        notes: formData.notes || null,
        source: utmParams.utm_source ? `qr_code (${utmParams.utm_source})` : 'qr_code',
        status: 'new',
        utm_source: utmParams.utm_source,
        utm_medium: utmParams.utm_medium,
        utm_campaign: utmParams.utm_campaign,
        utm_term: utmParams.utm_term,
      });
      if (error) throw error;
      setSubmitted(true);
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading && !loadingTimedOut) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !template) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="py-12">
            <ClipboardList className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-lg font-semibold mb-2">Form Not Available</h2>
            <p className="text-muted-foreground">This enquiry form is no longer active or doesn't exist.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="py-12">
            {clinicLogo && (
              <img src={clinicLogo} alt={clinicName} className="h-10 w-auto mx-auto mb-3 object-contain" />
            )}
            <CheckCircle className="h-16 w-16 text-scoring-excellent mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Thank You!</h2>
            <p className="text-muted-foreground">Your enquiry has been submitted successfully. Our team will get back to you soon.</p>
          </CardContent>
          {/* Powered by Medikno */}
          <div className="pb-4 flex items-center justify-center gap-2">
            <span className="text-xs text-muted-foreground">Powered by</span>
            <img 
              src={MEDIKNO_LOGO_URL}
              alt="Medikno" 
              className="h-5 w-5 object-contain" 
            />
            <span className="text-xs font-semibold text-foreground">Medikno</span>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-start justify-center p-4 pt-8">
      <Card className="max-w-lg w-full">
        <CardHeader className="text-center">
          {clinicLogo && (
            <img src={clinicLogo} alt={clinicName} className="h-14 w-auto mx-auto mb-2 object-contain" />
          )}
          <CardTitle className="text-xl">{clinicName}</CardTitle>
          {branchName && (
            <p className="text-sm text-muted-foreground -mt-1">{branchName}</p>
          )}
          <CardDescription>{template.template_name}</CardDescription>
          {template.description && (
            <p className="text-sm text-muted-foreground mt-1">{template.description}</p>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {enabledFields.map((field) => (
              <div key={field.key}>
                <Label>
                  {field.label}
                  {field.required && <span className="text-destructive ml-1">*</span>}
                </Label>

                {field.type === 'text' || field.type === 'email' ? (
                  <Input
                    type={field.type}
                    value={formData[field.key] || ''}
                    onChange={(e) => handleInputChange(field.key, e.target.value)}
                    placeholder={field.label}
                    required={field.required}
                  />
                ) : field.type === 'date' ? (
                  <Input
                    type="date"
                    value={formData[field.key] || ''}
                    onChange={(e) => handleInputChange(field.key, e.target.value)}
                    required={field.required}
                  />
                ) : field.type === 'select' ? (
                  <Select
                    value={formData[field.key] || ''}
                    onValueChange={(val) => handleInputChange(field.key, val)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={`Select ${field.label}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {(field.options || []).map((opt) => (
                        <SelectItem key={opt} value={opt} className="capitalize">{opt}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : field.type === 'multi-select' && field.key === 'interested_services' ? (
                  <div className="space-y-2 border rounded-lg p-3 mt-1">
                    {(template.interested_services_options || []).map((svc: string) => (
                      <div key={svc} className="flex items-center gap-2">
                        <Checkbox
                          checked={selectedServices.includes(svc)}
                          onCheckedChange={() => toggleService(svc)}
                        />
                        <span className="text-sm">{svc}</span>
                      </div>
                    ))}
                    {(!template.interested_services_options || template.interested_services_options.length === 0) && (
                      <p className="text-xs text-muted-foreground">No services configured</p>
                    )}
                    <div className="pt-2 border-t border-border/40">
                      <Label className="text-xs text-muted-foreground">Other (not listed)</Label>
                      <Input
                        value={otherService}
                        onChange={(e) => setOtherService(e.target.value)}
                        placeholder="Specify another service…"
                        className="mt-1"
                      />
                    </div>
                  </div>
                ) : field.type === 'textarea' ? (
                  <Textarea
                    value={formData[field.key] || ''}
                    onChange={(e) => handleInputChange(field.key, e.target.value)}
                    placeholder={field.label}
                  />
                ) : null}
              </div>
            ))}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Submitting...
                </>
              ) : (
                'Submit Enquiry'
              )}
            </Button>
          </form>
        </CardContent>
        {/* Powered by Medikno */}
        <div className="pb-4 flex items-center justify-center gap-2 border-t border-border/50 pt-4 mx-4">
          <span className="text-xs text-muted-foreground">Powered by</span>
          <img 
            src={MEDIKNO_LOGO_URL} 
            alt="Medikno" 
            className="h-5 w-5 object-contain" 
          />
          <span className="text-xs font-semibold text-foreground">Medikno</span>
        </div>
      </Card>
    </div>
  );
}
