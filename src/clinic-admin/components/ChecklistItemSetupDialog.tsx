/**
 * "Set up <master>" dialog opened from the onboarding checklist.
 * Offers the wired bulk importer, a single-record manual form built from the
 * importer's own column definitions (dropdowns for anything that points at
 * another master), and a link to the managing screen.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { getImpersonation, setImpersonation } from '@/shared/lib/impersonation';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ArrowRight, Download, ExternalLink, Globe, Loader2, Plus, RefreshCw } from 'lucide-react';
import { ProcedureVsServiceExplainer } from '@/clinic-admin/components/onboarding/ProcedureVsServiceExplainer';
import { CategoryCascadeAutofill } from '@/clinic-admin/components/onboarding/CategoryCascadeAutofill';

import { MasterBulkImportButton, MASTER_IMPORTERS } from '@/components/bulk-upload';
import { MasterAiImportButton } from './onboarding/MasterAiImportButton';
import { isEnrichable } from '../lib/masterEnrichment';
import { downloadChecklistWorkbook } from '../lib/workbookTemplateSources';

import { BranchSetupStep } from '@/clinic-admin/components/setup-wizard/BranchSetupStep';
import { DoctorSetupStep } from '@/shared/components/onboarding-wizard/DoctorSetupStep';
import { StaffSetupStep } from '@/shared/components/onboarding-wizard/StaffSetupStep';
import { ScheduleSetupStep } from '@/shared/components/onboarding-wizard/ScheduleSetupStep';
import { KioskSetupStep } from '@/shared/components/onboarding-wizard/KioskSetupStep';

import type { ColumnMapping } from '@/components/bulk-upload';
import { MasterReferenceSelect } from './MasterReferenceSelect';
import { HistoricalPrescriptionOCR } from './HistoricalPrescriptionOCR';
import { DocumentTemplateUploader } from '@/components/templates/DocumentTemplateUploader';
import { ClinicSettingsInlineEditor } from './onboarding/ClinicSettingsInlineEditor';
import { SimpleMasterInlineEditor } from './onboarding/SimpleMasterInlineEditor';
import { ClinicOwnerInlineEditor } from './onboarding/ClinicOwnerInlineEditor';
import { SingletonSettingsInlineEditor } from './onboarding/SingletonSettingsInlineEditor';
import { ChecklistGlobalMasterReview } from './onboarding/ChecklistGlobalMasterReview';
import { ClinicLetterheadPreviewPanel } from './onboarding/ClinicLetterheadPreviewPanel';
import { ChecklistChangeHistory } from './onboarding/ChecklistChangeHistory';
import { ChecklistExistingRecords } from './onboarding/ChecklistExistingRecords';
import { UploadedDocumentsList } from './onboarding/UploadedDocumentsList';

import type { ChecklistItem } from '../lib/onboardingChecklist';

interface ChecklistItemSetupDialogProps {
  item: ChecklistItem | null;
  clinicId: string | null;
  /** Name of the clinic being set up (used when opening a scoped manager). */
  clinicName?: string;
  count: number;
  /** Importing/adding for a clinic other than the active session's clinic. */
  crossClinic?: boolean;
  onClose: () => void;
  onChanged: () => void;
  /** Open another checklist item (used when a dependency is missing). */
  onOpenItem?: (itemId: string) => void;
  /** Checklist items this master depends on that are still empty. */
  missingPrerequisites?: { id: string; label: string }[];
}

/** Add the selected clinic to a manager href so the screen opens clinic-scoped. */
const withClinicParam = (href: string, clinicId: string | null) => {
  if (!clinicId) return href;
  const [path, query = ''] = href.split('?');
  const params = new URLSearchParams(query);
  params.set('clinic', clinicId);
  return `${path}?${params.toString()}`;
};

export function ChecklistItemSetupDialog({
  item,
  clinicId,
  clinicName,
  count,
  crossClinic = false,
  onClose,
  onChanged,
  onOpenItem,
  missingPrerequisites = [],
}: ChecklistItemSetupDialogProps) {
  const navigate = useNavigate();
  const spec = item?.importKey ? MASTER_IMPORTERS[item.importKey] : undefined;
  const columns = spec?.columns ?? [];

  const [values, setValues] = useState<Record<string, string>>({});
  const [blocked, setBlocked] = useState<Record<string, boolean>>({});
  const [scope, setScope] = useState<'clinic' | 'global'>('clinic');
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);


  const hasDedicatedStep = ['branches', 'business_hours', 'doctors', 'staff', 'doctor_schedules', 'rosters', 'kiosks'].includes(item?.id ?? '');

  const renderDedicatedStep = () => {
    if (!clinicId || !item) return null;
    switch (item.id) {
      case 'branches':
      case 'business_hours':
        return <BranchSetupStep clinicId={clinicId} onSaved={onChanged} />;
      case 'doctors':
        return <DoctorSetupStep clinicId={clinicId} onSaved={onChanged} />;
      case 'staff':
        return <StaffSetupStep clinicId={clinicId} onSaved={onChanged} />;
      case 'doctor_schedules':
      case 'rosters':
        return <ScheduleSetupStep clinicId={clinicId} onSaved={onChanged} />;
      case 'kiosks':
        return <KioskSetupStep clinicId={clinicId} onSaved={onChanged} />;
      default:
        return null;
    }
  };

  // Reset when the dialog switches to a different master.
  useEffect(() => {
    setValues({});
    setBlocked({});
    setScope('clinic');
  }, [item?.id]);

  const [templateBusy, setTemplateBusy] = useState(false);

  if (!item) return null;


  const canUseGlobal = !!item.globalCapable && crossClinic;
  const effectiveClinicId = scope === 'global' && canUseGlobal ? null : clinicId;
  const missingDependency =
    Object.entries(blocked).some(([, isBlocked]) => isBlocked) || missingPrerequisites.length > 0;
  const managerHref = item.href ? withClinicParam(item.href, clinicId) : null;

  /**
   * Open the managing screen in a new tab scoped to the selected clinic.
   * If cross-clinic, sets up an audited impersonation session first so the
   * new tab opens with the selected clinic context while leaving the onboarding dialog open.
   */
  const openManagerInNewTab = async () => {
    if (!managerHref) return;
    if (!crossClinic || !clinicId) {
      window.open(managerHref, '_blank');
      return;
    }
    const active = getImpersonation();
    if (active?.clinicId === clinicId) {
      window.open(managerHref, '_blank');
      return;
    }
    setOpening(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const reason = `Onboarding checklist setup: ${item.label}`;
      const { data: inserted, error } = await supabase
        .from('impersonation_sessions' as any)
        .insert({
          admin_user_id: userData?.user?.id,
          admin_email: userData?.user?.email,
          clinic_id: clinicId,
          reason,
        } as any)
        .select('id, expires_at')
        .single();
      if (error || !inserted) {
        toast.error(`Could not open the clinic manager: ${error?.message ?? 'unknown error'}`);
        return;
      }
      setImpersonation({
        sessionId: (inserted as any).id,
        clinicId,
        clinicName: clinicName ?? 'Selected clinic',
        reason,
        expiresAt: (inserted as any).expires_at,
      });
      window.open(managerHref, '_blank');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to open manager');
    } finally {
      setOpening(false);
    }
  };


  const resetAndClose = () => {
    setValues({});
    setBlocked({});
    onClose();
  };

  const setValue = (column: string, value: string) =>
    setValues((prev) => ({ ...prev, [column]: value }));

  const handleManualSave = async () => {
    if (!spec) return;
    const row: Record<string, any> = { __clinic_id: effectiveClinicId ?? null };
    for (const col of columns) row[col.templateColumn] = values[col.templateColumn] ?? '';

    const missing = columns.filter(
      (c) => c.required && !String(values[c.templateColumn] ?? '').trim()
    );
    if (missing.length) {
      toast.error(`Fill required fields: ${missing.map((m) => m.templateColumn).join(', ')}`);
      return;
    }
    if (missingDependency) {
      toast.error('Set up the missing master this record depends on first.');
      return;
    }

    const validation = spec.validateRow(row, 1);
    if (validation.status === 'error') {
      toast.error(validation.message || 'This record is not valid.');
      return;
    }

    setSaving(true);
    try {
      const result = await spec.importData([{ ...row, ...validation.data }], {
        clinicId: effectiveClinicId,
      });
      if (result.success > 0) {
        toast.success(
          `${item.label}: 1 record added${scope === 'global' ? ' as a global master' : ''}.`
        );
        setValues({});
        onChanged();
        resetAndClose();
      } else {
        toast.error('Could not save the record — check the values and your permissions.');
      }
    } catch (e: any) {
      console.error('Manual master add failed', e);
      toast.error(e?.message || 'Could not save the record.');
    } finally {
      setSaving(false);
    }
  };

  const renderField = (c: ColumnMapping) => {
    const field = c.field ?? { kind: 'text' as const };
    const value = values[c.templateColumn] ?? '';

    switch (field.kind) {
      case 'reference':
        return (
          <MasterReferenceSelect
            reference={field.reference!}
            clinicId={clinicId}
            value={value}
            onChange={(v) => setValue(c.templateColumn, v)}
            allowBlank={field.allowBlank}
            blankLabel={field.blankLabel}
            onOpenDependency={(itemId) => {
              resetAndClose();
              onOpenItem?.(itemId);
            }}
            onAvailabilityChange={(available) =>
              setBlocked((prev) => ({ ...prev, [c.templateColumn]: !available }))
            }
          />
        );
      case 'select':
        return (
          <Select value={value || undefined} onValueChange={(v) => setValue(c.templateColumn, v)}>
            <SelectTrigger className="h-10">
              <SelectValue placeholder="Select…" />
            </SelectTrigger>
            <SelectContent>
              {(field.options ?? []).map((o) => (
                <SelectItem key={o} value={o}>
                  {o}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      case 'boolean':
        return (
          <div className="flex h-10 items-center gap-2">
            <Switch
              checked={value === '' ? true : value === 'Yes'}
              onCheckedChange={(checked) => setValue(c.templateColumn, checked ? 'Yes' : 'No')}
            />
            <span className="text-sm text-muted-foreground">
              {value === 'No' ? 'No' : 'Yes'}
            </span>
          </div>
        );
      case 'number':
        return (
          <Input
            className="h-10"
            type="number"
            inputMode="decimal"
            value={value}
            placeholder={c.description || ''}
            onChange={(e) => setValue(c.templateColumn, e.target.value)}
          />
        );
      case 'date':
        return (
          <Input
            className="h-10"
            type="date"
            value={value}
            onChange={(e) => setValue(c.templateColumn, e.target.value)}
          />
        );
      case 'time':
        return (
          <Input
            className="h-10"
            type="time"
            value={value}
            onChange={(e) => setValue(c.templateColumn, e.target.value)}
          />
        );
      case 'textarea':
        return (
          <Textarea
            rows={2}
            value={value}
            placeholder={c.description || ''}
            onChange={(e) => setValue(c.templateColumn, e.target.value)}
          />
        );
      default:
        return (
          <Input
            className="h-10"
            value={value}
            placeholder={c.description || ''}
            onChange={(e) => setValue(c.templateColumn, e.target.value)}
          />
        );
    }
  };

  const importTabContent = (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Download the ready-to-fill sheet for this master — it carries these exact columns,
        a filled example row and a per-column guide. Required columns are marked *.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {columns.map((c) => (
          <Badge
            key={c.templateColumn}
            variant={c.required ? 'default' : 'outline'}
            className="text-[11px]"
          >
            {c.templateColumn}
            {c.required ? ' *' : ''}
          </Badge>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {([
          { prefill: true, label: 'Download sheet with data' },
          { prefill: false, label: 'Download blank template' },
        ] as const).map(({ prefill, label }) => (
          <Button
            key={label}
            variant="outline"
            disabled={templateBusy}
            onClick={async () => {
              setTemplateBusy(true);
              try {
                // Linked columns get real Excel dropdowns fed by the
                // records that already exist for this clinic.
                const summary = await downloadChecklistWorkbook(
                  [item],
                  clinicId,
                  prefill ? item.label : `${item.label} template`,
                  { prefill }
                );
                if (!prefill) {
                  toast.success(
                    'Blank template downloaded — fill the data sheet (linked columns have dropdowns) and upload it back'
                  );
                } else if (!summary.prefilledRows) {
                  toast.success('Sheet downloaded — there is no data for this master yet, so only the headers and dropdowns are in it');
                } else {
                  toast.success(
                    `Sheet downloaded: ${summary.clinicRows} clinic row(s) + ${summary.globalRows} global master row(s) in grey — add new records below them`,
                    {
                      description: summary.unresolved.length
                        ? `Could not resolve labels for: ${summary.unresolved[0].columns.join(', ')}`
                        : summary.unassignedCells
                          ? `${summary.unassignedCells} linked cell(s) are blank because nothing is assigned on the source record.`
                          : undefined,
                    }
                  );
                }
              } catch (e: any) {
                toast.error(e?.message || 'Could not build the template.');
              } finally {
                setTemplateBusy(false);
              }
            }}
          >
            <Download className="mr-1.5 h-4 w-4" />
            {label}
          </Button>
        ))}

        {missingPrerequisites.length === 0 ? (
          <>
            <MasterBulkImportButton
              entity={item.importKey!}
              clinicId={clinicId}
              onComplete={onChanged}
              label="Upload & import"
              variant="default"
              allowCrossClinic={crossClinic}
            />
            {isEnrichable(item.importKey) ? (
              <MasterAiImportButton
                importKey={item.importKey!}
                label={item.label}
                clinicId={clinicId}
                onComplete={onChanged}
              />
            ) : null}
          </>
        ) : null}
        <Button variant="ghost" size="sm" onClick={onChanged}>
          <RefreshCw className="mr-1.5 h-4 w-4" />
          Re-check count
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Every uploaded sheet is checked before anything is written: missing columns block the
        import, and each row shows its own error so you can download a correction report.
      </p>
    </div>
  );

  const manualTabContent = (
    <div className="space-y-4">
      {canUseGlobal ? (
        <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3">
          <Label className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-foreground">
            <Globe className="h-3.5 w-3.5" /> Where should this record live?
          </Label>
          <Select value={scope} onValueChange={(v) => setScope(v as 'clinic' | 'global')}>
            <SelectTrigger className="h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="clinic">This clinic only (override)</SelectItem>
              <SelectItem value="global">Global master — every clinic inherits it</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Clinics can hide a global row they do not use, and add their own override.
          </p>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {columns.map((c) => (
          <div
            key={c.templateColumn}
            className={
              c.field?.kind === 'textarea' ? 'space-y-1.5 sm:col-span-2' : 'space-y-1.5'
            }
          >
            <Label className="text-xs">
              {c.templateColumn}
              {c.required && <span className="text-destructive"> *</span>}
            </Label>
            {renderField(c)}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {missingDependency ? (
          <p className="mr-auto text-xs text-muted-foreground">
            A master this record depends on is empty — set it up first.
          </p>
        ) : null}
        <Button variant="ghost" onClick={resetAndClose}>
          Cancel
        </Button>
        <Button onClick={handleManualSave} disabled={saving || missingDependency}>
          {saving ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          ) : (
            <Plus className="mr-1.5 h-4 w-4" />
          )}
          Add record
        </Button>
      </div>
    </div>
  );

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && resetAndClose()}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            Set up {item.label}
            <Badge variant={count > 0 ? 'default' : 'secondary'} className="text-xs">
              {count} record{count === 1 ? '' : 's'}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            {hasDedicatedStep
              ? 'Configure and manage records directly here without leaving the onboarding flow.'
              : spec
                ? 'Import from the master onboarding sheet, or add a single record manually.'
                : item.documentCategory
                  ? 'Upload the document for this clinic, or manage the ones already uploaded.'
                  : item.inlineEditor
                    ? 'Fill this in here — every change is saved against this clinic and audited.'
                    : 'Review existing records or open in full manager.'}
          </DialogDescription>
        </DialogHeader>

        {['treatment_categories', 'procedure_types', 'procedures', 'services'].includes(item.id) ? (
          <ProcedureVsServiceExplainer compact />
        ) : null}

        {item.id === 'procedures' || item.id === 'services' ? (
          <CategoryCascadeAutofill
            clinicId={clinicId}
            mode={item.id === 'procedures' ? 'procedures' : 'services'}
            onChanged={onChanged}
          />
        ) : null}

        {missingPrerequisites.length > 0 ? (
          <div className="space-y-2 rounded-lg border border-scoring-average/50 bg-scoring-average/10 p-3">
            <p className="text-sm font-medium">
              Complete {missingPrerequisites.map((p) => p.label).join(', ')} first
            </p>
            <p className="text-xs text-muted-foreground">
              This master references records from the list above, so importing or adding here is
              locked until those are loaded.
            </p>
            <div className="flex flex-wrap gap-2">
              {missingPrerequisites.map((p) => (
                <Button
                  key={p.id}
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => {
                    resetAndClose();
                    onOpenItem?.(p.id);
                  }}
                >
                  Set up {p.label} <ArrowRight className="ml-1.5 h-3 w-3" />
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        {item.global || item.globalCapable ? (
          <ChecklistGlobalMasterReview
            clinicId={clinicId}
            itemId={item.id}
            itemLabel={item.label}
            onChanged={onChanged}
          />
        ) : null}

        {hasDedicatedStep ? (
          <Tabs defaultValue="setup" className="w-full">
            <TabsList className="w-full">
              <TabsTrigger value="setup" className="flex-1">
                Setup & Manage
              </TabsTrigger>
              <TabsTrigger value="existing" className="flex-1">
                Already added{count > 0 ? ` (${count})` : ''}
              </TabsTrigger>
              {spec ? (
                <TabsTrigger value="import" className="flex-1">
                  Bulk import
                </TabsTrigger>
              ) : null}
              {spec ? (
                <TabsTrigger value="manual" className="flex-1">
                  Add manually
                </TabsTrigger>
              ) : null}
              {item.ocr === 'prescription' ? (
                <TabsTrigger value="ocr" className="flex-1">
                  Scan prescriptions
                </TabsTrigger>
              ) : null}
            </TabsList>

            <TabsContent value="setup" className="space-y-3 pt-4">
              {item.hint ? <p className="text-sm text-muted-foreground">{item.hint}</p> : null}
              {renderDedicatedStep()}
            </TabsContent>

            <TabsContent value="existing" className="pt-4">
              <ChecklistExistingRecords clinicId={clinicId} item={item} />
            </TabsContent>

            {spec ? (
              <TabsContent value="import" className="pt-4">
                {importTabContent}
              </TabsContent>
            ) : null}

            {spec ? (
              <TabsContent value="manual" className="pt-4">
                {manualTabContent}
              </TabsContent>
            ) : null}

            {item.ocr === 'prescription' ? (
              <TabsContent value="ocr" className="pt-4">
                <HistoricalPrescriptionOCR clinicId={clinicId} onSaved={onChanged} />
              </TabsContent>
            ) : null}
          </Tabs>
        ) : spec ? (
          <Tabs defaultValue={count > 0 ? 'existing' : 'import'}>
            <TabsList className="w-full">
              <TabsTrigger value="existing" className="flex-1">
                Already added{count > 0 ? ` (${count})` : ''}
              </TabsTrigger>
              <TabsTrigger value="import" className="flex-1">
                Bulk import
              </TabsTrigger>
              <TabsTrigger value="manual" className="flex-1">
                Add manually
              </TabsTrigger>
              {item.ocr === 'prescription' ? (
                <TabsTrigger value="ocr" className="flex-1">
                  Scan prescriptions
                </TabsTrigger>
              ) : null}
            </TabsList>

            <TabsContent value="existing" className="pt-4">
              <ChecklistExistingRecords clinicId={clinicId} item={item} />
            </TabsContent>

            <TabsContent value="import" className="pt-4">
              {importTabContent}
            </TabsContent>

            <TabsContent value="manual" className="pt-4">
              {manualTabContent}
            </TabsContent>

            {item.ocr === 'prescription' ? (
              <TabsContent value="ocr" className="pt-4">
                <HistoricalPrescriptionOCR clinicId={clinicId} onSaved={onChanged} />
              </TabsContent>
            ) : null}
          </Tabs>
        ) : item.documentCategory ? (
          <Tabs defaultValue={count > 0 ? 'uploaded' : 'upload'}>
            <TabsList className="w-full">
              <TabsTrigger value="uploaded" className="flex-1">
                Uploaded{count > 0 ? ` (${count})` : ''}
              </TabsTrigger>
              <TabsTrigger value="upload" className="flex-1">
                Upload
              </TabsTrigger>
              {item.documentCategory === 'letterhead' || item.documentCategory === 'prescription_format' ? (
                <TabsTrigger value="preview" className="flex-1">
                  Live preview
                </TabsTrigger>
              ) : null}
              <TabsTrigger value="history" className="flex-1">
                Change history
              </TabsTrigger>
            </TabsList>

            <TabsContent value="uploaded" className="pt-4">
              <UploadedDocumentsList
                clinicId={clinicId}
                category={item.documentCategory}
                onChanged={onChanged}
              />
            </TabsContent>

            <TabsContent value="upload" className="space-y-3 pt-4">
              {item.hint ? <p className="text-sm text-muted-foreground">{item.hint}</p> : null}
              <DocumentTemplateUploader
                clinicId={clinicId}
                category={item.documentCategory}
                allowProcedureLink={
                  item.documentCategory !== 'prescription_format' &&
                  item.documentCategory !== 'letterhead'
                }
                onChanged={onChanged}
              />
            </TabsContent>

            <TabsContent value="preview" className="pt-4">
              <ClinicLetterheadPreviewPanel clinicId={clinicId} />
            </TabsContent>

            <TabsContent value="history" className="pt-2">
              <ChecklistChangeHistory clinicId={clinicId} itemId={item.id} />
            </TabsContent>
          </Tabs>
        ) : item.inlineEditor ? (
          <Tabs defaultValue="edit">
            <TabsList className="w-full">
              <TabsTrigger value="edit" className="flex-1">
                Edit here
              </TabsTrigger>
              {item.inlineEditor.kind === 'clinic_settings' ? (
                <TabsTrigger value="preview" className="flex-1">
                  Preview
                </TabsTrigger>
              ) : null}
              <TabsTrigger value="history" className="flex-1">
                Change history
              </TabsTrigger>
            </TabsList>

            <TabsContent value="edit" className="space-y-3 pt-2">
              {item.hint ? <p className="text-sm text-muted-foreground">{item.hint}</p> : null}
              {item.inlineEditor.kind === 'clinic_settings' ? (
                <ClinicSettingsInlineEditor
                  clinicId={clinicId}
                  section={item.inlineEditor.section}
                  itemId={item.id}
                  onChanged={onChanged}
                />
              ) : item.inlineEditor.kind === 'clinic_singleton' ? (
                <SingletonSettingsInlineEditor
                  clinicId={clinicId}
                  itemId={item.id}
                  spec={item.inlineEditor}
                  onChanged={onChanged}
                />
              ) : item.inlineEditor.kind === 'clinic_owner' ? (
                <ClinicOwnerInlineEditor clinicId={clinicId} onChanged={onChanged} />
              ) : (
                <SimpleMasterInlineEditor
                  clinicId={clinicId}
                  itemId={item.id}
                  spec={item.inlineEditor}
                  onChanged={onChanged}
                />
              )}
            </TabsContent>

            <TabsContent value="preview" className="pt-4">
              <ClinicLetterheadPreviewPanel clinicId={clinicId} />
            </TabsContent>

            <TabsContent value="history" className="pt-2">
              <ChecklistChangeHistory clinicId={clinicId} itemId={item.id} />
            </TabsContent>
          </Tabs>
        ) : (
          <div className="space-y-4 pt-2">
            <p className="text-sm text-muted-foreground">
              {item.hint ?? 'Review existing records or make edits.'}
            </p>
            <ChecklistExistingRecords clinicId={clinicId} item={item} />
            <div className="flex items-center gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={onChanged}>
                <RefreshCw className="mr-1.5 h-4 w-4" />
                Re-check count
              </Button>
            </div>
            <ChecklistChangeHistory clinicId={clinicId} itemId={item.id} limit={10} />
          </div>
        )}

        {managerHref ? (
          <div className="flex items-center justify-between pt-3 border-t mt-4 text-xs text-muted-foreground">
            <span>Need full-page administrative controls?</span>
            <Button
              variant="outline"
              size="sm"
              onClick={openManagerInNewTab}
              disabled={opening}
              className="h-8 gap-1.5 text-xs"
            >
              {opening ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ExternalLink className="h-3.5 w-3.5" />
              )}
              Open full manager in new tab
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
