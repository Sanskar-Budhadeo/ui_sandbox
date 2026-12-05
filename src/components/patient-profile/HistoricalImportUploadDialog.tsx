/**
 * Historical case-sheet import — upload & submit only.
 * Files are uploaded to private storage and linked without AI extraction.
 */
import React, { useRef, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, Upload, X, FileText, ImageIcon } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  clinicId?: string | null;
  doctorId?: string | null;
  onSubmitted?: (jobId: string) => void;
}

const ACCEPT = 'image/*,application/pdf';

export const HistoricalImportUploadDialog: React.FC<Props> = ({
  open,
  onOpenChange,
  patientId,
  clinicId,
  doctorId,
  onSubmitted,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploaded, setUploaded] = useState(0);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next = Array.from(list).filter(
      (f) => f.type.startsWith('image/') || f.type === 'application/pdf',
    );
    setFiles((prev) => [...prev, ...next].slice(0, 100));
  };

  const removeFile = (index: number) => setFiles((prev) => prev.filter((_, i) => i !== index));

  const handleSubmit = async () => {
    if (!files.length) return;
    setSubmitting(true);
    setUploaded(0);
    try {
      // Storage policies scope objects by clinic id in the first folder segment.
      let effectiveClinicId = clinicId ?? null;
      if (!effectiveClinicId) {
        const { data: patient } = await (supabase as any)
          .from('patients')
          .select('clinic_id')
          .eq('id', patientId)
          .maybeSingle();
        effectiveClinicId = (patient as { clinic_id?: string | null } | null)?.clinic_id ?? null;
      }
      if (!effectiveClinicId) {
        throw new Error('This patient is not linked to a clinic yet, so files cannot be stored securely.');
      }

      const documents: { storage_path: string; file_name: string; mime_type: string }[] = [];
      for (const file of files) {
        const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `${effectiveClinicId}/case-sheets/${patientId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await supabase.storage
          .from('historical-records')
          .upload(path, file, { contentType: file.type || undefined, upsert: false });
        if (error) throw error;
        documents.push({
          storage_path: path,
          file_name: file.name,
          mime_type: file.type || (ext === 'pdf' ? 'application/pdf' : 'image/jpeg'),
        });
        setUploaded((n) => n + 1);
      }

      const { data, error } = await supabase.functions.invoke('historical-import-submit', {
        body: { patient_id: patientId, clinic_id: effectiveClinicId, doctor_id: doctorId ?? null, documents },
      });
      if (error) throw error;

      toast.success('Historical files uploaded', { description: `${documents.length} document(s) linked to the patient. No AI extraction was started.` });
      setFiles([]);
      onOpenChange(false);
      if (data?.document_id) onSubmitted?.(data.document_id);
    } catch (e: any) {
      console.error('historical import submit failed', e);
      toast.error('Could not submit documents', { description: e?.message ?? 'Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Import historical case sheets</DialogTitle>
          <DialogDescription>
            Upload historical PDFs or images. AI extraction is a paid service; send a batch extraction request to the team from Historical Uploads.
          </DialogDescription>
        </DialogHeader>

        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            addFiles(e.dataTransfer.files);
          }}
          className="border-2 border-dashed border-border rounded-xl p-6 text-center cursor-pointer hover:border-primary/50 transition-colors"
        >
          <Upload className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
          <p className="text-sm font-medium">Click or drop files here</p>
          <p className="text-xs text-muted-foreground mt-1">JPG, PNG or PDF · up to 100 files</p>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.currentTarget.value = '';
            }}
          />
        </div>

        {files.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{files.length} file(s) selected</span>
              {submitting && <span>Uploading {uploaded}/{files.length}</span>}
            </div>
            <ScrollArea className="max-h-48 rounded-md border border-border">
              <div className="divide-y divide-border">
                {files.map((f, i) => (
                  <div key={`${f.name}-${i}`} className="flex items-center gap-2 px-3 py-2 text-xs">
                    {f.type === 'application/pdf' ? (
                      <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    ) : (
                      <ImageIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                    <span className="flex-1 truncate">{f.name}</span>
                    <Badge variant="secondary" className="font-normal">
                      {(f.size / 1024 / 1024).toFixed(1)} MB
                    </Badge>
                    {!submitting && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6"
                        onClick={() => removeFile(i)}
                        aria-label={`Remove ${f.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting || !files.length}>
            {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Upload files
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default HistoricalImportUploadDialog;
