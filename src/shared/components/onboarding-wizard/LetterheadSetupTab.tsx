import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  FileText,
  Upload,
  Sparkles,
  Save,
  Loader2,
  Printer,
  Eye,
  Sliders,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';
import { AiLetterheadHtmlAssistant } from '@/components/templates/AiLetterheadHtmlAssistant';
import { DocumentTemplateUploader } from '@/components/templates/DocumentTemplateUploader';
import { ClinicLetterheadPreviewPanel } from '@/clinic-admin/components/onboarding/ClinicLetterheadPreviewPanel';
import { LetterheadPreview } from '@/clinic-admin/components/onboarding/LetterheadPreview';
import { PreprintedStationeryCard } from './PreprintedStationeryCard';
import { fetchActiveLetterhead, LetterheadMarginsMm, DEFAULT_MARGINS_MM } from '@/utils/clinicLetterhead';

interface LetterheadSetupTabProps {
  clinicId: string;
  onSaved?: () => void;
}

export function LetterheadSetupTab({ clinicId, onSaved }: LetterheadSetupTabProps) {
  const qc = useQueryClient();
  const [subTab, setSubTab] = useState<'upload' | 'ai' | 'margins'>('upload');
  const [saving, setSaving] = useState(false);

  const [headerHtml, setHeaderHtml] = useState('');
  const [footerHtml, setFooterHtml] = useState('');
  const [margins, setMargins] = useState<LetterheadMarginsMm>(DEFAULT_MARGINS_MM);

  // Fetch clinic branding & current header/footer
  const { data: clinicData, isLoading: clinicLoading } = useQuery({
    queryKey: ['clinicLetterheadSetup', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinics')
        .select('id, clinic_name, address, phone, email, gstin, clinic_logo_url, prescription_header_html, prescription_footer_html')
        .eq('id', clinicId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  // Fetch active letterhead artwork & margins
  const { data: activeLetterhead, refetch: refetchLetterhead } = useQuery({
    queryKey: ['clinicActiveLetterhead', clinicId],
    enabled: !!clinicId,
    queryFn: () => fetchActiveLetterhead(clinicId),
  });

  useEffect(() => {
    if (clinicData) {
      setHeaderHtml(clinicData.prescription_header_html || '');
      setFooterHtml(clinicData.prescription_footer_html || '');
    }
    if (activeLetterhead?.margins) {
      setMargins(activeLetterhead.margins);
    }
  }, [clinicData, activeLetterhead]);

  const handleSaveHtml = async () => {
    if (!clinicId) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('clinics')
        .update({
          prescription_header_html: headerHtml,
          prescription_footer_html: footerHtml,
          updated_at: new Date().toISOString(),
        })
        .eq('id', clinicId);
      if (error) throw error;

      toast.success('Prescription header & footer saved!');
      qc.invalidateQueries({ queryKey: ['clinicLetterheadSetup', clinicId] });
      qc.invalidateQueries({ queryKey: ['clinicLetterheadPreview', clinicId] });
      onSaved?.();
    } catch (err: any) {
      console.error('Error saving prescription HTML:', err);
      toast.error('Failed to save: ' + (err.message || String(err)));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMargins = async () => {
    if (!clinicId) return;
    setSaving(true);
    try {
      // Find the active letterhead template record to update print_margins
      const { data: templates } = await supabase
        .from('clinic_document_templates')
        .select('id')
        .eq('clinic_id', clinicId)
        .in('category', ['letterhead', 'prescription_format'])
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1);

      if (templates?.[0]?.id) {
        const { error } = await supabase
          .from('clinic_document_templates')
          .update({
            print_margins: margins as any,
            updated_at: new Date().toISOString(),
          })
          .eq('id', templates[0].id);
        if (error) throw error;
        toast.success('Print margins updated for stationery!');
      } else {
        // Persist margins into a default template record so margins are never silently discarded
        const { error } = await supabase
          .from('clinic_document_templates')
          .insert({
            clinic_id: clinicId,
            template_name: 'Stationery Print Margins',
            file_name: 'stationery_margins.json',
            file_path: '',
            file_type: 'application/json',
            file_size: 0,
            category: 'letterhead',
            is_active: true,
            print_margins: margins as any,
          });
        if (error) throw error;
        toast.success('Print margins saved for stationery! (Upload letterhead artwork anytime)');
      }
      refetchLetterhead();
      qc.invalidateQueries({ queryKey: ['clinicActiveLetterhead', clinicId] });
      qc.invalidateQueries({ queryKey: ['clinicLetterheadPreview', clinicId] });
      onSaved?.();
    } catch (err: any) {
      console.error('Error saving margins:', err);
      toast.error('Failed to update margins: ' + (err.message || String(err)));
    } finally {
      setSaving(false);
    }
  };

  const previewData = {
    clinicName: clinicData?.clinic_name,
    logoUrl: clinicData?.clinic_logo_url,
    address: clinicData?.address,
    phone: clinicData?.phone,
    email: clinicData?.email,
    gstin: clinicData?.gstin,
    headerHtml,
    footerHtml,
  };

  if (clinicLoading) {
    return (
      <div className="flex items-center justify-center py-12 gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading clinic branding & stationery…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PreprintedStationeryCard clinicId={clinicId} />
      {/* Overview Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-lg bg-primary/5 border border-primary/20">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <FileText className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-base">Prescription & Letterhead Stationery</h3>
              <SectionInfoTooltip
                title="Prescription Letterhead & Artwork"
                description="Upload your pre-printed clinic letterhead or use AI to generate digital headers/footers carrying your clinic logo, phone, address, and registration details."
                guidelines={[
                  'Pre-printed stationery: Upload PNG/JPG/PDF and adjust top/bottom margins so prescription content prints neatly inside the body area.',
                  'Plain paper printing: Use AI generation or custom HTML to render the clinic logo and address at the top and signature/disclaimer at the bottom.',
                ]}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {activeLetterhead?.url ? (
                <span className="text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Active artwork detected ({activeLetterhead.fileName || 'Image/PDF'}).
                </span>
              ) : activeLetterhead?.fileName ? (
                <span className="text-amber-700 dark:text-amber-400 font-medium flex items-center gap-1">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Placeholder letterhead ({activeLetterhead.fileName}) — upload your letterhead as a PNG or JPG.
                  <Button size="sm" variant="outline" className="ml-2 h-7" onClick={() => setSubTab('upload')}>
                    <Upload className="h-3.5 w-3.5 mr-1" /> Upload
                  </Button>
                </span>
              ) : (
                'No physical letterhead image uploaded yet. Prescriptions will use clinic logo and digital header HTML.'
              )}
            </p>
          </div>
        </div>

        {clinicData?.clinic_logo_url ? (
          <div className="flex items-center gap-2 shrink-0 bg-background border px-3 py-1.5 rounded-md">
            <img
              src={clinicData.clinic_logo_url}
              alt="Logo"
              className="h-6 w-6 object-contain rounded"
            />
            <span className="text-xs text-muted-foreground font-medium">Logo linked</span>
          </div>
        ) : (
          <Badge variant="outline" className="text-amber-700 dark:text-amber-400 border-amber-300">
            No logo uploaded
          </Badge>
        )}
      </div>

      <Tabs value={subTab} onValueChange={(v: any) => setSubTab(v)}>
        <TabsList className="grid grid-cols-3 w-full max-w-md">
          <TabsTrigger value="upload" className="text-xs gap-1.5">
            <Upload className="h-3.5 w-3.5" />
            Upload Artwork
          </TabsTrigger>
          <TabsTrigger value="ai" className="text-xs gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Generate with AI
          </TabsTrigger>
          <TabsTrigger value="margins" className="text-xs gap-1.5">
            <Sliders className="h-3.5 w-3.5" />
            Margins & Preview
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Upload Artwork */}
        <TabsContent value="upload" className="space-y-4 pt-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-primary" />
                    Letterhead & Prescription Formats
                  </CardTitle>
                  <CardDescription>
                    Upload high-resolution scans or PDF designs of the clinic stationery.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-sm font-semibold mb-2">1. Clinic Letterhead (PDF/Image)</h4>
                  <DocumentTemplateUploader
                    clinicId={clinicId}
                    category="letterhead"
                    onChanged={() => {
                      refetchLetterhead();
                      onSaved?.();
                    }}
                  />
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-2">2. Prescription Layout / Rx Pad</h4>
                  <DocumentTemplateUploader
                    clinicId={clinicId}
                    category="prescription_format"
                    onChanged={() => {
                      refetchLetterhead();
                      onSaved?.();
                    }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Generate with AI */}
        <TabsContent value="ai" className="space-y-4 pt-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                AI Digital Letterhead Generator
              </CardTitle>
              <CardDescription>
                Describe the layout in plain English. The AI automatically positions the clinic logo,
                address, contact, and doctor details into standard HTML blocks.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <AiLetterheadHtmlAssistant
                clinic={{
                  clinic_name: clinicData?.clinic_name,
                  address: clinicData?.address,
                  phone: clinicData?.phone,
                  email: clinicData?.email,
                  gstin: clinicData?.gstin,
                  logo_url: clinicData?.clinic_logo_url,
                }}
                currentHeader={headerHtml}
                currentFooter={footerHtml}
                onGenerated={({ header_html, footer_html }) => {
                  setHeaderHtml(header_html);
                  setFooterHtml(footer_html);
                  toast.success('AI generated new header and footer blocks! Review below and click Save.');
                }}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold">Header Block (HTML)</Label>
                    <span className="text-[10px] text-muted-foreground">Top of page</span>
                  </div>
                  <Textarea
                    rows={4}
                    value={headerHtml}
                    onChange={(e) => setHeaderHtml(e.target.value)}
                    placeholder="<div style='text-align:center;'>...</div>"
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold">Footer Block (HTML)</Label>
                    <span className="text-[10px] text-muted-foreground">Bottom of page</span>
                  </div>
                  <Textarea
                    rows={4}
                    value={footerHtml}
                    onChange={(e) => setFooterHtml(e.target.value)}
                    placeholder="<div style='display:flex;'>...</div>"
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button onClick={handleSaveHtml} disabled={saving} className="gap-2">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Header & Footer HTML
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Margins & Live Preview */}
        <TabsContent value="margins" className="space-y-4 pt-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Sliders className="h-4 w-4 text-primary" />
                    Print Margins Configuration
                  </CardTitle>
                  <CardDescription>
                    Configure print padding (mm) so prescription text stays clear of the pre-printed artwork header and footer.
                  </CardDescription>
                </div>
                <Button size="sm" onClick={handleSaveMargins} disabled={saving} className="gap-1.5">
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save Margins
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-lg bg-muted/40 border">
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Move letterhead up / down (mm)</Label>
                  <Input
                    type="number"
                    min={-30}
                    max={30}
                    step={0.5}
                    value={margins.offset_y_mm ?? 0}
                    onChange={(e) => setMargins((prev) => ({ ...prev, offset_y_mm: Number(e.target.value) || 0 }))}
                  />
                  <p className="text-[10px] text-muted-foreground">Minus moves it up, plus moves it down.</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Letterhead opacity ({Math.round((margins.opacity ?? 1) * 100)}%)</Label>
                  <input
                    type="range"
                    min={30}
                    max={100}
                    value={Math.round((margins.opacity ?? 1) * 100)}
                    onChange={(e) => setMargins((prev) => ({ ...prev, opacity: Number(e.target.value) / 100 }))}
                    className="w-full accent-primary"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Use letterhead for</Label>
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                    value={margins.applies_to ?? 'both'}
                    onChange={(e) => setMargins((prev) => ({ ...prev, applies_to: e.target.value as any }))}
                  >
                    <option value="both">Prescriptions and bills</option>
                    <option value="prescriptions">Prescriptions only</option>
                    <option value="invoices">Bills only</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-lg bg-muted/40 border">
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Top Margin (mm)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={margins.top}
                    onChange={(e) => setMargins((prev) => ({ ...prev, top: Number(e.target.value) || 0 }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Bottom Margin (mm)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={margins.bottom}
                    onChange={(e) => setMargins((prev) => ({ ...prev, bottom: Number(e.target.value) || 0 }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Left Margin (mm)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={50}
                    value={margins.left}
                    onChange={(e) => setMargins((prev) => ({ ...prev, left: Number(e.target.value) || 0 }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Right Margin (mm)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={50}
                    value={margins.right}
                    onChange={(e) => setMargins((prev) => ({ ...prev, right: Number(e.target.value) || 0 }))}
                  />
                </div>
              </div>

              {/* Live Preview */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5" />
                    Live A4 Letterhead Preview
                  </span>
                </div>
                <LetterheadPreview
                  data={previewData}
                  artworkUrl={activeLetterhead?.url ?? null}
                  margins={margins}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
