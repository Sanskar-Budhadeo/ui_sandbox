import React from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { FileText, Image as ImageIcon, X, Paperclip } from 'lucide-react';
import { toast } from 'sonner';

interface SectionAttachmentsProps {
  caseSheetId?: string;
  section: string;
}

interface AttachmentRow {
  id: string;
  document_name: string;
  document_type: string;
  file_url: string | null;
  mime_type: string | null;
}

export const sectionAttachmentsQueryKey = (caseSheetId: string | undefined, section: string) =>
  ['case-sheet-attachments', caseSheetId || 'none', section] as const;

export const SectionAttachments: React.FC<SectionAttachmentsProps> = ({ caseSheetId, section }) => {
  const qc = useQueryClient();
  const enabled = !!caseSheetId;

  const { data = [] } = useQuery({
    queryKey: sectionAttachmentsQueryKey(caseSheetId, section),
    enabled,
    queryFn: async (): Promise<AttachmentRow[]> => {
      const { data, error } = await supabase
        .from('patient_documents')
        .select('id, document_name, document_type, file_url, mime_type')
        .eq('case_sheet_id', caseSheetId!)
        .eq('document_category', `case_sheet_${section}`)
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as AttachmentRow[];
    },
  });

  const removeMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('patient_documents')
        .update({ is_active: false })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: sectionAttachmentsQueryKey(caseSheetId, section) });
      toast.success('Attachment removed');
    },
    onError: () => toast.error('Could not remove attachment'),
  });

  if (!enabled || data.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5 mt-1.5">
      {data.map((doc) => {
        const isImage = (doc.mime_type || '').startsWith('image/');
        return (
          <div
            key={doc.id}
            className="group flex items-center gap-1.5 pl-1 pr-1 py-0.5 rounded-md border border-border bg-muted/40 hover:bg-muted transition-colors text-xs max-w-[180px]"
          >
            <a
              href={doc.file_url || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 min-w-0 flex-1"
              title={doc.document_name}
            >
              {isImage && doc.file_url ? (
                <img
                  src={doc.file_url}
                  alt={doc.document_name}
                  className="h-6 w-6 rounded object-cover border border-border"
                />
              ) : (
                <span className="h-6 w-6 rounded bg-background border border-border flex items-center justify-center">
                  {isImage ? (
                    <ImageIcon className="h-3 w-3 text-muted-foreground" />
                  ) : (
                    <FileText className="h-3 w-3 text-muted-foreground" />
                  )}
                </span>
              )}
              <span className="truncate text-foreground/80 max-w-[110px]">
                {doc.document_name}
              </span>
            </a>
            <button
              type="button"
              onClick={() => {
                if (confirm('Remove this attachment?')) removeMut.mutate(doc.id);
              }}
              className="opacity-60 group-hover:opacity-100 hover:text-destructive p-0.5 rounded"
              title="Remove"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

/** Count badge shown on the UPLOAD chip */
export const SectionAttachmentCount: React.FC<SectionAttachmentsProps> = ({ caseSheetId, section }) => {
  const { data = [] } = useQuery({
    queryKey: sectionAttachmentsQueryKey(caseSheetId, section),
    enabled: !!caseSheetId,
    queryFn: async (): Promise<AttachmentRow[]> => {
      const { data, error } = await supabase
        .from('patient_documents')
        .select('id, document_name, document_type, file_url, mime_type')
        .eq('case_sheet_id', caseSheetId!)
        .eq('document_category', `case_sheet_${section}`)
        .eq('is_active', true);
      if (error) throw error;
      return (data || []) as AttachmentRow[];
    },
  });
  if (data.length === 0) return null;
  return (
    <span className="ml-1 inline-flex items-center justify-center min-w-[14px] h-[14px] px-1 rounded-full bg-primary/15 text-primary text-[9px] font-semibold tabular-nums">
      {data.length}
    </span>
  );
};
