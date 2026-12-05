import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, CheckCircle2, ClipboardList, Heart, AlertTriangle } from 'lucide-react';
import { SignaturePad } from '@/components/signature/SignaturePad';
import { TemplateIntakeForm, type IntakeSection, type IntakeAnswers } from '@/components/intake/TemplateIntakeForm';
import { toast } from 'sonner';
import { ClinicFormHeader, type FormBranding } from '@/components/intake/ClinicFormHeader';
import { legacyClinicFormUrl } from '@/lib/publicFormRecovery';

const CHRONIC_CONDITIONS = [
  { id: 'diabetes', label: 'Diabetes' },
  { id: 'hypertension', label: 'Hypertension' },
  { id: 'thyroid', label: 'Thyroid Disorder' },
  { id: 'asthma', label: 'Asthma' },
  { id: 'none', label: 'None' },
];

interface QuestionnaireResponses {
  chief_complaint: string;
  duration: string;
  current_medications: string;
  known_allergies: string;
  chronic_conditions: string[];
  previous_treatments: string;
  family_history_yes: boolean;
  family_history_details: string;
  smoking: string;
  alcohol: string;
  diet_type: string;
  additional_notes: string;
}

const defaultResponses: QuestionnaireResponses = {
  chief_complaint: '',
  duration: '',
  current_medications: '',
  known_allergies: '',
  chronic_conditions: [],
  previous_treatments: '',
  family_history_yes: false,
  family_history_details: '',
  smoking: '',
  alcohol: '',
  diet_type: '',
  additional_notes: '',
};

const PreVisitQuestionnaire = ({ previewBranding }: { previewBranding?: FormBranding } = {}) => {
  const { token } = useParams<{ token: string }>();
  const recoveryUrl = legacyClinicFormUrl(window.location.origin, 'questionnaire', token);
  const [loading, setLoading] = useState(!previewBranding);
  const [branding, setBranding] = useState<FormBranding | undefined>(previewBranding);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [responses, setResponses] = useState<QuestionnaireResponses>(defaultResponses);
  const [signatureRequired, setSignatureRequired] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [template, setTemplate] = useState<{ name: string; sections: IntakeSection[] } | null>(null);

  useEffect(() => {
    if (token && !previewBranding) fetchQuestionnaire();
  }, [token, previewBranding]);

  const fetchQuestionnaire = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('public-intake', { body: { action: 'load', token } });

      if (error || !data) {
        setNotFound(true);
        return;
      }

      const templateSections = data.template?.sections;
      const hasDeclSignature = Array.isArray(templateSections) && templateSections.some((s: any) => (s.is_declaration || s.declaration_text) && s.signature_required);
      setSignatureRequired(data.signature_required === true || hasDeclSignature);
      setBranding(data.branding);
      if (data.template?.sections?.length) setTemplate(data.template);

      if (data.status === 'submitted') {
        setSubmitted(true);
        return;
      }

      // Pre-fill if responses exist
      if (data.responses && typeof data.responses === 'object') {
        setResponses({ ...defaultResponses, ...(data.responses as any) });
      }
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (override?: { answers: IntakeAnswers; signature: string | null }) => {
    if (previewBranding) { toast.info('Preview only — nothing was saved'); return; }
    if (!override && !responses.chief_complaint.trim()) return;
    
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke('public-intake', {
        body: { action: 'submit', token, responses: override ? override.answers : responses, signature_data: override ? override.signature : signature },
      });

      if (error) throw error;

      if (data?.summary_pending) toast.info('Form saved. AI summary is temporarily unavailable.');

      setSubmitted(true);
    } catch (err: any) {
      console.error('Submit error:', err);
      toast.error('Could not submit your form. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateField = <K extends keyof QuestionnaireResponses>(
    key: K,
    value: QuestionnaireResponses[K]
  ) => {
    setResponses(prev => ({ ...prev, [key]: value }));
  };

  const toggleCondition = (conditionId: string) => {
    setResponses(prev => {
      if (conditionId === 'none') {
        return { ...prev, chronic_conditions: ['none'] };
      }
      const filtered = prev.chronic_conditions.filter(c => c !== 'none');
      return {
        ...prev,
        chronic_conditions: filtered.includes(conditionId)
          ? filtered.filter(c => c !== conditionId)
          : [...filtered, conditionId],
      };
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="pt-8 pb-6">
            <AlertTriangle className="h-12 w-12 text-scoring-average mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Questionnaire Not Found</h2>
            <p className="text-muted-foreground">This link may have expired or is invalid.</p>
            {recoveryUrl && <Button asChild className="mt-4"><a href={recoveryUrl} referrerPolicy="no-referrer">Open clinic form</a></Button>}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="pt-8 pb-6">
            <CheckCircle2 className="h-12 w-12 text-scoring-excellent mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Thank You!</h2>
            <p className="text-muted-foreground">
              Your medical history has been submitted. Your doctor will review it before your appointment.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (template) {
    return <TemplateIntakeForm branding={branding} name={template.name} sections={template.sections} signatureRequired={signatureRequired} submitting={submitting} onSubmit={(answers, sig) => handleSubmit({ answers, signature: sig })} />;
  }

  return (
    <div className="min-h-screen bg-background">
      <ClinicFormHeader branding={branding} />
      {/* Header */}
      <div className="bg-primary text-primary-foreground py-6 px-4">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center gap-3 mb-2">
            <ClipboardList className="h-6 w-6" />
            <h1 className="text-xl font-bold">Pre-Visit Questionnaire</h1>
          </div>
          <p className="text-sm opacity-90">
            Please fill in your medical history to help your doctor prepare for your visit.
          </p>
        </div>
      </div>

      <div className="max-w-lg mx-auto p-4 space-y-6 pb-8">
        {/* 1. Chief Complaint */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Badge className="bg-primary text-primary-foreground">1</Badge>
              Chief Complaint *
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={responses.chief_complaint}
              onChange={e => updateField('chief_complaint', e.target.value)}
              placeholder="What is your main reason for visiting?"
              className="min-h-[80px]"
            />
          </CardContent>
        </Card>

        {/* 2. Duration */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Badge className="bg-primary text-primary-foreground">2</Badge>
              How long have you had this concern?
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={responses.duration} onValueChange={v => updateField('duration', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select duration" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="few_days">A few days</SelectItem>
                <SelectItem value="1_2_weeks">1-2 weeks</SelectItem>
                <SelectItem value="1_month">About a month</SelectItem>
                <SelectItem value="2_6_months">2-6 months</SelectItem>
                <SelectItem value="6_12_months">6-12 months</SelectItem>
                <SelectItem value="over_1_year">Over 1 year</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* 3. Current Medications */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Badge className="bg-primary text-primary-foreground">3</Badge>
              Current Medications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={responses.current_medications}
              onChange={e => updateField('current_medications', e.target.value)}
              placeholder="List any medications you are currently taking (optional)"
            />
          </CardContent>
        </Card>

        {/* 4. Allergies */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Badge className="bg-primary text-primary-foreground">4</Badge>
              Known Allergies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={responses.known_allergies}
              onChange={e => updateField('known_allergies', e.target.value)}
              placeholder="Any drug, food, or environmental allergies? (optional)"
            />
          </CardContent>
        </Card>

        {/* 5. Chronic Conditions */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Badge className="bg-primary text-primary-foreground">5</Badge>
              Chronic Conditions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {CHRONIC_CONDITIONS.map(condition => (
              <div key={condition.id} className="flex items-center gap-3">
                <Checkbox
                  checked={responses.chronic_conditions.includes(condition.id)}
                  onCheckedChange={() => toggleCondition(condition.id)}
                />
                <Label className="text-sm cursor-pointer">{condition.label}</Label>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* 6. Previous Treatments */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Badge className="bg-primary text-primary-foreground">6</Badge>
              Previous Treatments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={responses.previous_treatments}
              onChange={e => updateField('previous_treatments', e.target.value)}
              placeholder="Any treatments you've tried for this concern? (optional)"
            />
          </CardContent>
        </Card>

        {/* 7. Family History */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Badge className="bg-primary text-primary-foreground">7</Badge>
              Family History of Skin/Hair Conditions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3">
              <Checkbox
                checked={responses.family_history_yes}
                onCheckedChange={checked => updateField('family_history_yes', !!checked)}
              />
              <Label className="text-sm">Yes, there is a family history</Label>
            </div>
            {responses.family_history_yes && (
              <Textarea
                value={responses.family_history_details}
                onChange={e => updateField('family_history_details', e.target.value)}
                placeholder="Please describe..."
              />
            )}
          </CardContent>
        </Card>

        {/* 8. Lifestyle */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Badge className="bg-primary text-primary-foreground">8</Badge>
              Lifestyle
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground">Smoking</Label>
              <Select value={responses.smoking} onValueChange={v => updateField('smoking', v)}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="never">Never</SelectItem>
                  <SelectItem value="occasionally">Occasionally</SelectItem>
                  <SelectItem value="regularly">Regularly</SelectItem>
                  <SelectItem value="quit">Quit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Alcohol</Label>
              <Select value={responses.alcohol} onValueChange={v => updateField('alcohol', v)}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="never">Never</SelectItem>
                  <SelectItem value="occasionally">Occasionally</SelectItem>
                  <SelectItem value="regularly">Regularly</SelectItem>
                  <SelectItem value="quit">Quit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Diet Type</Label>
              <Select value={responses.diet_type} onValueChange={v => updateField('diet_type', v)}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="vegetarian">Vegetarian</SelectItem>
                  <SelectItem value="non_vegetarian">Non-Vegetarian</SelectItem>
                  <SelectItem value="vegan">Vegan</SelectItem>
                  <SelectItem value="eggetarian">Eggetarian</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* 9. Additional Notes */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Badge className="bg-primary text-primary-foreground">9</Badge>
              Additional Notes for the Doctor
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={responses.additional_notes}
              onChange={e => updateField('additional_notes', e.target.value)}
              placeholder="Anything else you'd like your doctor to know? (optional)"
            />
          </CardContent>
        </Card>

        {/* Submit */}
        {signatureRequired && <section className="space-y-2">
          <Label>Patient signature *</Label>
          {signature ? <div className="space-y-2"><img src={signature} alt="Your intake signature" className="max-h-32 object-contain" /><Button variant="outline" onClick={() => setSignature(null)}>Change signature</Button></div> : <SignaturePad onSave={setSignature} title="Patient signature" />}
        </section>}
        <Button
          onClick={() => handleSubmit()}
          disabled={submitting || !responses.chief_complaint.trim() || (signatureRequired && !signature)}
          className="w-full h-12 text-base"
        >
          {submitting ? (
            <>
              <Loader2 className="h-5 w-5 mr-2 animate-spin" />
              Submitting...
            </>
          ) : (
            <>
              <Heart className="h-5 w-5 mr-2" />
              Submit Questionnaire
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default PreVisitQuestionnaire;
