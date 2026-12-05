import { useState } from 'react';
import { Upload, Loader2, FileText, Trash2, ExternalLink } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface Props {
  orderId: string;
  patientId: string;
  clinicId?: string | null;
  existingUrls?: string[];
  onChange?: (urls: string[]) => void;
  disabled?: boolean;
}

const MAX_SIZE_MB = 10;
const ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

export function LabReportUploader({
  orderId,
  patientId,
  clinicId,
  existingUrls = [],
  onChange,
  disabled,
}: Props) {
  const [urls, setUrls] = useState<string[]>(existingUrls);
  const [uploading, setUploading] = useState(false);

  const update = (next: string[]) => {
    setUrls(next);
    onChange?.(next);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const next = [...urls];
      for (const file of Array.from(files)) {
        if (file.size > MAX_SIZE_MB * 1024 * 1024) {
          toast.error(`${file.name} exceeds ${MAX_SIZE_MB}MB limit`);
          continue;
        }
        const ext = file.name.split('.').pop() || 'pdf';
        const path = `${clinicId || 'shared'}/${patientId}/${orderId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await supabase.storage.from('lab-reports').upload(path, file, {
          contentType: file.type,
          upsert: false,
        });
        if (error) throw error;
        const { data: signed } = await supabase.storage.from('lab-reports').createSignedUrl(path, 60 * 60 * 24 * 365);
        if (signed?.signedUrl) next.push(signed.signedUrl);
      }
      update(next);
      toast.success('Report uploaded');
    } catch (e: any) {
      toast.error('Upload failed: ' + e.message);
    } finally {
      setUploading(false);
    }
  };

  const removeAt = (idx: number) => {
    const next = urls.filter((_, i) => i !== idx);
    update(next);
  };

  return (
    <div className="space-y-3">
      <label
        className={`flex items-center justify-center gap-2 border-2 border-dashed rounded-lg p-6 cursor-pointer transition-colors ${
          disabled || uploading
            ? 'opacity-50 pointer-events-none'
            : 'hover:border-primary hover:bg-muted/30'
        }`}
      >
        {uploading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <Upload className="h-5 w-5 text-muted-foreground" />
        )}
        <span className="text-sm text-muted-foreground">
          {uploading ? 'Uploading...' : 'Click to upload PDF or image of lab report'}
        </span>
        <input
          type="file"
          accept={ACCEPT}
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
          disabled={disabled || uploading}
        />
      </label>

      {urls.length > 0 && (
        <div className="space-y-1.5">
          {urls.map((url, i) => (
            <div key={i} className="flex items-center gap-2 text-sm border rounded p-2 bg-muted/20">
              <FileText className="h-4 w-4 text-primary shrink-0" />
              <span className="flex-1 truncate">Report {i + 1}</span>
              <Button aria-label="Open link" variant="ghost" size="icon" className="h-7 w-7" asChild>
                <a href={url} target="_blank" rel="noopener noreferrer" title="Open">
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive"
                onClick={() => removeAt(i)}
                disabled={disabled}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Accepts PDF, JPG, PNG • Max {MAX_SIZE_MB}MB per file
      </p>
    </div>
  );
}
