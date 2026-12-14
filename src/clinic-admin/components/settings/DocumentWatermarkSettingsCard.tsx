import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Loader2,
  Save,
  Stamp,
  Eye,
  AlertCircle,
  Image as ImageIcon,
  Type,
  RotateCcw,
  UploadCloud,
  Upload,
  Trash2,
  RotateCw,
  Grid3X3,
  Crosshair,
  FileImage,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  useClinicWatermarkSettings,
  WATERMARK_DOCUMENT_TYPES,
  DEFAULT_WATERMARK_SETTINGS,
  type DocumentWatermarkSettings,
  type DocumentWatermarkTypes,
} from '@/hooks/useClinicWatermarkSettings';
import { useClinicSettingsPermission } from '@/clinic-admin/hooks/useClinicSettingsPermission';

interface Props {
  clinicId: string | null;
}

export function DocumentWatermarkSettingsCard({ clinicId }: Props) {
  const { canEdit, loading: permissionLoading, reason } = useClinicSettingsPermission(clinicId);
  const { settings, clinicName, clinicLogoUrl, isLoading, isSaving, saveSettings } = useClinicWatermarkSettings(clinicId);

  const [draft, setDraft] = useState<DocumentWatermarkSettings>(settings);
  const [hasChanges, setHasChanges] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (settings) {
      setDraft(settings);
      setHasChanges(false);
    }
  }, [settings]);

  const updateDraft = (patch: Partial<DocumentWatermarkSettings>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      setHasChanges(true);
      return next;
    });
  };

  const updateDocType = (key: keyof DocumentWatermarkTypes, value: boolean) => {
    setDraft((prev) => {
      const nextTypes = { ...prev.document_types, [key]: value };
      setHasChanges(true);
      return { ...prev, document_types: nextTypes };
    });
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !clinicId) return;

    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      toast.error('Unsupported image format. Please upload PNG, JPG, SVG, or WEBP.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size exceeds the 5 MB limit.');
      return;
    }

    setIsUploadingImage(true);
    try {
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'png';
      const filePath = `clinic-watermarks/${clinicId}/wm-${Date.now()}.${fileExt}`;

      const { data, error } = await supabase.storage
        .from('doctor-branding')
        .upload(filePath, file, { cacheControl: '3600', upsert: true });

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from('doctor-branding')
        .getPublicUrl(data.path);

      updateDraft({ source: 'custom_image', custom_image_url: publicUrl });
      toast.success('Watermark image uploaded successfully! Click "Save Settings" to apply.');
    } catch (err: any) {
      console.error('Failed to upload custom watermark image:', err);
      toast.error(err?.message || 'Failed to upload watermark image');
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveCustomImage = () => {
    updateDraft({ custom_image_url: null });
    toast.success('Watermark image removed. Click "Save Settings" to persist.');
  };

  const handleReset = () => {
    setDraft(settings);
    setHasChanges(false);
  };

  const handleSave = async () => {
    if (!canEdit) return;
    await saveSettings(draft);
    setHasChanges(false);
  };

  if (isLoading || permissionLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">Loading watermark configuration…</span>
        </CardContent>
      </Card>
    );
  }

  const displayText = draft.custom_text?.trim() || clinicName || 'CLINIC WATERMARK';
  const opacityVal = Math.max(4, Math.min(12, Math.round(draft.opacity ?? 7)));
  const currentAngle = typeof draft.angle === 'number' ? draft.angle : 45;
  const isCentered = draft.layout_mode === 'centered';

  const activePreviewImage =
    draft.source === 'custom_image'
      ? draft.custom_image_url
      : draft.source === 'logo'
      ? clinicLogoUrl
      : null;

  return (
    <div className="space-y-4">
      <Card className="border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <CardHeader className="pb-4 border-b border-stone-200 bg-[#FEFEFD]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2 text-slate-900">
                <Stamp className="h-4 w-4 text-slate-700" />
                Document &amp; Print Watermark
              </CardTitle>
              <CardDescription className="mt-0.5 text-xs text-stone-600">
                Configure background watermarks for printed and digital clinical documentation across your clinic.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 shrink-0">
              <span className="text-xs font-medium text-stone-700">
                {draft.enabled ? 'Enabled' : 'Disabled'}
              </span>
              <Switch
                id="watermark-enabled-toggle"
                checked={draft.enabled}
                disabled={!canEdit || isSaving}
                onCheckedChange={(enabled) => updateDraft({ enabled })}
                aria-label="Toggle document watermark"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-5">
          {!canEdit && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {reason || 'You have read-only access. Only Super Admins and Clinic Admins can edit watermark settings.'}
              </AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Settings Form Controls (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              {/* Source Selection: Logo vs Custom Image vs Custom Text */}
              <div className="rounded-xl border border-stone-200 p-4 space-y-3 bg-[#FCFCFB]">
                <Label className="text-sm font-semibold">Watermark Source</Label>
                <RadioGroup
                  value={draft.source}
                  disabled={!canEdit || !draft.enabled || isSaving}
                  onValueChange={(val: 'logo' | 'custom_image' | 'text') => updateDraft({ source: val })}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                >
                  <div className={`flex items-start space-x-2.5 p-3 rounded-lg border transition ${
                    draft.source === 'logo' ? 'border-primary bg-primary/5' : 'border-border bg-card'
                  }`}>
                    <RadioGroupItem value="logo" id="source-logo" className="mt-0.5" />
                    <Label htmlFor="source-logo" className="cursor-pointer space-y-1">
                      <div className="font-medium text-xs flex items-center gap-1.5">
                        <ImageIcon className="h-3.5 w-3.5 text-primary" /> Clinic Logo
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-tight">
                        Subtle monochrome clinic logo.
                      </p>
                    </Label>
                  </div>

                  <div className={`flex items-start space-x-2.5 p-3 rounded-lg border transition ${
                    draft.source === 'custom_image' ? 'border-primary bg-primary/5' : 'border-border bg-card'
                  }`}>
                    <RadioGroupItem value="custom_image" id="source-custom-image" className="mt-0.5" />
                    <Label htmlFor="source-custom-image" className="cursor-pointer space-y-1">
                      <div className="font-medium text-xs flex items-center gap-1.5">
                        <FileImage className="h-3.5 w-3.5 text-primary" /> Custom Image
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-tight">
                        Upload custom graphic or seal.
                      </p>
                    </Label>
                  </div>

                  <div className={`flex items-start space-x-2.5 p-3 rounded-lg border transition ${
                    draft.source === 'text' ? 'border-primary bg-primary/5' : 'border-border bg-card'
                  }`}>
                    <RadioGroupItem value="text" id="source-text" className="mt-0.5" />
                    <Label htmlFor="source-text" className="cursor-pointer space-y-1">
                      <div className="font-medium text-xs flex items-center gap-1.5">
                        <Type className="h-3.5 w-3.5 text-primary" /> Custom Text
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-tight">
                        Custom clinic text or disclaimer.
                      </p>
                    </Label>
                  </div>
                </RadioGroup>

                {/* Custom Image Upload Area */}
                {draft.source === 'custom_image' && (
                  <div className="pt-2 space-y-2">
                    <Label className="text-xs font-medium">Custom Watermark Graphic / Stamp</Label>
                    
                    {/* Hidden Native File Input */}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                      className="hidden"
                      onChange={handleImageFileChange}
                      disabled={!canEdit || !draft.enabled || isSaving || isUploadingImage}
                    />

                    {draft.custom_image_url ? (
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-lg border border-primary/30 bg-card">
                        <div className="flex items-center gap-3">
                          <div className="h-14 w-20 rounded border border-border bg-muted/40 p-1 flex items-center justify-center overflow-hidden">
                            <img
                              src={draft.custom_image_url}
                              alt="Custom Watermark"
                              className="max-h-full max-w-full object-contain filter grayscale contrast-125"
                            />
                          </div>
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300">
                                Active Custom Image
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Custom graphic ready for print &amp; PDF watermark.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={!canEdit || !draft.enabled || isSaving || isUploadingImage}
                            onClick={() => fileInputRef.current?.click()}
                            className="h-8 text-xs gap-1.5"
                          >
                            {isUploadingImage ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                            Replace Image
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={!canEdit || !draft.enabled || isSaving || isUploadingImage}
                            onClick={handleRemoveCustomImage}
                            className="h-8 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 gap-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={() => {
                          if (canEdit && draft.enabled && !isSaving && !isUploadingImage) {
                            fileInputRef.current?.click();
                          }
                        }}
                        className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 ${
                          canEdit && draft.enabled && !isSaving && !isUploadingImage
                            ? 'border-border hover:border-primary/60 hover:bg-primary/5 bg-card'
                            : 'border-border/50 bg-muted/30 cursor-not-allowed opacity-60'
                        }`}
                      >
                        {isUploadingImage ? (
                          <div className="flex flex-col items-center gap-2 py-2">
                            <Loader2 className="h-7 w-7 animate-spin text-primary" />
                            <span className="text-xs font-medium text-foreground">Uploading watermark image…</span>
                          </div>
                        ) : (
                          <>
                            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                              <UploadCloud className="h-5 w-5" />
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold text-foreground">
                                Click to upload custom watermark image
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                PNG, JPG, SVG, or WEBP (up to 5 MB). Best with transparent background.
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              className="h-7 text-xs mt-1"
                              disabled={!canEdit || !draft.enabled || isSaving}
                            >
                              Browse Files
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {draft.source === 'text' && (
                  <div className="pt-2 space-y-1.5">
                    <Label htmlFor="custom-watermark-text" className="text-xs font-medium">Custom Watermark Text</Label>
                    <Input
                      id="custom-watermark-text"
                      value={draft.custom_text ?? ''}
                      disabled={!canEdit || !draft.enabled || isSaving}
                      placeholder={clinicName || 'Enter watermark text (e.g. CLINIC NAME, CONFIDENTIAL)'}
                      onChange={(e) => updateDraft({ custom_text: e.target.value })}
                      className="h-9"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Leave empty to automatically fall back to clinic name: <strong>{clinicName || 'Your Clinic'}</strong>
                    </p>
                  </div>
                )}

                {draft.source === 'logo' && !clinicLogoUrl && (
                  <p className="text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 p-2.5 rounded-lg border border-amber-200">
                    No clinic logo uploaded yet. Upload one in Profile &amp; Logo, or text fallback will be used.
                  </p>
                )}
              </div>

              {/* Opacity Slider (4% to 12%, default 7%) */}
              <div className="rounded-xl border border-stone-200 p-4 space-y-2.5 bg-[#FCFCFB]">
                <div className="flex items-center justify-between">
                  <Label htmlFor="opacity-slider" className="text-sm font-semibold">
                    Watermark Opacity
                  </Label>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono text-xs font-semibold px-2">
                      {opacityVal}%
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">(Range: 4% – 12%)</span>
                  </div>
                </div>

                <Slider
                  id="opacity-slider"
                  value={[opacityVal]}
                  min={4}
                  max={12}
                  step={1}
                  disabled={!canEdit || !draft.enabled || isSaving}
                  onValueChange={([val]) => updateDraft({ opacity: val })}
                  className="py-2"
                />

                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Subtle (4%)</span>
                  <span>Default (7%)</span>
                  <span>Prominent (12%)</span>
                </div>
              </div>

              {/* Orientation & Layout Editable Panel */}
              <div className="rounded-xl border border-stone-200 p-4 space-y-3.5 bg-[#FCFCFB]">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-semibold flex items-center gap-1.5">
                      <RotateCw className="h-4 w-4 text-primary" /> Orientation &amp; Layout
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Choose pattern arrangement and rotation angle for your watermark.
                    </p>
                  </div>
                  <Badge variant="outline" className="font-mono text-xs font-semibold px-2">
                    {currentAngle}° &bull; {isCentered ? 'Single Centered' : 'Repeating Grid'}
                  </Badge>
                </div>

                {/* Pattern Layout Arrangement Toggle */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">Pattern Layout</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={!isCentered ? 'default' : 'outline'}
                      disabled={!canEdit || !draft.enabled || isSaving}
                      onClick={() => updateDraft({ layout_mode: 'repeating' })}
                      className="text-xs h-9 justify-center gap-1.5"
                    >
                      <Grid3X3 className="h-3.5 w-3.5" /> Repeating Grid
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={isCentered ? 'default' : 'outline'}
                      disabled={!canEdit || !draft.enabled || isSaving}
                      onClick={() => updateDraft({ layout_mode: 'centered' })}
                      className="text-xs h-9 justify-center gap-1.5"
                    >
                      <Crosshair className="h-3.5 w-3.5" /> Single Centered
                    </Button>
                  </div>
                </div>

                {/* Rotation Angle: Preset Chips + Slider */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="angle-slider" className="text-xs font-medium text-muted-foreground">
                      Rotation Angle ({currentAngle}°)
                    </Label>
                    {/* Preset Angle Buttons */}
                    <div className="flex items-center gap-1 flex-wrap">
                      {[
                        { label: '-45°', val: -45 },
                        { label: '0°', val: 0 },
                        { label: '30°', val: 30 },
                        { label: '45°', val: 45 },
                        { label: '-90°', val: -90 },
                      ].map((preset) => (
                        <button
                          key={preset.val}
                          type="button"
                          disabled={!canEdit || !draft.enabled || isSaving}
                          onClick={() => updateDraft({ angle: preset.val })}
                          className={`px-2 py-0.5 rounded text-[11px] font-mono border transition ${
                            currentAngle === preset.val
                              ? 'bg-primary text-primary-foreground border-primary font-semibold'
                              : 'bg-background hover:bg-muted text-muted-foreground border-border'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <Slider
                    id="angle-slider"
                    value={[currentAngle]}
                    min={-90}
                    max={90}
                    step={5}
                    disabled={!canEdit || !draft.enabled || isSaving}
                    onValueChange={([val]) => updateDraft({ angle: val })}
                    className="py-1"
                  />

                  <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                    <span>-90° (Vertical)</span>
                    <span>-45°</span>
                    <span>0° (Horizontal)</span>
                    <span>+45°</span>
                    <span>+90° (Vertical)</span>
                  </div>
                </div>
              </div>

              {/* Document Type Toggles (8 Toggles) */}
              <div className="rounded-xl border border-stone-200 p-4 space-y-3 bg-[#FCFCFB]">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-sm font-semibold">Apply Watermark To Documents</Label>
                    <p className="text-xs text-muted-foreground">
                      Select which document formats will carry the watermark when printed or exported as PDF.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs px-2"
                      disabled={!canEdit || !draft.enabled || isSaving}
                      onClick={() => {
                        const allOn: DocumentWatermarkTypes = {
                          invoices: true,
                          prescriptions: true,
                          consents: true,
                          patient_intake_forms: true,
                          diagnostic_reports: true,
                          dermatoscope_reports: true,
                          hair_trichoscopy_reports: true,
                          case_sheets: true,
                        };
                        updateDraft({ document_types: allOn });
                      }}
                    >
                      All On
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs px-2"
                      disabled={!canEdit || !draft.enabled || isSaving}
                      onClick={() => {
                        const allOff: DocumentWatermarkTypes = {
                          invoices: false,
                          prescriptions: false,
                          consents: false,
                          patient_intake_forms: false,
                          diagnostic_reports: false,
                          dermatoscope_reports: false,
                          hair_trichoscopy_reports: false,
                          case_sheets: false,
                        };
                        updateDraft({ document_types: allOff });
                      }}
                    >
                      All Off
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {WATERMARK_DOCUMENT_TYPES.map(({ key, label, description }) => {
                    const isChecked = !!draft.document_types?.[key];
                    return (
                      <div
                        key={key}
                        className={`flex items-start justify-between p-2.5 rounded-lg border transition ${
                          isChecked && draft.enabled
                            ? 'border-primary/40 bg-card'
                            : 'border-border bg-muted/30 opacity-70'
                        }`}
                      >
                        <div className="pr-2 space-y-0.5">
                          <Label
                            htmlFor={`toggle-${key}`}
                            className="text-xs font-medium cursor-pointer block leading-snug"
                          >
                            {label}
                          </Label>
                          <p className="text-[10px] text-muted-foreground line-clamp-1">{description}</p>
                        </div>
                        <Switch
                          id={`toggle-${key}`}
                          checked={isChecked}
                          disabled={!canEdit || !draft.enabled || isSaving}
                          onCheckedChange={(val) => updateDocType(key, val)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Live Interactive Preview (5 cols sticky) */}
            <div className="lg:col-span-5 lg:sticky lg:top-3 rounded-xl border border-stone-200 bg-[#FCFCFB] p-3.5 space-y-3">
              <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
                <Label className="text-sm font-semibold flex items-center gap-1.5 text-slate-900">
                  <Eye className="h-4 w-4 text-emerald-600" /> Live Document Preview
                </Label>
                <span className="text-[11px] text-stone-600 font-mono">
                  {draft.enabled ? `A4 (${opacityVal}% opacity)` : 'Watermark inactive'}
                </span>
              </div>

              {/* Mock A4 Page with Watermark Overlay */}
              <div className="w-full max-w-[400px] mx-auto bg-white dark:bg-zinc-900 border border-stone-200 shadow-[0_2px_10px_rgba(0,0,0,0.05)] rounded-xl overflow-hidden relative p-5 flex flex-col min-h-[360px] select-none text-zinc-900 dark:text-zinc-100">
                {/* Mock Document Header */}
                <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3 mb-3 z-10 relative">
                  <div className="space-y-1">
                    <div className="h-3.5 w-28 bg-zinc-300 dark:bg-zinc-700 rounded" />
                    <div className="h-2 w-36 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  </div>
                  <div className="h-8 w-8 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                </div>

                {/* Mock Document Content / Skeleton lines */}
                <div className="space-y-2.5 z-10 relative flex-1">
                  <div className="h-2.5 w-3/4 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  <div className="h-2.5 w-1/2 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="h-10 bg-zinc-100 dark:bg-zinc-800/60 rounded border border-zinc-200/60 dark:border-zinc-800" />
                    <div className="h-10 bg-zinc-100 dark:bg-zinc-800/60 rounded border border-zinc-200/60 dark:border-zinc-800" />
                  </div>
                  <div className="h-2 w-full bg-zinc-200 dark:bg-zinc-800 rounded mt-3" />
                  <div className="h-2 w-5/6 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  <div className="h-2 w-4/6 bg-zinc-200 dark:bg-zinc-800 rounded" />
                </div>

                {/* Mock Document Footer */}
                <div className="border-t border-zinc-200 dark:border-zinc-800 pt-3 mt-4 flex items-center justify-between z-10 relative text-[10px] text-zinc-400">
                  <span>Dr. Treating Physician</span>
                  <span>Page 1 of 1</span>
                </div>

                {/* Watermark Layer (Honors angle, layout mode, and source image) */}
                {draft.enabled && (
                  <div
                    className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden z-0"
                    style={{ opacity: opacityVal / 100 }}
                  >
                    {isCentered ? (
                      /* Single Centered Emblem / Text */
                      <div
                        className="flex items-center justify-center p-4 transition-transform duration-200"
                        style={{ transform: `rotate(${currentAngle}deg)` }}
                      >
                        {activePreviewImage ? (
                          <img
                            src={activePreviewImage}
                            alt=""
                            className="max-h-36 max-w-[220px] object-contain filter grayscale contrast-125"
                          />
                        ) : (
                          <div className="text-center font-bold tracking-widest text-2xl uppercase whitespace-nowrap text-zinc-950 dark:text-zinc-50">
                            {displayText}
                          </div>
                        )}
                      </div>
                    ) : (
                      /* Repeating Grid Layout */
                      <div
                        className="flex flex-col items-center justify-center gap-10 w-[140%] transition-transform duration-200"
                        style={{ transform: `rotate(${currentAngle}deg)` }}
                      >
                        {activePreviewImage ? (
                          <>
                            <div className="flex items-center justify-center gap-10">
                              <img
                                src={activePreviewImage}
                                alt=""
                                className="h-14 w-28 object-contain filter grayscale contrast-125"
                              />
                              <img
                                src={activePreviewImage}
                                alt=""
                                className="h-14 w-28 object-contain filter grayscale contrast-125"
                              />
                            </div>
                            <div className="flex items-center justify-center gap-10">
                              <img
                                src={activePreviewImage}
                                alt=""
                                className="h-14 w-28 object-contain filter grayscale contrast-125"
                              />
                              <img
                                src={activePreviewImage}
                                alt=""
                                className="h-14 w-28 object-contain filter grayscale contrast-125"
                              />
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-center font-bold tracking-widest text-lg uppercase whitespace-nowrap text-zinc-950 dark:text-zinc-50">
                              {displayText}
                            </div>
                            <div className="text-center font-bold tracking-widest text-lg uppercase whitespace-nowrap text-zinc-950 dark:text-zinc-50">
                              {displayText}
                            </div>
                            <div className="text-center font-bold tracking-widest text-lg uppercase whitespace-nowrap text-zinc-950 dark:text-zinc-50">
                              {displayText}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <p className="text-[11px] text-stone-600 text-center">
                Preview simulates A4 portrait print with {draft.enabled ? `${opacityVal}% opacity at ${currentAngle}° (${isCentered ? 'single centered' : 'repeating grid'})` : 'no watermark'}.
              </p>
            </div>
          </div>
        </CardContent>

        {/* Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-6 py-3.5">
          <p className="text-xs text-stone-600">Apply watermark settings across all selected clinic documents.</p>
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!hasChanges || isSaving || !canEdit}
              onClick={handleReset}
              className="gap-1.5 border-stone-200 bg-white"
            >
              <RotateCcw className="h-4 w-4" /> Discard Changes
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!hasChanges || isSaving || !canEdit}
              onClick={handleSave}
              className="gap-1.5 min-w-[130px] bg-slate-900 hover:bg-slate-800 text-white"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Changes
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
