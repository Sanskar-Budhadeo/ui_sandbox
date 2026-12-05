/**
 * Reusable uploader + list for clinic document templates (consent forms,
 * prescription formats, questionnaires). Works in clinic settings, the
 * onboarding checklist and the super-admin / deployment-officer views.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  History,
  Link2,
  Loader2,
  Send,
  Trash2,
  Upload,
  Archive,
  RotateCcw,
  PowerOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import {
  DocumentTemplatePreview,
  type DocumentPreviewSource,
} from '@/components/templates/DocumentTemplatePreview';
import { TemplateVersionHistoryDialog } from '@/components/templates/TemplateVersionHistoryDialog';
import {
  acceptedTypesForCategory,
  IMAGE_FRIENDLY_CATEGORIES,
  CLINIC_DOCUMENT_CATEGORY_LABEL,
  CLINIC_DOCUMENT_STATUS_LABEL,
  useClinicDocumentTemplates,
  type ClinicDocumentCategory,
  type ClinicDocumentTemplate,
  type TemplateVersionGroup,
} from '@/hooks/useClinicDocumentTemplates';

interface DocumentTemplateUploaderProps {
  clinicId: string | null;
  category: ClinicDocumentCategory;
  /** Show the procedure linking selector (consent / questionnaire). */
  allowProcedureLink?: boolean;
  /** Allow approving straight from upload (clinic admins / deployment officers). */
  canApprove?: boolean;
  /** Pre-selected branch ID if scoped from a branch switcher */
  defaultBranchId?: string;
  className?: string;
  onChanged?: () => void;
}

export function DocumentTemplateUploader({
  clinicId,
  category,
  allowProcedureLink = false,
  canApprove = true,
  defaultBranchId,
  className,
  onChanged,
}: DocumentTemplateUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [templateName, setTemplateName] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState('en');
  const [branchId, setBranchId] = useState<string>(defaultBranchId ?? 'all');
  const [procedureId, setProcedureId] = useState<string>('none');
  const [dragging, setDragging] = useState(false);
  const [approveOnUpload, setApproveOnUpload] = useState(false);
  const [preview, setPreview] = useState<DocumentPreviewSource | null>(null);
  const [historyGroup, setHistoryGroup] = useState<TemplateVersionGroup | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<ClinicDocumentTemplate | null>(null);

  useEffect(() => {
    if (defaultBranchId !== undefined) {
      setBranchId(defaultBranchId || 'all');
    }
  }, [defaultBranchId]);

  const {
    templates,
    versionGroups,
    isLoading,
    uploadTemplate,
    isUploading,
    setTemplateActive,
    setTemplateStatus,
    deactivateAllLetterheads,
    rollbackToVersion,
    deleteTemplate,
    getSignedUrl,
  } = useClinicDocumentTemplates({ clinicId, category, includeInactive: true });

  const { data: branches = [] } = useQuery({
    queryKey: ['clinicBranchesForTemplates', clinicId],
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

  const { data: procedures = [] } = useQuery({
    queryKey: ['clinicProceduresForTemplates', clinicId],
    enabled: !!clinicId && allowProcedureLink,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name')
        .eq('clinic_id', clinicId!)
        .order('procedure_name')
        .limit(500);
      return data ?? [];
    },
  });

  const categoryLabel = CLINIC_DOCUMENT_CATEGORY_LABEL[category];
  const branchNameById = useMemo(
    () => new Map((branches as any[]).map((b) => [b.id, b.branch_name])),
    [branches]
  );
  const procedureNameById = useMemo(
    () => new Map((procedures as any[]).map((p) => [p.id, p.procedure_name])),
    [procedures]
  );

  const allowsImages = IMAGE_FRIENDLY_CATEGORIES.includes(category);
  const filePreviewUrl = useMemo(
    () => (file && file.type.startsWith('image/') ? URL.createObjectURL(file) : null),
    [file]
  );
  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  const pickFile = (selected: File | null) => {
    if (!selected) return;
    const ok = allowsImages
      ? /\.(pdf|docx?|png|jpe?g|webp)$/i.test(selected.name)
      : /\.(pdf|docx?)$/i.test(selected.name);
    if (!ok) {
      toast.error(
        allowsImages
          ? 'Only PDF, DOC, DOCX, PNG, JPG or WebP files are supported.'
          : 'Only PDF, DOC or DOCX files are supported.'
      );
      return;
    }
    setFile(selected);
    if (!templateName) setTemplateName(selected.name.replace(/\.[^.]+$/, ''));
  };


  const handleUpload = async () => {
    if (!clinicId) {
      toast.error('Select a clinic first.');
      return;
    }
    if (!file || !templateName.trim()) {
      toast.error('Choose a file and give the template a name.');
      return;
    }
    await uploadTemplate({
      file,
      clinicId,
      category,
      templateName: templateName.trim(),
      description: description.trim() || undefined,
      language,
      branchId: branchId === 'all' ? null : branchId,
      procedureIds: procedureId !== 'none' ? [procedureId] : [],
      replacesId: replaceTarget?.id,
      approveImmediately: canApprove && approveOnUpload,
    });
    setFile(null);
    setTemplateName('');
    setDescription('');
    setProcedureId('none');
    setReplaceTarget(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onChanged?.();
  };

  const openFile = async (path: string, download?: string) => {
    const url = await getSignedUrl(path);
    if (!url) return;
    if (download) {
      const a = document.createElement('a');
      a.href = url;
      a.download = download;
      a.click();
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className={cn('space-y-4', className)}>
      <Card className="card-minimal">
        <CardContent className="space-y-4 p-4">
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pickFile(e.dataTransfer.files?.[0] ?? null);
            }}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed p-6 text-center transition-colors',
              dragging ? 'border-primary bg-accent' : 'border-border bg-muted/40'
            )}
          >
            <Upload className="h-6 w-6 text-primary" />
            <p className="text-body-sm font-medium">
              {file ? file.name : `Drop the ${categoryLabel.toLowerCase()} here, or click to browse`}
            </p>
            <p className="text-body-xs text-muted-foreground">
              {allowsImages
                ? 'PDF, DOC, DOCX or an image (PNG / JPG / WebP) — up to 20 MB'
                : 'PDF, DOC or DOCX — up to 20 MB'}
            </p>
            {filePreviewUrl ? (
              <img
                src={filePreviewUrl}
                alt="Selected template preview"
                className="mt-2 max-h-40 rounded-md border border-border object-contain"
              />
            ) : null}
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept={acceptedTypesForCategory(category)}
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />

          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">
                Template name <span className="text-destructive">*</span>
              </Label>
              <Input
                className="h-10"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder={`e.g. ${categoryLabel} — Laser`}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Language</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="hi">Hindi</SelectItem>
                  <SelectItem value="mr">Marathi</SelectItem>
                  <SelectItem value="ta">Tamil</SelectItem>
                  <SelectItem value="te">Telugu</SelectItem>
                  <SelectItem value="kn">Kannada</SelectItem>
                  <SelectItem value="gu">Gujarati</SelectItem>
                  <SelectItem value="bn">Bengali</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Applies to branch</Label>
              <Select value={branchId} onValueChange={setBranchId}>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All branches</SelectItem>
                  {(branches as any[]).map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.branch_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {allowProcedureLink ? (
              <div className="space-y-1.5">
                <Label className="text-xs">Link to procedure</Label>
                <Select value={procedureId} onValueChange={setProcedureId}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Not linked" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not linked to a procedure</SelectItem>
                    {(procedures as any[]).map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.procedure_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">Notes for the team</Label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="When should this document be used?"
              />
            </div>
          </div>

          {replaceTarget ? (
            <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-accent px-3 py-2">
              <span className="text-body-xs">
                Uploading a new version of <strong>{replaceTarget.template_name}</strong> (current v
                {replaceTarget.version})
              </span>
              <Button variant="ghost" size="sm" onClick={() => setReplaceTarget(null)}>
                Cancel
              </Button>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {canApprove ? (
              <label className="mr-auto flex items-center gap-2 text-body-xs text-muted-foreground">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={approveOnUpload}
                  onChange={(e) => setApproveOnUpload(e.target.checked)}
                />
                Approve and activate immediately
              </label>
            ) : null}
            <Button
              variant="outline"
              disabled={!file}
              onClick={() =>
                file &&
                setPreview({ file, fileName: file.name, fileType: file.type })
              }
            >
              <Eye className="mr-1.5 h-4 w-4" /> Preview
            </Button>
            <Button onClick={handleUpload} disabled={isUploading || !file}>
              {isUploading ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-1.5 h-4 w-4" />
              )}
              {approveOnUpload && canApprove ? 'Upload & approve' : 'Save as draft'}
            </Button>
          </div>
        </CardContent>
      </Card>


      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-heading-sm">Uploaded {categoryLabel.toLowerCase()}s</h3>
          {category === 'letterhead' && versionGroups.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-destructive hover:border-destructive/40"
              onClick={() => {
                deactivateAllLetterheads(branchId === 'all' ? null : branchId);
                onChanged?.();
              }}
              title="Disable all letterheads so plain paper / digital branding is used"
            >
              <PowerOff className="h-3.5 w-3.5" />
              Disable all letterheads {branchId !== 'all' ? `(${branchNameById.get(branchId) ?? 'selected branch'})` : ''}
            </Button>
          ) : null}
        </div>
        {isLoading ? (
          <p className="text-body-sm text-muted-foreground">Loading…</p>
        ) : versionGroups.length === 0 ? (
          <p className="text-body-sm text-muted-foreground">
            Nothing uploaded yet for this clinic.
          </p>
        ) : (
          <div className="space-y-2">
            {versionGroups.map((group) => {
              const t = group.current;
              const statusVariant =
                t.status === 'approved'
                  ? 'default'
                  : t.status === 'pending_review'
                    ? 'outline'
                    : 'secondary';
              return (
                <Card
                  key={group.lineageId}
                  className={cn('card-minimal', t.status !== 'approved' && 'opacity-90')}
                >
                  <CardContent className="flex flex-wrap items-center gap-3 p-3">
                    <FileText className="h-5 w-5 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-body-sm font-medium">{t.template_name}</p>
                        <Badge variant="secondary" className="text-[10px]">
                          {t.branch_id ? `📍 ${branchNameById.get(t.branch_id) ?? 'Branch'}` : '🌐 All branches'}
                        </Badge>
                        {category === 'letterhead' ? (
                          t.is_active ? (
                            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px]">
                              Active Letterhead
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] text-muted-foreground">
                              Inactive
                            </Badge>
                          )
                        ) : null}
                      </div>
                      <p className="truncate text-body-xs text-muted-foreground mt-0.5">
                        {t.file_name} · v{t.version} · {t.language.toUpperCase()}
                        {group.versions.length > 1 ? ` · ${group.versions.length} versions` : ''}
                        {t.description ? ` · ${t.description}` : ''}
                      </p>
                      {t.procedure_ids?.length ? (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {t.procedure_ids.map((pid) => (
                            <Badge key={pid} variant="outline" className="text-[10px]">
                              <Link2 className="mr-1 h-2.5 w-2.5" />
                              {procedureNameById.get(pid) ?? 'Procedure'}
                            </Badge>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <Badge variant={statusVariant as any} className="text-[10px]">
                      {CLINIC_DOCUMENT_STATUS_LABEL[t.status]}
                    </Badge>
                    <div className="flex items-center gap-1">
                      {category === 'letterhead' ? (
                        t.is_active ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                            title="Deactivate this letterhead"
                            onClick={() => {
                              setTemplateActive({ id: t.id, isActive: false });
                              onChanged?.();
                            }}
                          >
                            <PowerOff className="mr-1 h-3.5 w-3.5" /> Deactivate
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 px-2 text-xs hover:border-emerald-600 hover:text-emerald-700"
                            title="Set as active letterhead for this branch/clinic (only one active letterhead is permitted)"
                            onClick={() => {
                              setTemplateActive({
                                id: t.id,
                                isActive: true,
                                exclusiveCategory: 'letterhead',
                                branchId: t.branch_id,
                              });
                              onChanged?.();
                            }}
                          >
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-600" /> Set as Active
                          </Button>
                        )
                      ) : null}
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Preview"
                        onClick={() =>
                          setPreview({
                            filePath: t.file_path,
                            fileName: t.file_name,
                            fileType: t.file_type,
                          })
                        }
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Download"
                        onClick={() => openFile(t.file_path, t.file_name)}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Version history"
                        onClick={() => setHistoryGroup(group)}
                      >
                        <History className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Upload a new version"
                        onClick={() => {
                          setReplaceTarget(t);
                          setTemplateName(t.template_name);
                          fileInputRef.current?.click();
                        }}
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                      {t.status === 'draft' ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Send for review"
                          onClick={() => setTemplateStatus({ id: t.id, status: 'pending_review' })}
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      ) : null}
                      {canApprove && t.status !== 'approved' && t.status !== 'archived' ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Approve and activate"
                          onClick={() => setTemplateStatus({ id: t.id, status: 'approved' })}
                        >
                          <CheckCircle2 className="h-4 w-4 text-primary" />
                        </Button>
                      ) : null}
                      {t.status === 'approved' ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Archive"
                          onClick={() => setTemplateStatus({ id: t.id, status: 'archived' })}
                        >
                          <Archive className="h-4 w-4" />
                        </Button>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Delete"
                        onClick={() => deleteTemplate(t)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <DocumentTemplatePreview
        open={!!preview}
        onOpenChange={(o) => !o && setPreview(null)}
        source={preview}
        getSignedUrl={getSignedUrl}
        letterheadMode={category === 'letterhead'}
      />


      <TemplateVersionHistoryDialog
        open={!!historyGroup}
        onOpenChange={(o) => !o && setHistoryGroup(null)}
        group={historyGroup}
        getSignedUrl={getSignedUrl}
        onRollback={(version) => {
          rollbackToVersion(version);
          setHistoryGroup(null);
        }}
      />

    </div>
  );
}
