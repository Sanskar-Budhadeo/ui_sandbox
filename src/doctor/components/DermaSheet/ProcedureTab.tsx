import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { VoiceTextarea } from '@/components/ui/VoiceTextarea';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import {
  ShieldCheck,
  ClipboardCheck,
  SlidersHorizontal,
  Camera,
  FileText,
  Stethoscope,
  AlertTriangle,
  Check,
  Clock,
  Loader2,
  Brain,
  ImageIcon,
} from 'lucide-react';
import { useProcedureDocumentation, ProcedureDocumentation } from '@/hooks/useProcedureDocumentation';
import { useProcedureDocTemplates } from '@/hooks/useProcedureDocTemplates';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { canStartProcedure } from '@/hooks/useProcedureConsentGate';

interface ProcedureTabProps {
  patientId: string;
  doctorId: string;
  userId?: string; // The person filling the form (may be staff)
  userRole?: string;
  procedureSessionId?: string;
  caseSheetId?: string;
  procedureId?: string;
  procedureName?: string;
  procedureCategory?: string;
  clinicId?: string;
}

interface AIScanData {
  id: string;
  analysis_type: string;
  analysis_data: any;
  overall_health_score: number | null;
  confidence_score: number | null;
  image_urls: any;
  recommendations: string[] | null;
  created_at: string;
}

export const ProcedureTab: React.FC<ProcedureTabProps> = ({
  patientId,
  doctorId,
  userId,
  userRole,
  procedureSessionId,
  caseSheetId,
  procedureId,
  procedureName,
  procedureCategory,
  clinicId,
}) => {
  const currentUserId = userId || doctorId;
  const currentUserRole = userRole || 'doctor';

  const { procedureDoc, isLoading, saveProcedureDoc, isSaving } = useProcedureDocumentation(
    procedureSessionId, caseSheetId, patientId, doctorId
  );
  const { data: template } = useProcedureDocTemplates(procedureId, procedureCategory, clinicId);

  // AI Scan data for today
  const [todayScans, setTodayScans] = useState<AIScanData[]>([]);
  const [selectedScanImages, setSelectedScanImages] = useState<string[]>([]);

  // Local state for form
  const [formData, setFormData] = useState<Partial<ProcedureDocumentation>>({
    consent_status: 'pending',
    pre_procedure_checklist: [],
    skin_prep_notes: '',
    anesthesia_notes: '',
    procedure_findings: '',
    procedure_technique: '',
    procedure_parameters: {},
    consumables_used: [],
    post_procedure_notes: '',
    immediate_outcome: '',
    complications: '',
    aftercare_instructions: '',
    status: 'in_progress',
  });

  // Verify real consent records from database
  const [consentGate, setConsentGate] = useState<{ ok: boolean; missingCount: number }>({ ok: false, missingCount: 0 });

  useEffect(() => {
    let active = true;
    async function checkConsent() {
      try {
        const res = await canStartProcedure(procedureId, patientId, procedureSessionId, undefined, procedureName);
        if (active) {
          setConsentGate({ ok: res.ok, missingCount: res.missing.length });
          if (res.ok) {
            setFormData(prev => prev.consent_status === 'pending' ? { ...prev, consent_status: 'obtained' } : prev);
          }
        }
      } catch (e) {
        console.error('Error checking procedure consent:', e);
      }
    }
    if (patientId) checkConsent();
    return () => { active = false; };
  }, [procedureId, patientId, procedureSessionId, procedureName]);

  // Fetch today's AI scans for this patient
  useEffect(() => {
    const fetchTodayScans = async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data, error } = await supabase
        .from('analysis_results')
        .select('id, analysis_type, analysis_data, overall_health_score, confidence_score, image_urls, recommendations, created_at')
        .eq('patient_id', patientId)
        .gte('created_at', today.toISOString())
        .eq('is_active', true)
        .in('analysis_type', ['skin_facial', 'hair'])
        .order('created_at', { ascending: false });

      if (!error && data) {
        setTodayScans(data as AIScanData[]);
      }
    };

    if (patientId) fetchTodayScans();
  }, [patientId]);

  // Initialize from existing doc or template
  useEffect(() => {
    if (procedureDoc) {
      setFormData({
        consent_status: procedureDoc.consent_status,
        pre_procedure_checklist: procedureDoc.pre_procedure_checklist || [],
        skin_prep_notes: procedureDoc.skin_prep_notes,
        anesthesia_notes: procedureDoc.anesthesia_notes,
        procedure_findings: procedureDoc.procedure_findings,
        procedure_technique: procedureDoc.procedure_technique,
        procedure_parameters: procedureDoc.procedure_parameters || {},
        consumables_used: procedureDoc.consumables_used || [],
        post_procedure_notes: procedureDoc.post_procedure_notes,
        immediate_outcome: procedureDoc.immediate_outcome,
        complications: procedureDoc.complications,
        aftercare_instructions: procedureDoc.aftercare_instructions,
        status: procedureDoc.status,
      });
      // Load previously selected scan images
      if (procedureDoc.pre_procedure_photos?.length) {
        setSelectedScanImages(procedureDoc.pre_procedure_photos.map((p: any) => typeof p === 'string' ? p : p.url));
      }
    } else if (template) {
      const checklist = (template.checklist_items || []).map((item: any) => ({
        label: item.label,
        checked: false,
        required: item.required,
      }));
      const params: Record<string, any> = {};
      (template.parameter_definitions || []).forEach((p: any) => {
        params[p.name] = p.default || '';
      });
      setFormData(prev => ({
        ...prev,
        pre_procedure_checklist: checklist,
        procedure_findings: template.findings_template || '',
        procedure_technique: template.technique_template || '',
        aftercare_instructions: template.aftercare_template || '',
        procedure_parameters: params,
      }));
    }
  }, [procedureDoc, template]);

  const updateField = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const toggleScanImage = (url: string) => {
    setSelectedScanImages(prev =>
      prev.includes(url) ? prev.filter(u => u !== url) : [...prev, url]
    );
  };

  // Extract all image URLs from scans
  const scanImageUrls: { url: string; label: string }[] = [];
  todayScans.forEach(scan => {
    if (scan.image_urls && typeof scan.image_urls === 'object') {
      Object.entries(scan.image_urls).forEach(([key, val]) => {
        if (typeof val === 'string' && val) {
          scanImageUrls.push({ url: val, label: `${scan.analysis_type} - ${key}` });
        }
      });
    }
  });

  const handleSave = async () => {
    try {
      // Build AI scan summary from today's scans
      const aiScanSummary: Record<string, any> = {};
      todayScans.forEach(scan => {
        aiScanSummary[scan.analysis_type] = {
          overall_score: scan.overall_health_score,
          confidence: scan.confidence_score,
          recommendations: scan.recommendations,
          scanned_at: scan.created_at,
        };
      });

      await saveProcedureDoc({
        ...formData,
        procedure_id: procedureId || null,
        pre_procedure_photos: selectedScanImages.map(url => ({ url, source: 'ai_scan' })),
        ai_scan_summary: aiScanSummary,
        ai_scan_images: scanImageUrls.map(i => i.url),
        recorded_by: currentUserId,
        recorded_by_role: currentUserRole,
      } as any);
      toast.success('Procedure documentation saved');
    } catch (e) {
      // Error handled in hook
    }
  };

  const checklistItems = formData.pre_procedure_checklist as any[] || [];
  const parameterDefs = template?.parameter_definitions || [];
  const parameters = formData.procedure_parameters || {};

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-h-[75vh] overflow-y-auto overscroll-contain min-h-0">
      <div className="p-4 space-y-6">
        {/* Procedure Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Stethoscope className="h-5 w-5 text-primary" />
            <div>
              <h3 className="font-semibold text-base">{procedureName || 'Procedure Documentation'}</h3>
              {procedureCategory && (
                <Badge variant="outline" className="text-xs mt-0.5">{procedureCategory}</Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={formData.status === 'completed' ? 'default' : 'secondary'}
              className="text-xs"
            >
              {formData.status === 'completed' ? (
                <><Check className="h-3 w-3 mr-1" />Completed</>
              ) : (
                <><Clock className="h-3 w-3 mr-1" />In Progress</>
              )}
            </Badge>
            <Button size="sm" onClick={handleSave} disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Save
            </Button>
          </div>
        </div>

        <Separator />

        {/* AI Scan Summary (Today) */}
        {todayScans.length > 0 && (
          <Card className="border-primary/20 bg-primary/5">
            <CardHeader className="py-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Brain className="h-4 w-4 text-primary" />
                Today's AI Scan Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {todayScans.map(scan => (
                <div key={scan.id} className="flex items-start justify-between p-3 bg-background rounded-lg border">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs capitalize">
                        {scan.analysis_type.replace('_', ' ')}
                      </Badge>
                      {scan.overall_health_score != null && (
                        <Badge
                          className="text-xs"
                          variant={scan.overall_health_score >= 70 ? 'default' : 'destructive'}
                        >
                          Score: {scan.overall_health_score}%
                        </Badge>
                      )}
                    </div>
                    {scan.recommendations?.length ? (
                      <ul className="mt-2 text-xs text-muted-foreground space-y-1">
                        {scan.recommendations.slice(0, 3).map((r, i) => (
                          <li key={i}>• {r}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Pre-Procedure Photos from AI Scan */}
        {scanImageUrls.length > 0 && (
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary" />
                Pre-Procedure Photos (from AI Scan)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground mb-3">Select images to attach as pre-procedure photos</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {scanImageUrls.map((img, idx) => (
                  <div
                    key={idx}
                    className={`relative cursor-pointer rounded-lg overflow-hidden border-2 transition-all ${
                      selectedScanImages.includes(img.url)
                        ? 'border-primary ring-2 ring-primary/20'
                        : 'border-border hover:border-muted-foreground'
                    }`}
                    onClick={() => toggleScanImage(img.url)}
                  >
                    <img
                      src={img.url}
                      alt={img.label}
                      className="w-full h-24 object-cover"
                    />
                    {selectedScanImages.includes(img.url) && (
                      <div className="absolute top-1 right-1 bg-primary rounded-full p-0.5">
                        <Check className="h-3 w-3 text-primary-foreground" />
                      </div>
                    )}
                    <p className="text-[10px] text-center py-1 bg-muted/80 truncate px-1">{img.label}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* 1. Consent Status */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Consent Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-4">
                {['pending', 'obtained', 'waived'].map(status => (
                  <label key={status} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="consent_status"
                      value={status}
                      checked={formData.consent_status === status}
                      onChange={() => updateField('consent_status', status)}
                      className="accent-primary"
                    />
                    <span className="text-sm capitalize">{status}</span>
                  </label>
                ))}
              </div>
              {consentGate.ok ? (
                <Badge variant="outline" className="bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30 text-xs">
                  <Check className="h-3 w-3 mr-1" /> Consent Signed & Co-signed
                </Badge>
              ) : (
                <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30 text-xs">
                  <AlertTriangle className="h-3 w-3 mr-1" /> {consentGate.missingCount > 0 ? `${consentGate.missingCount} Consent(s) Pending` : 'Consent Pending'}
                </Badge>
              )}
            </div>

            {formData.consent_status === 'pending' && !consentGate.ok && (
              <div className="flex items-center gap-2 p-2 bg-destructive/10 rounded text-sm text-destructive">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Consent not yet signed by patient and co-signed by provider for this procedure.
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. Pre-Procedure Checklist */}
        {checklistItems.length > 0 && (
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-primary" />
                Pre-Procedure Checklist
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {checklistItems.map((item: any, idx: number) => (
                <label key={idx} className="flex items-center gap-3 p-2 rounded hover:bg-muted/50 cursor-pointer">
                  <Checkbox
                    checked={item.checked}
                    onCheckedChange={(checked) => {
                      const updated = [...checklistItems];
                      updated[idx] = { ...item, checked };
                      updateField('pre_procedure_checklist', updated);
                    }}
                  />
                  <span className="text-sm">{item.label}</span>
                  {item.required && <Badge variant="destructive" className="text-[10px] px-1">Required</Badge>}
                </label>
              ))}
            </CardContent>
          </Card>
        )}

        {/* 3. Skin Prep & Anesthesia */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Pre-Procedure Notes</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs">Skin Preparation</Label>
              <VoiceTextarea
                value={formData.skin_prep_notes}
                onChange={(e) => updateField('skin_prep_notes', e.target.value)}
                onValueChange={(val) => updateField('skin_prep_notes', val)}
                placeholder="Cleansing, marking, numbing cream..."
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">Anesthesia Notes</Label>
              <VoiceTextarea
                value={formData.anesthesia_notes}
                onChange={(e) => updateField('anesthesia_notes', e.target.value)}
                onValueChange={(val) => updateField('anesthesia_notes', val)}
                placeholder="Type, dosage, site..."
                className="mt-1"
              />
            </div>
          </CardContent>
        </Card>

        {/* 4. Procedure Parameters (Dynamic) */}
        {parameterDefs.length > 0 && (
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                Procedure Parameters
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {parameterDefs.map((param: any) => (
                <div key={param.name}>
                  <Label className="text-xs">
                    {param.name} {param.unit && <span className="text-muted-foreground">({param.unit})</span>}
                  </Label>
                  {param.options?.length ? (
                    <select
                      className="mt-1 w-full border rounded px-2 py-1.5 text-sm bg-background"
                      value={parameters[param.name] || ''}
                      onChange={(e) => updateField('procedure_parameters', { ...parameters, [param.name]: e.target.value })}
                    >
                      <option value="">Select...</option>
                      {param.options.map((opt: string) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      value={parameters[param.name] || ''}
                      onChange={(e) => updateField('procedure_parameters', { ...parameters, [param.name]: e.target.value })}
                      placeholder={param.default || `Enter ${param.name}`}
                      className="mt-1"
                    />
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* 5. Procedure Findings & Technique */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Procedure Documentation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-xs">Procedure Technique</Label>
              <VoiceTextarea
                value={formData.procedure_technique}
                onChange={(e) => updateField('procedure_technique', e.target.value)}
                onValueChange={(val) => updateField('procedure_technique', val)}
                placeholder="Describe technique used..."
                className="mt-1 min-h-[80px]"
              />
            </div>
            <div>
              <Label className="text-xs">Procedure Findings</Label>
              <VoiceTextarea
                value={formData.procedure_findings}
                onChange={(e) => updateField('procedure_findings', e.target.value)}
                onValueChange={(val) => updateField('procedure_findings', val)}
                placeholder="Observations during the procedure..."
                className="mt-1 min-h-[80px]"
              />
            </div>
          </CardContent>
        </Card>

        {/* 6. Post-Procedure */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Post-Procedure</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs">Immediate Outcome</Label>
                <VoiceTextarea
                  value={formData.immediate_outcome}
                  onChange={(e) => updateField('immediate_outcome', e.target.value)}
                  onValueChange={(val) => updateField('immediate_outcome', val)}
                  placeholder="Patient response, immediate results..."
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">Complications</Label>
                <VoiceTextarea
                  value={formData.complications}
                  onChange={(e) => updateField('complications', e.target.value)}
                  onValueChange={(val) => updateField('complications', val)}
                  placeholder="Any adverse reactions or complications..."
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs">Post-Procedure Notes</Label>
              <VoiceTextarea
                value={formData.post_procedure_notes}
                onChange={(e) => updateField('post_procedure_notes', e.target.value)}
                onValueChange={(val) => updateField('post_procedure_notes', val)}
                placeholder="Additional notes..."
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">Aftercare Instructions</Label>
              <VoiceTextarea
                value={formData.aftercare_instructions}
                onChange={(e) => updateField('aftercare_instructions', e.target.value)}
                onValueChange={(val) => updateField('aftercare_instructions', val)}
                placeholder="Home care, follow-up, warning signs..."
                className="mt-1 min-h-[80px]"
              />
            </div>
          </CardContent>
        </Card>

        {/* Mark Complete */}
        <div className="flex justify-end gap-3 pb-4">
          {formData.status !== 'completed' ? (
            <Button
              onClick={async () => {
                if (formData.consent_status !== 'waived') {
                  const check = await canStartProcedure(procedureId, patientId, procedureSessionId, undefined, procedureName);
                  if (!check.ok) {
                    toast.error('Required consent forms are pending signature', {
                      description: `${check.missing.length} consent form(s) must be signed by patient and co-signed by provider before completing. Check the Consent Forms tab.`,
                    });
                    return;
                  }
                }
                updateField('status', 'completed');
                handleSave();
              }}
              variant="default"
            >
              <Check className="h-4 w-4 mr-1" />
              Mark Procedure Complete
            </Button>
          ) : (
            <Button
              onClick={() => {
                updateField('status', 'in_progress');
                handleSave();
              }}
              variant="outline"
            >
              Reopen Procedure
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
