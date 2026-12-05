import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Loader2,
  Save,
  FileText,
  RotateCcw,
  Sliders,
  CheckCircle2,
  Printer,
  Sparkles,
  Layers,
  Eye,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';
import { RxSectionsAdminCard } from '@/clinic-admin/components/RxSectionsAdminCard';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { fetchActiveLetterhead, LetterheadMarginsMm } from '@/utils/clinicLetterhead';
import { LetterheadPreview, LetterheadPreviewData } from '@/clinic-admin/components/onboarding/LetterheadPreview';
import { cachePreprintedSetting } from '@/lib/print/preprintedStationery';
import { DEFAULT_RX_STYLE, resolveRxStyle, type RxPrintStyle } from '@/lib/prescriptions/rxPrintStyle';
import { RxStyleSettingsCard } from '@/clinic-admin/components/prescription/RxStyleSettingsCard';
import { DocumentTemplateUploader } from '@/components/templates/DocumentTemplateUploader';

const TOKENS = [
  'clinic_logo_url', 'clinic_name', 'clinic_address', 'clinic_phone', 'clinic_email',
  'doctor_name', 'qualifications', 'specialization', 'registration_number', 'council', 'signature_url',
];

const defaultHeader = `<div style="display:flex; align-items:center; gap:16px; border-bottom:2px solid #171717; padding-bottom:14px; margin-bottom:18px;">
  <img src="{{clinic_logo_url}}" alt="{{clinic_name}}" crossorigin="anonymous" style="height:64px; width:auto; object-fit:contain;" />
  <div style="flex:1;">
    <h1 style="margin:0; font-size:22px; color:#171717;">{{clinic_name}}</h1>
    <p style="margin:3px 0 0; font-size:12px; color:#666;">{{clinic_address}}</p>
    <p style="margin:2px 0 0; font-size:11px; color:#888;">Ph: {{clinic_phone}} • {{clinic_email}}</p>
  </div>
  <div style="text-align:right; min-width:180px;">
    <p style="margin:0; font-size:14px; font-weight:600; color:#171717;">Dr. {{doctor_name}}</p>
    <p style="margin:2px 0 0; font-size:11px; color:#666;">{{qualifications}}</p>
    <p style="margin:2px 0 0; font-size:11px; color:#666;">{{specialization}}</p>
    <p style="margin:2px 0 0; font-size:11px; color:#888;">Reg. No: {{registration_number}} • {{council}}</p>
  </div>
</div>`;

const defaultFooter = `<div data-rx-footer="1" style="margin-top:16px; display:flex; justify-content:flex-end; page-break-inside:avoid; break-inside:avoid;">
  <div style="text-align:center; min-width:220px;">
    <img src="{{signature_url}}" alt="Signature" crossorigin="anonymous" style="height:48px; object-fit:contain; margin-bottom:4px;" />
    <div style="border-top:1px solid #171717; padding-top:6px;">
      <p style="margin:0; font-weight:600;">Dr. {{doctor_name}}</p>
      <p style="margin:2px 0 0; font-size:11px; color:#666;">{{qualifications}}</p>
      <p style="margin:2px 0 0; font-size:11px; color:#888;">Reg. No: {{registration_number}}</p>
    </div>
  </div>
</div>`;

const DEFAULT_MARGINS: LetterheadMarginsMm = {
  top: 45,
  bottom: 30,
  left: 15,
  right: 15,
  offset_y_mm: 0,
  opacity: 1,
  show_header: true,
  show_footer: true,
  preprinted_stationery: false,
};

const PrescriptionTemplateSettings: React.FC = () => {
  const { clinicId } = useClinicAdminAuth();
  const queryClient = useQueryClient();

  // Settings state
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const [headerHtml, setHeaderHtml] = useState('');
  const [footerHtml, setFooterHtml] = useState('');
  const [showHeader, setShowHeader] = useState(true);
  const [showFooter, setShowFooter] = useState(true);
  const [preprintedStationery, setPreprintedStationery] = useState(false);
  const [margins, setMargins] = useState<LetterheadMarginsMm>(DEFAULT_MARGINS);
  const [showGuides, setShowGuides] = useState(true);
  const [rxStyle, setRxStyle] = useState<RxPrintStyle>(DEFAULT_RX_STYLE);

  // Load clinic branches
  const { data: branches = [] } = useQuery({
    queryKey: ['clinicBranchesForPrescriptionSettings', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId!)
        .order('branch_name');
      return data ?? [];
    },
  });

  // Load clinic details
  const { data: clinic, isLoading: isLoadingClinic } = useQuery({
    queryKey: ['clinic-prescription-template', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinics')
        .select(
          'id, clinic_name, address, phone, email, gstin, clinic_logo_url, prescription_header_html, prescription_footer_html, print_preprinted_stationery, print_preprinted_top_mm',
        )
        .eq('id', clinicId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  // Load active letterhead artwork and saved margins from clinic_document_templates (branch-aware)
  const { data: activeLetterhead, isLoading: isLoadingLetterhead } = useQuery({
    queryKey: ['clinicActiveLetterhead', clinicId, selectedBranchId],
    enabled: !!clinicId,
    queryFn: () => fetchActiveLetterhead(clinicId, selectedBranchId === 'all' ? null : selectedBranchId),
  });

  // Synchronise state when clinic or letterhead margins are loaded
  useEffect(() => {
    if (clinic) {
      setHeaderHtml(clinic.prescription_header_html || '');
      setFooterHtml(clinic.prescription_footer_html || '');
      setPreprintedStationery(!!clinic.print_preprinted_stationery);
    }
  }, [clinic]);

  useEffect(() => {
    if (activeLetterhead?.margins) {
      const saved = activeLetterhead.margins;
      setMargins((prev) => ({
        ...prev,
        ...saved,
        top: clinic?.print_preprinted_top_mm || saved.top || 45,
        offset_y_mm: saved.offset_y_mm ?? 0,
        opacity: saved.opacity ?? 1,
      }));
      setRxStyle(resolveRxStyle(saved.rx_style));
      if (saved.show_header !== undefined) setShowHeader(saved.show_header);
      if (saved.show_footer !== undefined) setShowFooter(saved.show_footer);
      if (saved.preprinted_stationery !== undefined) {
        setPreprintedStationery(saved.preprinted_stationery);
      }
    }
  }, [activeLetterhead, clinic]);

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId) return;

      const payloadMargins: LetterheadMarginsMm = {
        top: margins.top,
        bottom: margins.bottom,
        left: margins.left,
        right: margins.right,
        offset_y_mm: margins.offset_y_mm,
        opacity: margins.opacity,
        show_header: showHeader,
        show_footer: showFooter,
        preprinted_stationery: preprintedStationery,
        applies_to: 'both',
        rx_style: rxStyle,
      };

      // 1. Update clinic record
      const { error: clinicErr } = await (supabase.from('clinics') as any)
        .update({
          prescription_header_html: headerHtml.trim() || null,
          prescription_footer_html: footerHtml.trim() || null,
          print_preprinted_stationery: preprintedStationery,
          print_preprinted_top_mm: margins.top,
        })
        .eq('id', clinicId);
      if (clinicErr) throw clinicErr;

      // 2. Update or insert into clinic_document_templates
      let templateQuery = (supabase.from('clinic_document_templates' as any) as any)
        .select('id')
        .eq('clinic_id', clinicId)
        .in('category', ['letterhead', 'prescription_format'])
        .eq('is_active', true);

      if (selectedBranchId !== 'all') {
        templateQuery = templateQuery.eq('branch_id', selectedBranchId);
      } else {
        templateQuery = templateQuery.is('branch_id', null);
      }

      const { data: existingTemplates, error: templatesError } = await templateQuery.order('created_at', { ascending: false });

      if (templatesError) throw templatesError;
      if (existingTemplates && existingTemplates.length > 0) {
        for (const t of existingTemplates) {
          const { error: updateError } = await (supabase.from('clinic_document_templates' as any) as any)
            .update({
              print_margins: payloadMargins as any,
              updated_at: new Date().toISOString(),
            })
            .eq('id', t.id).eq('clinic_id', clinicId);
          if (updateError) throw updateError;
        }
      } else {
        const { error: insertError } = await (supabase.from('clinic_document_templates' as any) as any).insert({
          clinic_id: clinicId,
          branch_id: selectedBranchId === 'all' ? null : selectedBranchId,
          template_name: selectedBranchId === 'all' ? 'Stationery Print Margins' : 'Branch Stationery Margins',
          file_name: 'stationery_margins.json',
          file_path: '',
          file_type: 'application/json',
          file_size: 0,
          category: 'letterhead',
          is_active: true,
          print_margins: payloadMargins as any,
        });
        if (insertError) throw insertError;
      }

      // 3. Cache preprinted stationery setting locally for instant synchronous print windows
      cachePreprintedSetting({
        enabled: preprintedStationery,
        topMm: margins.top,
      }, clinicId);
    },
    onSuccess: () => {
      void invalidateClinicState(queryClient, clinicId);
      toast.success('Prescription branding & margins saved successfully');
    },
    onError: (e: any) => {
      console.error('Error saving template & margins:', e);
      toast.error(e?.message || 'Failed to save settings');
    },
  });

  const handleResetDefaults = () => {
    setMargins(DEFAULT_MARGINS);
    setShowHeader(true);
    setShowFooter(true);
    setPreprintedStationery(false);
    toast.info('Margins reset to standard defaults (45mm top, 30mm bottom, 15mm sides)');
  };

  const previewData: LetterheadPreviewData = {
    clinicName: clinic?.clinic_name,
    logoUrl: clinic?.clinic_logo_url,
    address: clinic?.address,
    phone: clinic?.phone,
    email: clinic?.email,
    gstin: clinic?.gstin,
    headerHtml: headerHtml || defaultHeader,
    footerHtml: footerHtml || defaultFooter,
  };

  if (isLoadingClinic || isLoadingLetterhead) {
    return (
      <Card>
        <CardContent className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <RxSectionsAdminCard clinicId={clinicId} />
      {/* Page Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            PDF & Prescription Branding Settings
          </h2>
          <p className="text-sm text-muted-foreground">
            Configure letterhead margins, header/footer inclusion, pre-printed stationery clearance, and preview live on A4.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {branches.length > 0 && (
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground whitespace-nowrap">Branch View:</Label>
              <Select value={selectedBranchId} onValueChange={setSelectedBranchId}>
                <SelectTrigger className="h-9 w-52 text-xs bg-background">
                  <SelectValue placeholder="All branches" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">🌐 All branches (Clinic Default)</SelectItem>
                  {branches.map((b: any) => (
                    <SelectItem key={b.id} value={b.id}>
                      📍 {b.branch_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || !clinicId}
            className="gap-2"
          >
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Branding & Margins
          </Button>
        </div>
      </div>

      {/* Main Split Layout: Left Controls, Right Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: All Settings */}
        <div className="xl:col-span-6 space-y-6">
          {/* Card 1: Header & Footer Visibility (Tick Marks) */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                Header & Footer Visibility (Tick Marks)
              </CardTitle>
              <CardDescription>
                Tick to include or untick to suppress digital elements on printed documents.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Header Tick Mark */}
              <div className="flex items-start justify-between p-3 rounded-lg border border-border bg-card/60 hover:bg-muted/30 transition-colors">
                <div className="space-y-0.5 pr-4">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="chk-header" className="font-medium cursor-pointer text-sm">
                      Include Digital Clinic Header
                    </Label>
                    {showHeader && !preprintedStationery && (
                      <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-600/30">
                        Active
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Prints clinic logo, address, contact, and doctor details at the top of the prescription.
                  </p>
                </div>
                <div className="flex items-center h-6">
                  <Checkbox
                    id="chk-header"
                    checked={showHeader && !preprintedStationery}
                    disabled={preprintedStationery}
                    onCheckedChange={(checked) => setShowHeader(!!checked)}
                  />
                </div>
              </div>

              {/* Footer Tick Mark */}
              <div className="flex items-start justify-between p-3 rounded-lg border border-border bg-card/60 hover:bg-muted/30 transition-colors">
                <div className="space-y-0.5 pr-4">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="chk-footer" className="font-medium cursor-pointer text-sm">
                      Include Digital Clinic Footer / Signature
                    </Label>
                    {showFooter && (
                      <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-600/30">
                        Active
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Prints the treating doctor&apos;s signature box, qualification, registration number, and disclaimer.
                  </p>
                </div>
                <div className="flex items-center h-6">
                  <Checkbox
                    id="chk-footer"
                    checked={showFooter}
                    onCheckedChange={(checked) => setShowFooter(!!checked)}
                  />
                </div>
              </div>

              {/* Pre-printed Stationery Mode */}
              <div className="flex items-start justify-between p-3 rounded-lg border border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10 transition-colors">
                <div className="space-y-0.5 pr-4">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="chk-preprinted" className="font-medium cursor-pointer text-sm text-foreground">
                      Pre-printed Letterhead Paper Mode
                    </Label>
                    <Badge variant="secondary" className="text-[10px] bg-amber-500/20 text-amber-700 dark:text-amber-300 border-none">
                      Stationery
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Tick if printing onto physical paper that already has clinic artwork printed on it. Suppresses digital header and reserves the top clearance margin so text doesn&apos;t collide.
                  </p>
                </div>
                <div className="flex items-center h-6">
                  <Switch
                    id="chk-preprinted"
                    checked={preprintedStationery}
                    onCheckedChange={(val) => {
                      setPreprintedStationery(val);
                      if (val) {
                        setShowHeader(false);
                        if (margins.top < 45) {
                          setMargins((m) => ({ ...m, top: 50 }));
                        }
                      } else {
                        setShowHeader(true);
                      }
                    }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <RxStyleSettingsCard value={rxStyle} onChange={setRxStyle} />

          {/* Letterhead artwork upload — kept here so all prescription print settings live in one place */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Layers className="h-4 w-4 text-primary" /> Letterhead artwork
                  </CardTitle>
                  <CardDescription>
                    Upload clinic or branch-specific letterheads. Only one letterhead is active per scope; or disable all for plain paper.
                  </CardDescription>
                </div>
                {branches.length > 0 && (
                  <Badge variant="outline" className="text-xs">
                    {selectedBranchId === 'all'
                      ? 'Scope: All branches'
                      : `Scope: ${branches.find((b: any) => b.id === selectedBranchId)?.branch_name ?? 'Branch'}`}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <DocumentTemplateUploader
                clinicId={clinicId}
                category="letterhead"
                defaultBranchId={selectedBranchId}
                onChanged={() => {
                  queryClient.invalidateQueries({ queryKey: ['clinicActiveLetterhead'] });
                }}
              />
            </CardContent>
          </Card>

          {/* Card 2: Print Margins & Offsets (Sliders) */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Sliders className="h-4 w-4 text-primary" />
                    Slider Margins & Clearance Offsets
                  </CardTitle>
                  <CardDescription>
                    Adjust page margins in millimetres to position content cleanly on standard A4 paper.
                  </CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={handleResetDefaults} className="h-8 gap-1 text-xs">
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Top Margin Slider */}
              <div className="space-y-1.5 p-3 rounded-lg bg-muted/40 border border-border/60">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">
                    Top Margin / Letterhead Clearance (mm)
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={0}
                      max={120}
                      value={margins.top}
                      onChange={(e) => setMargins((m) => ({ ...m, top: Number(e.target.value) || 0 }))}
                      className="h-7 w-16 text-right font-mono text-xs"
                    />
                    <span className="text-xs text-muted-foreground">mm</span>
                  </div>
                </div>
                <Slider
                  value={[margins.top]}
                  min={0}
                  max={100}
                  step={1}
                  onValueChange={([val]) => setMargins((m) => ({ ...m, top: val }))}
                  className="py-1"
                />
                <p className="text-[10px] text-muted-foreground">
                  {preprintedStationery
                    ? 'Clearance gap reserved so patient details start below pre-printed stationery artwork (recommended: 45–65mm).'
                    : 'Space from the top edge of the sheet before the header starts.'}
                </p>
              </div>

              {/* Bottom Margin Slider */}
              <div className="space-y-1.5 p-3 rounded-lg bg-muted/40 border border-border/60">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">
                    Bottom Margin / Footer Space (mm)
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={margins.bottom}
                      onChange={(e) => setMargins((m) => ({ ...m, bottom: Number(e.target.value) || 0 }))}
                      className="h-7 w-16 text-right font-mono text-xs"
                    />
                    <span className="text-xs text-muted-foreground">mm</span>
                  </div>
                </div>
                <Slider
                  value={[margins.bottom]}
                  min={0}
                  max={90}
                  step={1}
                  onValueChange={([val]) => setMargins((m) => ({ ...m, bottom: val }))}
                  className="py-1"
                />
              </div>

              {/* Side Margins Grid (Left & Right) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Left Margin Slider */}
                <div className="space-y-1.5 p-3 rounded-lg bg-muted/40 border border-border/60">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold">Left Margin</Label>
                    <span className="text-xs font-mono tabular-nums font-medium">{margins.left} mm</span>
                  </div>
                  <Slider
                    value={[margins.left]}
                    min={0}
                    max={50}
                    step={1}
                    onValueChange={([val]) => setMargins((m) => ({ ...m, left: val }))}
                    className="py-1"
                  />
                </div>

                {/* Right Margin Slider */}
                <div className="space-y-1.5 p-3 rounded-lg bg-muted/40 border border-border/60">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold">Right Margin</Label>
                    <span className="text-xs font-mono tabular-nums font-medium">{margins.right} mm</span>
                  </div>
                  <Slider
                    value={[margins.right]}
                    min={0}
                    max={50}
                    step={1}
                    onValueChange={([val]) => setMargins((m) => ({ ...m, right: val }))}
                    className="py-1"
                  />
                </div>
              </div>

              {/* Artwork Vertical Offset Y (mm) Slider */}
              <div className="space-y-1.5 p-3 rounded-lg bg-muted/40 border border-border/60">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-primary" />
                    Artwork Vertical Offset (Offset Y)
                  </Label>
                  <span className="text-xs font-mono tabular-nums font-medium">
                    {margins.offset_y_mm && margins.offset_y_mm > 0 ? `+${margins.offset_y_mm}` : margins.offset_y_mm ?? 0} mm
                  </span>
                </div>
                <Slider
                  value={[margins.offset_y_mm ?? 0]}
                  min={-30}
                  max={30}
                  step={0.5}
                  onValueChange={([val]) => setMargins((m) => ({ ...m, offset_y_mm: val }))}
                  className="py-1"
                />
                <p className="text-[10px] text-muted-foreground">
                  Shifts letterhead background artwork up (-) or down (+) to align precisely with pre-cut stock.
                </p>
              </div>

              {/* Artwork Opacity Slider */}
              <div className="space-y-1.5 p-3 rounded-lg bg-muted/40 border border-border/60">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">Artwork Background Opacity</Label>
                  <span className="text-xs font-mono tabular-nums font-medium">
                    {Math.round((margins.opacity ?? 1) * 100)}%
                  </span>
                </div>
                <Slider
                  value={[Math.round((margins.opacity ?? 1) * 100)]}
                  min={10}
                  max={100}
                  step={5}
                  onValueChange={([val]) => setMargins((m) => ({ ...m, opacity: val / 100 }))}
                  className="py-1"
                />
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Custom Header & Footer HTML Templates */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Custom HTML Templates
              </CardTitle>
              <CardDescription>
                Customize HTML structure and dynamic merge tags. Leave blank to use clinic branding.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-1.5 pb-2">
                {TOKENS.map((t) => (
                  <Badge key={t} variant="secondary" className="font-mono text-[10px]">
                    {`{{${t}}}`}
                  </Badge>
                ))}
              </div>

              <Tabs defaultValue="header" className="w-full">
                <TabsList className="grid grid-cols-2 w-full">
                  <TabsTrigger value="header">Header HTML</TabsTrigger>
                  <TabsTrigger value="footer">Footer HTML</TabsTrigger>
                </TabsList>

                <TabsContent value="header" className="space-y-3 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Header Block HTML</span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setHeaderHtml(defaultHeader)}
                    >
                      <RotateCcw className="h-3 w-3 mr-1" /> Use Default
                    </Button>
                  </div>
                  <Textarea
                    value={headerHtml}
                    onChange={(e) => setHeaderHtml(e.target.value)}
                    rows={6}
                    placeholder="Leave blank to auto-generate from clinic branding…"
                    className="font-mono text-xs"
                  />
                </TabsContent>

                <TabsContent value="footer" className="space-y-3 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Footer / Signature Block HTML</span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setFooterHtml(defaultFooter)}
                    >
                      <RotateCcw className="h-3 w-3 mr-1" /> Use Default
                    </Button>
                  </div>
                  <Textarea
                    value={footerHtml}
                    onChange={(e) => setFooterHtml(e.target.value)}
                    rows={6}
                    placeholder="Leave blank to auto-generate doctor signature block…"
                    className="font-mono text-xs"
                  />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Live A4 Preview Mode */}
        <div className="xl:col-span-6 sticky top-4 space-y-3">
          <Card className="border-border shadow-md">
            <CardHeader className="pb-3 border-b">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Eye className="h-4 w-4 text-primary" />
                    Live A4 Preview Mode
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Reacts in real time to sliders and tick marks.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <Label htmlFor="toggle-guides" className="text-xs cursor-pointer text-muted-foreground">
                      Guides
                    </Label>
                    <Switch
                      id="toggle-guides"
                      checked={showGuides}
                      onCheckedChange={setShowGuides}
                    />
                  </div>
                </div>
              </div>

              {/* Status Badges */}
              <div className="flex flex-wrap gap-1.5 pt-2">
                <Badge variant="outline" className="text-[10px] font-mono">
                  Top: {margins.top}mm
                </Badge>
                <Badge variant="outline" className="text-[10px] font-mono">
                  Sides: {margins.left}mm / {margins.right}mm
                </Badge>
                {margins.offset_y_mm !== 0 && (
                  <Badge variant="outline" className="text-[10px] font-mono text-primary">
                    Offset Y: {margins.offset_y_mm}mm
                  </Badge>
                )}
                {preprintedStationery ? (
                  <Badge variant="secondary" className="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    Pre-printed Paper
                  </Badge>
                ) : showHeader ? (
                  <Badge variant="secondary" className="text-[10px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    Header: ON
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">
                    Header: OFF
                  </Badge>
                )}
                <Badge variant="secondary" className="text-[10px]">
                  Footer: {showFooter ? 'ON' : 'OFF'}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="pt-4">
              <LetterheadPreview
                data={previewData}
                artworkUrl={activeLetterhead?.url ?? null}
                margins={margins}
                showHeader={showHeader}
                showFooter={showFooter}
                preprintedStationery={preprintedStationery}
                showGuides={showGuides}
                rxStyle={rxStyle}
                onDiagramMove={(id, x, y) =>
                  setRxStyle((s) => ({
                    ...s,
                    body_diagrams: s.body_diagrams.map((d) => (d.id === id ? { ...d, x, y } : d)),
                  }))
                }
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default PrescriptionTemplateSettings;
