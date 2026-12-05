/**
 * Version history + rollback for a clinic document template lineage.
 */
import { useState } from 'react';
import { format } from 'date-fns';
import { Eye, History, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DocumentTemplatePreview,
  type DocumentPreviewSource,
} from '@/components/templates/DocumentTemplatePreview';
import {
  CLINIC_DOCUMENT_STATUS_LABEL,
  type ClinicDocumentTemplate,
  type TemplateVersionGroup,
} from '@/hooks/useClinicDocumentTemplates';
import { cn } from '@/lib/utils';

interface TemplateVersionHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group: TemplateVersionGroup | null;
  getSignedUrl: (filePath: string) => Promise<string | null>;
  onRollback: (template: ClinicDocumentTemplate) => void;
}

export function TemplateVersionHistoryDialog({
  open,
  onOpenChange,
  group,
  getSignedUrl,
  onRollback,
}: TemplateVersionHistoryDialogProps) {
  const [preview, setPreview] = useState<DocumentPreviewSource | null>(null);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-heading-sm">
              <History className="h-4 w-4 text-primary" />
              Version history — {group?.current.template_name}
            </DialogTitle>
            <DialogDescription className="text-body-xs">
              Every upload is kept. Roll back to make an earlier version the approved, live one.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            {(group?.versions ?? []).map((v) => {
              const isLive = v.status === 'approved' && v.is_active;
              return (
                <div
                  key={v.id}
                  className={cn(
                    'flex flex-wrap items-center gap-3 rounded-xl border p-3',
                    isLive ? 'border-primary/40 bg-accent/40' : 'border-border bg-card'
                  )}
                >
                  <Badge variant={isLive ? 'default' : 'outline'} className="text-[10px]">
                    v{v.version}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-sm font-medium">{v.file_name}</p>
                    <p className="text-body-xs text-muted-foreground">
                      {CLINIC_DOCUMENT_STATUS_LABEL[v.status]} ·{' '}
                      {format(new Date(v.created_at), 'dd MMM yyyy, HH:mm')}
                      {v.approved_at
                        ? ` · approved ${format(new Date(v.approved_at), 'dd MMM yyyy')}`
                        : ''}
                    </p>
                  </div>
                  {isLive ? (
                    <Badge className="text-[10px]">Live</Badge>
                  ) : null}
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setPreview({
                          filePath: v.file_path,
                          fileName: v.file_name,
                          fileType: v.file_type,
                        })
                      }
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {!isLive ? (
                      <Button variant="outline" size="sm" onClick={() => onRollback(v)}>
                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Roll back
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
            {group && group.versions.length === 0 ? (
              <p className="text-body-sm text-muted-foreground">No versions found.</p>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      <DocumentTemplatePreview
        open={!!preview}
        onOpenChange={(o) => !o && setPreview(null)}
        source={preview}
        getSignedUrl={getSignedUrl}
        letterheadMode={group?.current.category === 'letterhead'}
      />

    </>
  );
}
