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
    <div className="space-y-4">
      <RxSectionsAdminCard clinicId={clinicId} />

      {/* Unified Branding Bar with integrated Branch Scope */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FEFEFD] px-5 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight flex items-center gap-2 text-slate-900">
            <FileText className="h-4 w-4 text-slate-700 shrink-0" />
            PDF &amp; Prescription Branding Settings
          </h2>
          <p className="text-xs text-stone-600 mt-0.5">
            Configure letterhead margins, header/footer inclusion, print styling, and preview live on A4.
          </p>
        </div>
        {branches.length > 0 && (
          <div className="flex items-center gap-2">
            <Label className="text-xs text-stone-600 whitespace-nowrap">Branch View:</Label>
            <Select value={selectedBranchId} onValueChange={setSelectedBranchId}>
              <SelectTrigger className="h-9 w-52 text-xs bg-white border-stone-200">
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
      </div>

      {/* Main Split Workbench: Tabbed Controls Left (7 cols), Sticky Live Preview Right (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7">
          <Card className="border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
            <Tabs defaultValue="visibility" className="w-full">
              <div className="border-b border-stone-200 bg-[#FEFEFD] px-4 py-2.5">
                <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto bg-stone-100/90 p-1">
                  <TabsTrigger value="visibility" className="text-xs py-1.5">
                    Visibility &amp; Style
                  </TabsTrigger>
                  <TabsTrigger value="margins" className="text-xs py-1.5">
                    Margins &amp; Offsets
                  </TabsTrigger>
                  <TabsTrigger value="artwork" className="text-xs py-1.5">
                    Letterhead Artwork
                  </TabsTrigger>
                  <TabsTrigger value="html" className="text-xs py-1.5">
                    Custom HTML
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="visibility" className="m-0 p-4 space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-800">
                    <CheckCircle2 className="h-4 w-4 text-slate-700" />
                    Header &amp; Footer Visibility
                  </div>

                  {/* Header Tick Mark */}
                  <label
                    htmlFor="chk-header"
                    className="flex items-start gap-3 p-3 rounded-lg border border-stone-200 bg-[#FCFCFB] hover:bg-stone-50 transition-colors cursor-pointer"
                  >
                    <Checkbox
                      id="chk-header"
                      checked={showHeader && !preprintedStationery}
                      disabled={preprintedStationery}
                      onCheckedChange={(checked) => setShowHeader(!!checked)}
                      className="mt-0.5 shrink-0"
                    />
                    <div className="space-y-0.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-slate-900">
                          Include Digital Clinic Header
                        </span>
                        {showHeader && !preprintedStationery && (
                          <Badge variant="outline" className="text-[10px] text-emerald-700 border-emerald-600/30 bg-white">
                            Active
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-stone-600">
                        Prints clinic logo, address, contact, and doctor details at the top of the prescription.
                      </p>
                    </div>
                  </label>

                  {/* Footer Tick Mark */}
                  <label
                    htmlFor="chk-footer"
                    className="flex items-start gap-3 p-3 rounded-lg border border-stone-200 bg-[#FCFCFB] hover:bg-stone-50 transition-colors cursor-pointer"
                  >
                    <Checkbox
                      id="chk-footer"
                      checked={showFooter}
                      onCheckedChange={(checked) => setShowFooter(!!checked)}
                      className="mt-0.5 shrink-0"
                    />
                    <div className="space-y-0.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-slate-900">
                          Include Digital Clinic Footer / Signature
                        </span>
                        {showFooter && (
                          <Badge variant="outline" className="text-[10px] text-emerald-700 border-emerald-600/30 bg-white">
                            Active
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-stone-600">
                        Prints the treating doctor&apos;s signature box, qualification, registration number, and disclaimer.
                      </p>
                    </div>
                  </label>

                  {/* Pre-printed Stationery Mode */}
                  <div className="flex items-center justify-between gap-4 p-3 rounded-lg border border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10 transition-colors">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <Label htmlFor="chk-preprinted" className="font-medium cursor-pointer text-sm text-foreground">
                          Pre-printed Letterhead Paper Mode
                        </Label>
                        <Badge variant="secondary" className="text-[10px] bg-amber-500/20 text-amber-700 dark:text-amber-300 border-none">
                          Stationery
                        </Badge>
                      </div>
                      <p className="text-xs text-stone-600">
                        Suppresses digital header and reserves top clearance margin for physical pre-printed paper.
                      </p>
                    </div>
                    <Switch
                      id="chk-preprinted"
                      className="shrink-0"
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

                <Separator className="bg-stone-200" />

                <RxStyleSettingsCard value={rxStyle} onChange={setRxStyle} embedded />
              </TabsContent>

              <TabsContent value="margins" className="m-0 p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <Sliders className="h-4 w-4 text-slate-700" />
                      Slider Margins &amp; Clearance Offsets
                    </h3>
                    <p className="text-xs text-stone-600">
                      Adjust A4 print margins (mm) and watch the live preview respond beside you.
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleResetDefaults} className="h-8 gap-1 text-xs border-stone-200">
                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Top Margin Slider */}
                  <div className="space-y-1.5 p-3 rounded-lg bg-[#FCFCFB] border border-stone-200">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold">Top Margin (mm)</Label>
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          min={0}
                          max={120}
                          value={margins.top}
                          onChange={(e) => setMargins((m) => ({ ...m, top: Number(e.target.value) || 0 }))}
                          className="h-7 w-16 text-right font-mono text-xs bg-white border-stone-200"
                        />
                        <span className="text-xs text-stone-600">mm</span>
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
                    <p className="text-[11px] text-stone-600">
                      {preprintedStationery
                        ? 'Clearance above text on pre-printed stationery (recommended: 45–65mm).'
                        : 'Top sheet edge before the header starts.'}
                    </p>
                  </div>

                  {/* Bottom Margin Slider */}
                  <div className="space-y-1.5 p-3 rounded-lg bg-[#FCFCFB] border border-stone-200">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold">Bottom Margin (mm)</Label>
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={margins.bottom}
                          onChange={(e) => setMargins((m) => ({ ...m, bottom: Number(e.target.value) || 0 }))}
                          className="h-7 w-16 text-right font-mono text-xs bg-white border-stone-200"
                        />
                        <span className="text-xs text-stone-600">mm</span>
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
                    <p className="text-[11px] text-stone-600">Footer clearance below printed prescription content.</p>
                  </div>

                  {/* Left Margin Slider */}
                  <div className="space-y-1.5 p-3 rounded-lg bg-[#FCFCFB] border border-stone-200">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold">Left Margin</Label>
                      <span className="text-xs font-mono tabular-nums font-medium text-slate-800">{margins.left} mm</span>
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
                  <div className="space-y-1.5 p-3 rounded-lg bg-[#FCFCFB] border border-stone-200">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold">Right Margin</Label>
                      <span className="text-xs font-mono tabular-nums font-medium text-slate-800">{margins.right} mm</span>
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

                  {/* Artwork Vertical Offset Y (mm) Slider */}
                  <div className="space-y-1.5 p-3 rounded-lg bg-[#FCFCFB] border border-stone-200">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold flex items-center gap-1.5">
                        <Layers className="h-3.5 w-3.5 text-slate-700" />
                        Artwork Vertical Offset (Y)
                      </Label>
                      <span className="text-xs font-mono tabular-nums font-medium text-slate-800">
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
                    <p className="text-[11px] text-stone-600">Shifts background artwork up (-) or down (+).</p>
                  </div>

                  {/* Artwork Opacity Slider */}
                  <div className="space-y-1.5 p-3 rounded-lg bg-[#FCFCFB] border border-stone-200">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold">Artwork Opacity</Label>
                      <span className="text-xs font-mono tabular-nums font-medium text-slate-800">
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
                    <p className="text-[11px] text-stone-600">Controls active background letterhead transparency.</p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="artwork" className="m-0 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <Layers className="h-4 w-4 text-slate-700" /> Letterhead artwork
                    </h3>
                    <p className="text-xs text-stone-600">
                      Upload clinic or branch-specific letterheads. Only one letterhead is active per scope; or disable all for plain paper.
                    </p>
                  </div>
                  {branches.length > 0 && (
                    <Badge variant="outline" className="text-xs border-stone-200 bg-[#FCFCFB]">
                      {selectedBranchId === 'all'
                        ? 'Scope: All branches'
                        : `Scope: ${branches.find((b: any) => b.id === selectedBranchId)?.branch_name ?? 'Branch'}`}
                    </Badge>
                  )}
                </div>

                <DocumentTemplateUploader
                  clinicId={clinicId}
                  category="letterhead"
                  defaultBranchId={selectedBranchId}
                  onChanged={() => {
                    queryClient.invalidateQueries({ queryKey: ['clinicActiveLetterhead'] });
                  }}
                />
              </TabsContent>

              <TabsContent value="html" className="m-0 p-4 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-slate-700" />
                    Custom HTML Templates
                  </h3>
                  <p className="text-xs text-stone-600">
                    Customize HTML structure and dynamic merge tags. Leave blank to use clinic branding.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {TOKENS.map((t) => (
                    <Badge key={t} variant="secondary" className="font-mono text-[10px] border border-stone-200 bg-[#FCFCFB]">
                      {`{{${t}}}`}
                    </Badge>
                  ))}
                </div>

                <Tabs defaultValue="header" className="w-full">
                  <TabsList className="grid grid-cols-2 w-full">
                    <TabsTrigger value="header">Header HTML</TabsTrigger>
                    <TabsTrigger value="footer">Footer HTML</TabsTrigger>
                  </TabsList>

                  <TabsContent value="header" className="space-y-2.5 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-stone-600">Header Block HTML</span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs border-stone-200"
                        onClick={() => setHeaderHtml(defaultHeader)}
                      >
                        <RotateCcw className="h-3 w-3 mr-1" /> Use Default
                      </Button>
                    </div>
                    <Textarea
                      value={headerHtml}
                      onChange={(e) => setHeaderHtml(e.target.value)}
                      rows={7}
                      placeholder="Leave blank to auto-generate from clinic branding…"
                      className="font-mono text-xs bg-white border-stone-200"
                    />
                  </TabsContent>

                  <TabsContent value="footer" className="space-y-2.5 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-stone-600">Footer / Signature Block HTML</span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs border-stone-200"
                        onClick={() => setFooterHtml(defaultFooter)}
                      >
                        <RotateCcw className="h-3 w-3 mr-1" /> Use Default
                      </Button>
                    </div>
                    <Textarea
                      value={footerHtml}
                      onChange={(e) => setFooterHtml(e.target.value)}
                      rows={7}
                      placeholder="Leave blank to auto-generate doctor signature block…"
                      className="font-mono text-xs bg-white border-stone-200"
                    />
                  </TabsContent>
                </Tabs>
              </TabsContent>
            </Tabs>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-5 py-3.5">
              <p className="text-xs text-stone-600">
                Save letterhead visibility, page margins, and prescription typography together.
              </p>
              <Button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending || !clinicId}
                className="gap-2 bg-slate-900 hover:bg-slate-800 text-white"
              >
                {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </Card>
        </div>

        {/* RIGHT COLUMN: Sticky Live A4 Preview synced cleanly across every setting tab */}
        <div className="lg:col-span-5 lg:sticky lg:top-3">
          <Card className="border-stone-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden">
            <CardHeader className="py-3 px-4 border-b border-stone-200 bg-[#FEFEFD] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-slate-900">
                    <Eye className="h-4 w-4 text-emerald-600" />
                    Live A4 Preview Mode
                  </CardTitle>
                  <CardDescription className="text-xs text-stone-600">
                    Stays pinned as you edit across all tabs.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 rounded-md border border-stone-200 bg-white px-2.5 py-1">
                  <Label htmlFor="toggle-guides" className="text-xs cursor-pointer text-stone-700">
                    Guides
                  </Label>
                  <Switch
                    id="toggle-guides"
                    checked={showGuides}
                    onCheckedChange={setShowGuides}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline" className="text-[10px] font-mono border-stone-200 bg-white">
                  Top: {margins.top}mm
                </Badge>
                <Badge variant="outline" className="text-[10px] font-mono border-stone-200 bg-white">
                  Sides: {margins.left}mm / {margins.right}mm
                </Badge>
                {margins.offset_y_mm !== 0 && (
                  <Badge variant="outline" className="text-[10px] font-mono border-stone-200 bg-white text-emerald-700">
                    Offset Y: {margins.offset_y_mm}mm
                  </Badge>
                )}
                {preprintedStationery ? (
                  <Badge variant="secondary" className="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    Pre-printed Paper
                  </Badge>
                ) : showHeader ? (
                  <Badge variant="secondary" className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200">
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

            <CardContent className="p-3 bg-white">
              <LetterheadPreview
                compactFrame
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
