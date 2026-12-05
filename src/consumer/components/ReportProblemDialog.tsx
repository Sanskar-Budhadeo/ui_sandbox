import { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Upload, X, Bug, Smartphone, Info, Camera } from 'lucide-react';
import { captureNativeScreenshot, isNativeScreenshotAvailable } from '@/lib/nativeScreenshot';
import { crashReporter } from '@/lib/crashReporter';
import { ConsumerSheet } from '@/consumer/components/ConsumerSheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

// ============================================================
// Device & app context helpers
// ============================================================
function detectDeviceInfo() {
  const ua = navigator.userAgent;
  const platform =
    (navigator as any).userAgentData?.platform || navigator.platform || 'Unknown';
  const language = navigator.language;
  const screen = `${window.screen.width}×${window.screen.height} @${window.devicePixelRatio}x`;
  const viewport = `${window.innerWidth}×${window.innerHeight}`;
  const online = navigator.onLine;
  const cookies = navigator.cookieEnabled;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
  const isTablet = /iPad|Tablet/i.test(ua);
  const deviceType = isTablet ? 'Tablet' : isMobile ? 'Mobile' : 'Desktop';

  let browser = 'Unknown';
  if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/Chrome\//.test(ua)) browser = 'Chrome';
  else if (/Safari\//.test(ua)) browser = 'Safari';
  else if (/Firefox\//.test(ua)) browser = 'Firefox';

  return {
    deviceType,
    platform,
    browser,
    userAgent: ua,
    language,
    screen,
    viewport,
    online,
    cookies,
    timezone: tz,
  };
}

function getAppVersion() {
  const v = (import.meta.env.VITE_APP_VERSION as string) || '2.4.1';
  const build = (import.meta.env.MODE as string) || 'development';
  return `v${v} (${build})`;
}

// ============================================================
// Validation
// ============================================================
const reportSchema = z.object({
  category: z.enum(['account', 'scan', 'billing', 'other'], {
    required_error: 'Please select a category',
  }),
  severity: z.enum(['low', 'medium', 'high'], {
    required_error: 'Please select severity',
  }),
  subject: z
    .string()
    .trim()
    .min(5, 'Subject must be at least 5 characters')
    .max(120, 'Subject must be less than 120 characters'),
  description: z
    .string()
    .trim()
    .min(20, 'Please describe the problem (at least 20 characters)')
    .max(2000, 'Description must be less than 2000 characters'),
  stepsToReproduce: z
    .string()
    .trim()
    .max(1000, 'Steps must be less than 1000 characters')
    .optional()
    .or(z.literal('')),
});

type ReportFormData = z.infer<typeof reportSchema>;

interface ReportProblemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const MAX_FILES = 3;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const SEVERITY_TO_PRIORITY: Record<'low' | 'medium' | 'high', 'low' | 'medium' | 'high'> = {
  low: 'low',
  medium: 'medium',
  high: 'high',
};

export function ReportProblemDialog({ open, onOpenChange }: ReportProblemDialogProps) {
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  const deviceInfo = useMemo(detectDeviceInfo, [open]);
  const appVersion = useMemo(getAppVersion, [open]);
  const pageUrl = typeof window !== 'undefined' ? window.location.href : '';

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ReportFormData>({
    resolver: zodResolver(reportSchema),
    defaultValues: {
      category: undefined,
      severity: 'medium',
      subject: '',
      description: '',
      stepsToReproduce: '',
    },
  });

  const selectedCategory = watch('category');
  const selectedSeverity = watch('severity');

  const handleFilesAdded = (incoming: FileList | null) => {
    if (!incoming) return;
    const next: File[] = [...files];
    const nextPreviews: string[] = [...previews];

    Array.from(incoming).forEach((f) => {
      if (next.length >= MAX_FILES) return;
      if (!f.type.startsWith('image/')) {
        toast({
          title: 'Only image files',
          description: `${f.name} is not an image.`,
          variant: 'destructive',
        });
        return;
      }
      if (f.size > MAX_FILE_SIZE) {
        toast({
          title: 'File too large',
          description: `${f.name} exceeds 5 MB.`,
          variant: 'destructive',
        });
        return;
      }
      next.push(f);
      nextPreviews.push(URL.createObjectURL(f));
    });

    setFiles(next);
    setPreviews(nextPreviews);
  };

  const removeFile = (index: number) => {
    URL.revokeObjectURL(previews[index]);
    setFiles(files.filter((_, i) => i !== index));
    setPreviews(previews.filter((_, i) => i !== index));
  };

  const uploadScreenshots = async (ticketId: string): Promise<string[]> => {
    if (!files.length || !user) return [];
    const uploaded: string[] = [];
    for (const file of files) {
      const ext = (file.name.split('.').pop() || 'png').toLowerCase();
      const path = `${user.id}/${ticketId}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage
        .from('support-attachments')
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error) {
        console.warn('[ReportProblemDialog] screenshot upload failed:', error.message);
        continue;
      }
      uploaded.push(path);
    }
    return uploaded;
  };

  const onSubmit = async (data: ReportFormData) => {
    if (!user) {
      toast({
        title: 'Login required',
        description: 'Please sign in to report a problem.',
        variant: 'destructive',
      });
      return;
    }
    setSubmitting(true);

    const stepsBlock = data.stepsToReproduce
      ? `\n\nSteps to reproduce:\n${data.stepsToReproduce}`
      : '';
    const fullMessage = `${data.description}${stepsBlock}\n\n— Submitted from ${pageUrl}`;

    try {
      const recentCrashes = crashReporter.getRecentCrashes();
      const enrichedDevice = {
        ...deviceInfo,
        ...(recentCrashes.length ? { recentCrashes } : {}),
      };

      const { data: inserted, error } = await supabase
        .from('support_tickets')
        .insert({
          user_id: user.id,
          category: data.category,
          subject: `[BUG] ${data.subject}`,
          message: fullMessage,
          status: 'pending',
          priority: SEVERITY_TO_PRIORITY[data.severity],
          device_info: enrichedDevice,
          app_version: appVersion,
        } as any)
        .select('id')
        .single();

      if (error) throw error;

      let screenshotPaths: string[] = [];
      if (files.length && inserted?.id) {
        screenshotPaths = await uploadScreenshots(inserted.id);
        if (screenshotPaths.length) {
          await supabase
            .from('support_tickets')
            .update({ screenshots: screenshotPaths } as any)
            .eq('id', inserted.id);
        }
      }

      // Fire-and-forget admin notification
      if (inserted?.id) {
        supabase.functions
          .invoke('notify-bug-report', { body: { ticketId: inserted.id } })
          .catch((e) => console.warn('[ReportProblemDialog] notify failed:', e?.message));
      }

      toast({
        title: 'Bug report submitted',
        description: "Thanks! Our team will review it within 24 hours.",
      });

      previews.forEach(URL.revokeObjectURL);
      setPreviews([]);
      setFiles([]);
      reset();
      onOpenChange(false);
    } catch (err: any) {
      console.error('[ReportProblemDialog] submit failed:', err);
      toast({
        title: 'Could not submit',
        description: err?.message || 'Please try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    previews.forEach(URL.revokeObjectURL);
    setPreviews([]);
    setFiles([]);
    reset();
    onOpenChange(false);
  };

  const formId = 'report-problem-form';

  return (
    <ConsumerSheet
      open={open}
      onOpenChange={(o) => (o ? onOpenChange(true) : handleClose())}
      dismissible={!submitting}
      desktopMaxWidth="sm:max-w-[560px]"
      title="Report a problem"
      icon={<Bug className="h-5 w-5 text-destructive" />}
      description="Tell us what went wrong. We'll auto-attach your device and app details so we can debug faster."
      footer={
        <>
          <Button type="button" variant="outline" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting…
              </>
            ) : (
              <>
                <Bug className="mr-2 h-4 w-4" />
                Submit report
              </>
            )}
          </Button>
        </>
      }
    >
        <form id={formId} onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select
                value={selectedCategory}
                onValueChange={(v) =>
                  setValue('category', v as ReportFormData['category'], { shouldValidate: true })
                }
              >
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Choose…" />
                </SelectTrigger>
                <SelectContent className="bg-background">
                  <SelectItem value="account">Account & Profile</SelectItem>
                  <SelectItem value="scan">Scan & Analysis</SelectItem>
                  <SelectItem value="billing">Subscription & Billing</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
              {errors.category && (
                <p className="text-xs text-destructive">{errors.category.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="severity">Severity</Label>
              <Select
                value={selectedSeverity}
                onValueChange={(v) =>
                  setValue('severity', v as ReportFormData['severity'], { shouldValidate: true })
                }
              >
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-background">
                  <SelectItem value="low">Low — minor inconvenience</SelectItem>
                  <SelectItem value="medium">Medium — feature unusable</SelectItem>
                  <SelectItem value="high">High — blocks me completely</SelectItem>
                </SelectContent>
              </Select>
              {errors.severity && (
                <p className="text-xs text-destructive">{errors.severity.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject">Subject</Label>
            <Input
              id="subject"
              placeholder="Short summary (e.g. 'Skin scan stuck on uploading')"
              {...register('subject')}
              disabled={submitting}
            />
            {errors.subject && (
              <p className="text-xs text-destructive">{errors.subject.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">What happened?</Label>
            <Textarea
              id="description"
              placeholder="Describe the problem in detail…"
              rows={4}
              {...register('description')}
              disabled={submitting}
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="stepsToReproduce">
              Steps to reproduce{' '}
              <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <Textarea
              id="stepsToReproduce"
              placeholder={'1. Open Reports tab\n2. Tap on…\n3. See error'}
              rows={3}
              {...register('stepsToReproduce')}
              disabled={submitting}
            />
            {errors.stepsToReproduce && (
              <p className="text-xs text-destructive">{errors.stepsToReproduce.message}</p>
            )}
          </div>

          {/* Screenshots */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              Screenshots{' '}
              <span className="text-muted-foreground font-normal text-xs">
                ({files.length}/{MAX_FILES})
              </span>
            </Label>
            <div className="flex flex-wrap gap-2">
              {previews.map((src, i) => (
                <div
                  key={src}
                  className="relative h-20 w-20 rounded-lg overflow-hidden border border-border"
                >
                  <img
                    src={src}
                    alt={`Screenshot ${i + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeFile(i)}
                    className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full bg-background/90 border border-border flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground transition-colors"
                    aria-label="Remove screenshot"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {files.length < MAX_FILES && (
                <label className="h-20 w-20 rounded-lg border-2 border-dashed border-border bg-muted/30 hover:bg-muted/60 cursor-pointer flex flex-col items-center justify-center text-muted-foreground transition-colors">
                  <Upload className="h-4 w-4 mb-1" />
                  <span className="text-[10px]">Add</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFilesAdded(e.target.files)}
                    disabled={submitting}
                  />
                </label>
              )}
              {files.length < MAX_FILES && isNativeScreenshotAvailable() && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    const f = await captureNativeScreenshot();
                    if (f) {
                      const dt = new DataTransfer();
                      dt.items.add(f);
                      handleFilesAdded(dt.files);
                    } else {
                      toast({ title: 'Could not capture screen', variant: 'destructive' });
                    }
                  }}
                  className="h-20 w-20 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 cursor-pointer flex flex-col items-center justify-center text-primary transition-colors"
                >
                  <Camera className="h-4 w-4 mb-1" />
                  <span className="text-[10px]">Capture</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">PNG, JPG up to 5 MB each.</p>
          </div>

          {/* Auto-attached context preview */}
          <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Info className="h-3.5 w-3.5" />
              Auto-attached to this report
            </div>
            <dl className="grid grid-cols-[88px_1fr] gap-x-3 gap-y-1 text-[11px]">
              <dt className="text-muted-foreground">App</dt>
              <dd className="text-foreground font-mono">{appVersion}</dd>
              <dt className="text-muted-foreground">Device</dt>
              <dd className="text-foreground flex items-center gap-1">
                <Smartphone className="h-3 w-3" />
                {deviceInfo.deviceType} · {deviceInfo.platform} · {deviceInfo.browser}
              </dd>
              <dt className="text-muted-foreground">Screen</dt>
              <dd className="text-foreground font-mono">{deviceInfo.screen}</dd>
              <dt className="text-muted-foreground">Page</dt>
              <dd className="text-foreground truncate font-mono">{pageUrl}</dd>
            </dl>
          </div>

        </form>
    </ConsumerSheet>
  );
}

export default ReportProblemDialog;
