import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { SignaturePad } from '@/components/signature/SignaturePad';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { ConsentTemplate, ConsentTemplateSection } from '@/hooks/useConsentTemplates';
import { usePatientConsent } from '@/hooks/usePatientConsent';
import { useClinicWatermarkSettings } from '@/hooks/useClinicWatermarkSettings';
import { WatermarkLayer } from '@/lib/print/watermark';

interface ConsentFormProps {
  template: ConsentTemplate;
  patientId: string;
  patientName: string;
  doctorId: string;
  procedureSessionId?: string;
  appointmentId?: string;
  recordedBy?: string;
  recordedByRole?: string;
  onComplete: () => void;
  onCancel?: () => void;
}

export const ConsentForm: React.FC<ConsentFormProps> = ({
  template,
  patientId,
  patientName,
  doctorId,
  procedureSessionId,
  appointmentId,
  recordedBy,
  recordedByRole,
  onComplete,
  onCancel,
}) => {
  const { signConsent, isSigning } = usePatientConsent();
  const { data: watermarkSettings } = useClinicWatermarkSettings((template as any)?.clinic_id);
  const [acknowledgments, setAcknowledgments] = useState<Record<string, boolean>>({});
  const [signature, setSignature] = useState<string | null>(null);
  const [witnessName, setWitnessName] = useState('');
  const [witnessSignature, setWitnessSignature] = useState<string | null>(null);
  const [showWitness, setShowWitness] = useState(false);

  const sections = template.template_content?.sections || [];
  const requiresWitness = template.requires_witness;

  const allAcknowledged = sections
    .filter(s => s.requiresAcknowledgment)
    .every(s => acknowledgments[s.id]);

  const canSubmit = 
    allAcknowledged && 
    signature && 
    (!requiresWitness || (witnessName && witnessSignature));

  const handleAcknowledge = (sectionId: string, checked: boolean) => {
    setAcknowledgments(prev => ({ ...prev, [sectionId]: checked }));
  };

  const handleSubmit = () => {
    if (!signature || !canSubmit) return;

    signConsent({
      template_id: template.id,
      patient_id: patientId,
      doctor_id: doctorId,
      procedure_session_id: procedureSessionId,
      appointment_id: appointmentId,
      consent_content: { 
        template_name: template.template_name,
        sections: sections,
      },
      patient_responses: acknowledgments,
      signature_data: signature,
      witness_name: witnessName || undefined,
      witness_signature_data: witnessSignature || undefined,
      recorded_by: recordedBy,
      recorded_by_role: recordedByRole,
    });

    onComplete();
  };

  return (
    <Card className="max-w-3xl mx-auto relative overflow-hidden">
      <WatermarkLayer
        scope="consents"
        settings={watermarkSettings}
      />
      <div className="p-6 border-b relative z-10">
        <h2 className="text-xl font-bold">{template.template_name}</h2>
        {template.template_description && (
          <p className="text-muted-foreground mt-1">{template.template_description}</p>
        )}
        {recordedBy && recordedBy !== doctorId && recordedByRole && (
          <p className="text-xs text-muted-foreground mt-2">
            Recorded by: <span className="font-medium capitalize">{recordedByRole}</span>
          </p>
        )}
      </div>

      <ScrollArea className="h-[400px]">
        <div className="p-6 space-y-6">
          {sections.map((section: ConsentTemplateSection) => (
            <div key={section.id} className="space-y-3">
              <h3 className="font-semibold text-lg">{section.title}</h3>
              <div className="prose prose-sm max-w-none">
                <p className="text-muted-foreground whitespace-pre-wrap">{section.content}</p>
              </div>
              {section.requiresAcknowledgment && (
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                  <Checkbox
                    id={`ack-${section.id}`}
                    checked={!!acknowledgments[section.id]}
                    onCheckedChange={(checked) => handleAcknowledge(section.id, !!checked)}
                  />
                  <Label htmlFor={`ack-${section.id}`} className="cursor-pointer text-sm">
                    I have read and understand the above section
                  </Label>
                </div>
              )}
            </div>
          ))}
        </div>
      </ScrollArea>

      <div className="p-6 border-t space-y-6">
        {!allAcknowledged && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Please acknowledge all sections before signing.
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-4">
          <div>
            <Label className="text-base font-medium">Patient Signature</Label>
            <p className="text-sm text-muted-foreground mb-2">
              I, <strong>{patientName}</strong>, consent to the terms described above.
            </p>
            {!signature ? (
              <SignaturePad
                onSave={setSignature}
                onCancel={onCancel}
                title="Sign to consent"
                description="Draw your signature below"
              />
            ) : (
              <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <span className="text-green-800 font-medium">Signature captured</span>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setSignature(null)}
                  className="ml-auto"
                >
                  Re-sign
                </Button>
              </div>
            )}
          </div>

          {requiresWitness && (
            <div className="space-y-3 pt-4 border-t">
              <Label className="text-base font-medium">Witness Required</Label>
              {!showWitness ? (
                <Button variant="outline" onClick={() => setShowWitness(true)}>
                  Add Witness Signature
                </Button>
              ) : (
                <>
                  <Input
                    placeholder="Witness full name"
                    value={witnessName}
                    onChange={(e) => setWitnessName(e.target.value)}
                  />
                  {!witnessSignature ? (
                    <SignaturePad
                      onSave={setWitnessSignature}
                      title="Witness Signature"
                      description="Witness draws signature here"
                    />
                  ) : (
                    <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <span className="text-green-800 font-medium">Witness signature captured</span>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => setWitnessSignature(null)}
                        className="ml-auto"
                      >
                        Re-sign
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-4">
          {onCancel && (
            <Button variant="outline" onClick={onCancel} className="flex-1">
              Cancel
            </Button>
          )}
          <Button 
            onClick={handleSubmit} 
            disabled={!canSubmit || isSigning}
            className="flex-1"
          >
            {isSigning ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Submitting...
              </>
            ) : (
              'Submit Consent'
            )}
          </Button>
        </div>
      </div>
    </Card>
  );
};
