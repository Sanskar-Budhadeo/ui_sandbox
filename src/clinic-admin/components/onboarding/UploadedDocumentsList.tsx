/**
 * "Uploaded" tab for document-backed checklist items.
 *
 * Shows the files already stored for the clinic in this category (consents,
 * letterheads, prescription formats, ...) so the deployment officer can see at a
 * glance what exists, preview it, and — for letterheads — adjust and save the
 * A4 print margins used when printing on the artwork.
 */
import { useMemo, useState } from 'react';
import { Eye, FileText, Image as ImageIcon, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  useClinicDocumentTemplates,
  isExclusiveActiveCategory,
  type ClinicDocumentCategory,
} from '@/hooks/useClinicDocumentTemplates';
import {
  DocumentTemplatePreview,
  type DocumentPreviewSource,
} from '@/components/templates/DocumentTemplatePreview';

interface Props {
  clinicId: string;
  category: ClinicDocumentCategory;
  onChanged?: () => void;
}

const isImageFile = (name: string, type?: string | null) =>
  /\.(png|jpe?g|webp|gif|svg)$/i.test(name) || !!type?.startsWith('image/');

export function UploadedDocumentsList({ clinicId, category, onChanged }: Props) {
  const {
    templates,
    isLoading,
    error,
    refetch,
    getSignedUrl,
    saveTemplateMargins,
    isSavingMargins,
    setTemplateActive,
  } = useClinicDocumentTemplates({ clinicId, category, includeInactive: true });

  // Track the previewed row by id so the dialog always reads the freshest
  // record (saved margins must not fall back to the defaults after a refetch).
  const [previewId, setPreviewId] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      [...templates].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
    [templates],
  );

  const previewOf = useMemo(
    () => rows.find((t) => t.id === previewId) ?? null,
    [rows, previewId],
  );

  const letterheadMode = category === 'letterhead' || category === 'prescription_format';

  const previewSource: DocumentPreviewSource | null = previewOf
    ? {
        filePath: previewOf.file_path,
        fileName: previewOf.file_name,
        fileType: previewOf.file_type,
      }
    : null;


  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-body-sm text-muted-foreground">
          {rows.length
            ? `${rows.length} file${rows.length > 1 ? 's' : ''} uploaded — only one can be active for this clinic at a time.`
            : 'Nothing uploaded yet for this clinic.'}
        </p>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            refetch();
            onChanged?.();
          }}
        >
          <RefreshCw className="mr-1.5 h-4 w-4" /> Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-8 text-body-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading uploaded files…
        </div>
      ) : error ? (
        <div className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
          <p className="text-body-sm font-medium text-destructive">
            Uploaded files could not be loaded.
          </p>
          <p className="text-body-xs text-muted-foreground">
            {error instanceof Error ? error.message : 'Please refresh and try again.'}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="mr-1.5 h-4 w-4" /> Try again
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-6 text-center text-body-sm text-muted-foreground">
          Use the Upload tab to add the first file. It will appear here immediately.
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {rows.map((t) => (
            <li key={t.id} className="flex items-center gap-3 p-3">
              {isImageFile(t.file_name, t.file_type) ? (
                <ImageIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
              ) : (
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-body-sm font-medium">{t.template_name}</p>
                <p className="truncate text-body-xs text-muted-foreground">
                  {t.file_name} · v{t.version}
                  {t.print_margins ? ' · margins saved' : ''}
                </p>
              </div>
              <Badge variant={t.is_active ? 'default' : 'secondary'}>
                {t.is_active ? t.status || 'active' : 'inactive'}
              </Badge>
              <div className="flex items-center gap-2">
                <Switch
                  checked={t.is_active}
                  aria-label={t.is_active ? 'Deactivate this file' : 'Activate this file'}
                  onCheckedChange={(next) =>
                    setTemplateActive({
                      id: t.id,
                      isActive: next,
                      exclusiveCategory:
                        next && isExclusiveActiveCategory(category) ? category : null,
                      clinicIdOverride: clinicId,
                    })
                  }
                />
                <span className="hidden text-body-xs text-muted-foreground sm:inline">
                  {t.is_active ? 'Active' : 'Off'}
                </span>
              </div>
              <Button variant="outline" size="sm" onClick={() => setPreviewId(t.id)}>
                <Eye className="mr-1.5 h-4 w-4" />
                {letterheadMode ? 'Preview & margins' : 'Preview'}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <DocumentTemplatePreview
        open={!!previewOf}
        onOpenChange={(open) => !open && setPreviewId(null)}

        source={previewSource}
        getSignedUrl={getSignedUrl}
        title={previewOf?.template_name}
        letterheadMode={letterheadMode}
        margins={previewOf?.print_margins ?? null}
        onSaveMargins={
          letterheadMode && previewOf
            ? (margins) => saveTemplateMargins({ template: previewOf, margins })
            : undefined
        }
        savingMargins={isSavingMargins}
      />
    </div>
  );
}
