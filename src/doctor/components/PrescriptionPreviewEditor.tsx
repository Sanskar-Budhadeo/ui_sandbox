import { translateRxHtml, DEFAULT_RX_MULTILINGUAL, type RxMultilingual } from '@/lib/prescriptions/rxMultilingual';
import { addQuickRxItem } from '@/lib/clinical/quickRxAdd';
import { diagnosisMatches } from '@/lib/clinical/diagnosisTemplate';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { DiagnosisPicker } from '@/shared/components/prescriptions/DiagnosisPicker';
import { normalizePrescriptionData, normalizeWarnings } from '@/lib/prescriptionNormalize';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Pill, 
  Syringe, 
  Save, 
  Send, 
  X, 
  Plus, 
  Minus,
  Trash2,
  AlertTriangle,
  Clock,
  FileText,
  Printer,
  Download,
  BookmarkPlus
} from 'lucide-react';
import { toast } from 'sonner';
import { PrescriptionData, Medication, Procedure } from '@/doctor/hooks/useVoicePrescription';
import { resolveFrequencyLabel } from '@/lib/prescriptions/frequencyLabel';
import { applyDiagnosisToHtml, orderPrescriptionMetadata } from '@/utils/prescriptionHtml';
import { rxMetaHtml } from '@/lib/prescriptions/prescriptionTemplate';
import { applyLabPresentation, type LabDisplay } from '@/lib/prescriptions/labPresentation';
import { resolveRxStyle } from '@/lib/prescriptions/rxPrintStyle';
import { fetchActiveLetterhead } from '@/utils/clinicLetterhead';
import { stepMedicationField } from '@/utils/prescriptionStepping';
import { useMedicationSuggestions } from '@/doctor/hooks/useMedicationSuggestions';
import { MedicineNameInput } from '@/doctor/components/prescriptions/MedicineNameInput';
import { MasterSearchInput, MasterSearchItem } from '@/shared/components/prescriptions/MasterSearchInput';
import { usePrescriptionSafetyChecks } from '@/doctor/hooks/usePrescriptionSafetyChecks';
import { PrescriptionSafetyPanel } from '@/doctor/components/prescription/PrescriptionSafetyPanel';

import { CheckCircle2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { useRxOptions, RX_DEFAULTS, type RxOptionType } from '@/shared/hooks/useRxOptions';
import { bookPrescriptionExtras } from '@/shared/lib/prescriptionBilling';
import { Checkbox } from '@/components/ui/checkbox';
import { AddMedicineToMasterDialog } from '@/shared/components/prescriptions/AddMedicineToMasterDialog';
import { RxComboCell } from '@/shared/components/prescriptions/RxComboCell';
import { RxOptionsManager } from '@/shared/components/prescriptions/RxOptionsManager';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { History, Settings2, FlaskConical, Package } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BodyMapAnnotator } from '@/components/doctor/BodyMapAnnotator';
const MemoBodyMapAnnotator = React.memo(BodyMapAnnotator);
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useClinicWatermarkSettings } from '@/hooks/useClinicWatermarkSettings';
import { WatermarkLayer, buildWatermarkHtml, isWatermarkActiveForScope } from '@/lib/print/watermark';
import { CalendarIcon, GripVertical, ArrowUp, ArrowDown, Layers, Wand2, Loader2 as SpinIcon } from 'lucide-react';
import { moveItem, splitInstructionPresets, groupByCategory } from '@/lib/prescriptions/rxMedicineOrder';
import { useRxWorkspacePrefs } from '@/lib/prescriptions/rxWorkspacePrefs';
import { format, parseISO, isValid } from 'date-fns';
import { applyFollowUpToHtml, followUpBlock } from '@/lib/prescriptions/followUpHtml';
import { autoFollowUpDate } from '@/lib/prescriptions/autoFollowUp';
import { applyMedicationDuration, getNewMedicationDuration } from '@/lib/prescriptions/medicationDuration';
import { useRxSectionLayout, rxOrderMap, isRxSectionOn } from '@/lib/prescriptions/rxSectionLayout';
import { RxSectionSettingsDialog } from './RxSectionSettingsDialog';

export type PrescriptionSaveAction = 'save' | 'print' | 'whatsapp' | 'end';

interface PrescriptionPreviewEditorProps {
  prescriptionData: PrescriptionData;
  prescriptionHtml: string;
  patientName: string;
  patientId?: string;
  doctorId?: string;
  clinicId?: string;
  sessionId?: string;
  onSave: (data: PrescriptionData, html: string, action: PrescriptionSaveAction, language: string) => Promise<void>;
  onCancel: () => void;
  /** Show "Save & End Consultation" (only when opened from a visit). */
  canEndConsultation?: boolean;
  appointmentId?: string | null;
  /** Vitals / assessment / diagnosis shared with the DermaSheet. */
  clinical?: { vitals?: Record<string, any>; assessment?: string; diagnosis?: string };
  onClinicalChange?: (patch: { vitals?: Record<string, any>; assessment?: string; diagnosis?: string }) => void;
  editingRxId?: string | null;
  onTemplateSaved?: () => void;
  diagnosisTemplates?: {id:string;template_name:string;default_condition_name?:string|null;condition_keywords?:string[]|null;medications:any;instructions?:string|null}[];
  rxInstanceKey?: number;
  initialViewMode?: 'edit' | 'preview';
}

export const PrescriptionPreviewEditor: React.FC<PrescriptionPreviewEditorProps> = ({
  prescriptionData,
  prescriptionHtml,
  patientName,
  patientId,
  doctorId,
  clinicId,
  sessionId,
  onSave,
  onCancel,
  canEndConsultation = false,
  appointmentId,
  clinical,
  onClinicalChange,
  editingRxId,
  onTemplateSaved,
  diagnosisTemplates = [],
  rxInstanceKey,
  initialViewMode = 'edit',
}) => {
  const [editedData, setEditedData] = useState<PrescriptionData>(() => {
    const d: any = normalizePrescriptionData(prescriptionData);
    if (!d.diagnosis && clinical?.diagnosis) d.diagnosis = clinical.diagnosis;
    return d;
  });
  // Follow-up auto-follows the longest medicine duration until the doctor picks a date.
  const followUpManual = useRef<boolean>(!!(normalizePrescriptionData(prescriptionData) as any).followUp);
  const autoFollowUp = autoFollowUpDate(editedData.medications || []);
  useEffect(() => {
    if (followUpManual.current || !autoFollowUp || autoFollowUp === editedData.followUp) return;
    setEditedData((prev) => ({ ...prev, followUp: autoFollowUp }));
  }, [autoFollowUp]); // eslint-disable-line react-hooks/exhaustive-deps
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateDescription, setTemplateDescription] = useState('');
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const [savedMeta, setSavedMeta] = useState<{ number: string | null; date: string | null } | null>(null);
  useEffect(() => {
    let active = true;
    setSavedMeta(null);
    if (!editingRxId) return;
    supabase.from('prescriptions').select('prescription_number,created_at').eq('id', editingRxId).maybeSingle().then(({ data, error }) => {
      if (active && !error && data) setSavedMeta({ number: data.prescription_number, date: data.created_at });
    });
    return () => { active = false; };
  }, [editingRxId]);
  const [vitals, setVitals] = useState<Record<string, any>>(() => ({ ...(clinical?.vitals || {}) }));
  const [assessment, setAssessment] = useState<string>(clinical?.assessment || '');
  const { layout: rxLayout, save: saveRxLayout } = useRxSectionLayout(clinicId);
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const rxOrder = rxOrderMap(rxLayout);
  const on = (k: string) => isRxSectionOn(rxLayout, k);
  const customSections = rxLayout.filter((sec) => sec.custom);
  // Custom section text lives on the prescription itself; AI Scribe may supply it keyed by title.
  const customValues: Record<string, string> = (() => {
    const raw = ((editedData as any).customSections || (editedData as any).custom_sections || {}) as Record<string, string>;
    const out: Record<string, string> = {};
    for (const sec of customSections) out[sec.key] = raw[sec.key] ?? raw[sec.title] ?? '';
    return out;
  })();
  const setCustomValue = (key: string, v: string) => setEditedData((prev) => ({ ...prev, customSections: { ...((prev as any).customSections || {}), [key]: v } } as any));
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
  const customHtml = (key: string) => {
    const sec = customSections.find((c) => c.key === key);
    const v = (customValues[key] || '').trim();
    if (!sec || !sec.enabled || !v) return '';
    return `<div data-rx-custom="1" style="margin-top: 16px; padding: 10px 14px; background-color: #f9fafb; border-radius: 6px; font-size: 12px;"><strong>${esc(sec.title)}:</strong><p style="margin: 4px 0 0; color: #374151;">${esc(v)}</p></div>`;
  };
  // Local string state for warnings to preserve spaces/blank lines while typing.
  // We only split back to the array on blur so filter(Boolean) never fires mid-keystroke.
  const [warningsText, setWarningsText] = useState<string>(() => normalizeWarnings(normalizePrescriptionData(prescriptionData).warnings).join('\n'));
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [followUpContainer, setFollowUpContainer] = useState<HTMLElement | undefined>();
  const followUpTriggerRef = useCallback((element: HTMLButtonElement | null) => {
    setFollowUpContainer(element?.closest<HTMLElement>('[role="dialog"]') || undefined);
  }, []);
  const setVital = (k: string, v: string) => {
    const next = { ...vitals, [k]: v };
    setVitals(next);
    onClinicalChange?.({ vitals: next });
  };

  // Re-normalise when a different prescription is passed in (the editor stays mounted for fast switching).
  useEffect(() => {
    const d: any = normalizePrescriptionData(prescriptionData);
    if (!d.diagnosis && clinical?.diagnosis) d.diagnosis = clinical.diagnosis;
    setEditedData(d);
    setWarningsText(normalizeWarnings(d.warnings).join('\n'));
    followUpManual.current = !!d.followUp;
    setViewMode(initialViewMode);
    setExpandedRow(null);
  }, [prescriptionData, rxInstanceKey, initialViewMode]);

  const [busyAction, setBusyAction] = useState<PrescriptionSaveAction | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>(initialViewMode);
  const medicationSuggestions = useMedicationSuggestions({ doctorId, clinicId });
  const [addMed, setAddMed] = useState<{ index: number; name: string } | null>(null);
  const rxPrefs = useRxWorkspacePrefs(clinicId);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [armedRow, setArmedRow] = useState<number | null>(null);
  const [aiFilling, setAiFilling] = useState(false);
  const [aiOptions, setAiOptions] = useState<Record<string, string[]>>({});
  const [quickAdd, setQuickAdd] = useState('');
  const [quickAddMode, setQuickAddMode] = useState<'medicine'|'product'|'lab'>('medicine');
  const [diagnosisCode, setDiagnosisCode] = useState('');
  const [activeClinicId, setActiveClinicId] = useState<string | undefined>(clinicId);
  const [multilingual, setMultilingual] = useState<RxMultilingual>(DEFAULT_RX_MULTILINGUAL);
  const [rxLang, setRxLang] = useState('en');
  const languageManual = useRef(false);
  const [printBranchId, setPrintBranchId] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setPrintBranchId(null);
    const cid = activeClinicId || clinicId;
    if (appointmentId && cid) supabase.from('appointments').select('branch_id').eq('id', appointmentId).eq('clinic_id', cid).maybeSingle().then(({ data }) => { if (active) setPrintBranchId(data?.branch_id ?? null); });
    return () => { active = false; };
  }, [appointmentId, activeClinicId, clinicId]);
  const [labDisplay, setLabDisplay] = useState<LabDisplay>('table');
  useEffect(() => {
    let active = true;
    setLabDisplay('table');
    languageManual.current = false;
    setRxLang('en');
    const cid = activeClinicId || clinicId;
    if (cid) fetchActiveLetterhead(cid, printBranchId).then(lh => {
      if (active) {
        const style = resolveRxStyle(lh.margins.rx_style);
        setLabDisplay(style.lab_display);
        setMultilingual(style.multilingual);
        if (!languageManual.current) setRxLang(style.multilingual.default_language);
      }
    }).catch(() => toast.error('Could not load prescription layout settings'));
    return () => { active = false; };
  }, [activeClinicId, clinicId, printBranchId]);
  const [clinicName, setClinicName] = useState<string>('');
  const { data: watermarkSettings } = useClinicWatermarkSettings(activeClinicId || clinicId);

  useEffect(() => {
    const cid = activeClinicId || clinicId;
    if (!cid) return;
    (supabase as any)
      .from('clinics')
      .select('clinic_name')
      .eq('id', cid)
      .maybeSingle()
      .then(({ data }: any) => {
        if (data?.clinic_name) setClinicName(data.clinic_name);
      });
  }, [activeClinicId, clinicId]);

  useEffect(() => {
    if (clinicId) {
      setActiveClinicId(clinicId);
      return;
    }
    let cancelled = false;
    (async () => {
      let found: string | undefined;
      if (appointmentId) {
        const { data } = await (supabase as any).from('appointments').select('clinic_id').eq('id', appointmentId).maybeSingle();
        found = data?.clinic_id;
      }
      if (!found && doctorId) {
        const { data } = await (supabase as any).from('doctor_profiles').select('clinic_id').eq('id', doctorId).maybeSingle();
        found = data?.clinic_id;
      }
      if (!cancelled && found) {
        setActiveClinicId(found);
      }
    })();
    return () => { cancelled = true; };
  }, [clinicId, appointmentId, doctorId]);

  const queryClient = useQueryClient();
  const [savingOption, setSavingOption] = useState(false);
  const addRxOption = async (type: RxOptionType, raw: string) => {
    const cid = activeClinicId || clinicId;
    const value = raw.trim();
    if (!cid || !value || savingOption) return;
    setSavingOption(true);
    try {
      const { data: rows, error: readError } = await supabase.from('lookup_values')
        .select('value_code, display_order').eq('clinic_id', cid).eq('lookup_type', type).eq('is_active', true);
      if (readError) throw readError;
      if (rows?.some(r => r.value_code.toLowerCase() === value.toLowerCase())) return;
      const values = rows?.length ? [] : RX_DEFAULTS[type];
      const order = Math.max(-1, ...(rows || []).map(r => r.display_order || 0)) + 1;
      const { error } = await supabase.from('lookup_values').insert([...values, { value, label: value }].map((o, i) => ({
        clinic_id: cid, lookup_type: type, value_code: o.value, value_label: o.label,
        display_order: order + i, is_active: true, metadata: {},
      })));
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ['rx-options', cid] });
      await queryClient.invalidateQueries({ queryKey: ['rx-options-admin', cid] });
      toast.success('Saved to clinic prescription options');
    } catch (e: any) { toast.error(e.message || 'Could not save prescription option'); }
    finally { setSavingOption(false); }
  };
  const rxOpts = useRxOptions(activeClinicId || clinicId);
  const FREQUENCY_OPTIONS = rxOpts.rx_frequency.map((o) => ({ v: o.value, l: o.label }));
  const [manageOpen, setManageOpen] = useState(false);
  const [expandedRow, setExpandedRow] = useState<number | null>(null);
  const [procMaster, setProcMaster] = useState<MasterSearchItem[]>([]);
  const [labMaster, setLabMaster] = useState<MasterSearchItem[]>([]);

  useEffect(() => {
    const procClinicId = activeClinicId || clinicId;
    if (!procClinicId) { setProcMaster([]); return; }
    const q = (supabase as any).from('clinic_procedures')
      .select('id, procedure_name, procedure_category, sessions_required')
      .eq('is_active', true).is('deleted_at', null).eq('clinic_id', procClinicId).order('procedure_name');
    q.then(({ data }: any) => setProcMaster((data || []).map((r: any) => ({
      id: r.id,
      name: r.procedure_name,
      category: r.procedure_category || undefined,
      badge: r.procedure_category || 'Procedure',
      sessions: r.sessions_required,
      value: r.procedure_name,
      label: r.procedure_category || undefined,
    }))));
  }, [activeClinicId, clinicId]);

  useEffect(() => {
    let q = (supabase as any).from('lab_test_catalog')
      .select('id, test_name, category, sample_type')
      .eq('is_active', true).order('test_name');
    if (activeClinicId) {
      q = q.or(`clinic_id.eq.${activeClinicId},clinic_id.is.null`);
    } else {
      q = q.is('clinic_id', null);
    }
    q.then(({ data }: any) => setLabMaster((data || []).map((r: any) => ({
      id: r.id,
      name: r.test_name,
      category: r.category || undefined,
      badge: r.category || 'Lab test',
      detail: r.sample_type ? `Sample: ${r.sample_type}` : undefined,
      value: r.test_name,
      label: r.category || undefined,
    }))));
  }, [activeClinicId]);
  // Lab tests already ordered for this visit appear on the prescription automatically.
  useEffect(() => {
    if (!appointmentId) return;
    (supabase as any).from('lab_test_orders').select('test_id, test_name').eq('appointment_id', appointmentId)
      .then(({ data }: any) => {
        if (!data?.length) return;
        setEditedData((p) => {
          const have = new Set((p.lab_tests || []).map((l) => l.name.toLowerCase()));
          const add = data.filter((o: any) => o.test_name && !have.has(o.test_name.toLowerCase()))
            .map((o: any) => ({ name: o.test_name, test_id: o.test_id, ordered: true }));
          return add.length ? { ...p, lab_tests: [...(p.lab_tests || []), ...add] } : p;
        });
      });
  }, [appointmentId, prescriptionData]);
  const [invMaster, setInvMaster] = useState<{ value: string; label?: string; id: string; price: number; gst: number; hsn: string | null }[]>([]);
  const [staffList, setStaffList] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    const cId = activeClinicId || clinicId;
    if (!cId) return;
    (supabase as any).from('inventory_items').select('id, item_name, strength, selling_price, mrp, gst_percent, hsn_code, current_stock')
      .eq('clinic_id', cId).eq('is_active', true).is('deleted_at', null).order('item_name').limit(1000)
      .then(({ data }: any) => setInvMaster((data || []).map((r: any) => ({ id: r.id, value: r.item_name + (r.strength ? ` ${r.strength}` : ''),
        label: `₹${Number(r.selling_price ?? r.mrp ?? 0)} · ${Number(r.current_stock ?? 0)} in stock`, price: Number(r.selling_price ?? r.mrp ?? 0),
        gst: Number(r.gst_percent || 0), hsn: r.hsn_code || null }))));
    (supabase as any).from('branch_staff').select('user_id, full_name, staff_role').eq('clinic_id', cId).eq('is_active', true).not('user_id', 'is', null).order('full_name')
      .then(({ data }: any) => {
        const seen = new Set<string>();
        setStaffList((data || []).filter((r: any) => !seen.has(r.user_id) && seen.add(r.user_id))
          .map((r: any) => ({ id: r.user_id, name: `${r.full_name || 'Staff'}${r.staff_role ? ` (${String(r.staff_role).replace(/_/g, ' ')})` : ''}` })));
      });
  }, [activeClinicId, clinicId]);
  const products = editedData.products || [];
  const setProducts = (l: NonNullable<PrescriptionData['products']>) => setEditedData((p) => ({ ...p, products: l }));
  /** In-house medicine → product line on the bill, sold by the prescribing doctor. */
  const toggleInHouse = (index: number, on: boolean) => setEditedData((p) => {
    const meds = [...p.medications];
    const med: any = meds[index];
    const key = `rx-${index}-${med.name}`;
    meds[index] = { ...med, in_house: on };
    let prods = (p.products || []).filter((x: any) => x.billed || x.from_rx !== key);
    if (on) {
      const n = (med.name || '').toLowerCase().trim();
      const hit = invMaster.find((o) => o.value.toLowerCase() === n) || invMaster.find((o) => n && o.value.toLowerCase().startsWith(n));
      prods = [...prods, { inventory_item_id: hit?.id || '', name: hit?.value || med.name, quantity: 1, unit_price: hit?.price || 0,
        gst_percent: hit?.gst || 0, hsn_code: hit?.hsn || null, sold_by: doctorId || null, from_rx: key } as any];
    }
    return { ...p, medications: meds, products: prods };
  });
  const labs = editedData.lab_tests || [];
  const setLabs = (l: NonNullable<PrescriptionData['lab_tests']>) => setEditedData((p) => ({ ...p, lab_tests: l }));
  const addLabToMaster = async (index: number, name: string) => {
    const cId = activeClinicId || clinicId;
    if (!cId) return;
    const { data, error } = await (supabase as any).from('lab_test_catalog')
      .insert({ clinic_id: cId, test_name: name, category: 'General', is_active: true }).select('id, test_name, category, sample_type').single();
    if (error) return toast.error(error.message || 'Could not add lab test');
    const newItem: MasterSearchItem = {
      id: data.id,
      name: data.test_name,
      category: data.category || 'General',
      badge: data.category || 'Lab test',
      detail: data.sample_type ? `Sample: ${data.sample_type}` : undefined,
      value: data.test_name,
      label: data.category || undefined,
    };
    setLabMaster((m) => [...m, newItem]);
    const l = [...labs]; l[index] = { ...l[index], name, test_id: data.id }; setLabs(l);
    toast.success(`"${name}" added to lab masters`);
  };
  const [loadingPrev, setLoadingPrev] = useState(false);

  /** Copy every medicine from this patient's last saved prescription into the current one. */
  const loadPreviousRx = async () => {
    if (!patientId) return toast.error('No patient selected');
    setLoadingPrev(true);
    try {
      const { data, error } = await (supabase as any)
        .from('prescriptions')
        .select('id, prescription_number, medications, prescription_metadata, created_at')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false })
        .limit(15);

      if (error) {
        console.error('[loadPreviousRx]', error);
        return toast.error(error.message || 'Could not load earlier prescriptions');
      }

      const rows = (data || []).filter((r: any) => !editingRxId || r.id !== editingRxId);

      let foundMeds: Medication[] = [];
      let matchedRx: any = null;

      for (const r of rows) {
        let rawList: any = r.medications;
        if (!rawList || (Array.isArray(rawList) && rawList.length === 0)) {
          rawList = r.prescription_metadata?.medications;
        }
        if (!rawList || (Array.isArray(rawList) && rawList.length === 0)) {
          rawList = r.prescription_metadata?.suggested_treatments?.medications;
        }
        if (!rawList || (Array.isArray(rawList) && rawList.length === 0)) {
          rawList = r.prescription_metadata?.treatment_suggestions?.medications;
        }

        if (typeof rawList === 'string') {
          try {
            rawList = JSON.parse(rawList);
          } catch {
            rawList = [];
          }
        }

        if (Array.isArray(rawList) && rawList.length > 0) {
          const parsed: Medication[] = rawList.map((m: any) => {
            if (typeof m === 'string') {
              const name = m.trim();
              if (!name) return null;
              return {
                name,
                dosage: '1 tablet',
                frequency: '1-0-1',
                frequency_label: '',
                timing: 'After food',
                duration: '7 days',
                instructions: '',
              } as Medication;
            }
            if (!m || typeof m !== 'object') return null;
            const name = String(m.name || m.brand_name || m.medicine_name || '').trim();
            if (!name) return null;
            return {
              name,
              generic_name: m.generic_name || undefined,
              strength: m.strength || '',
              dosage: m.dosage || m.dose || '1 tablet',
              frequency: m.frequency || '1-0-1',
              frequency_label: m.frequency_label || '',
              timing: m.timing || 'After food',
              duration: m.duration || '7 days',
              instructions: m.instructions || '',
              application_method: m.application_method || '',
              precautions: m.precautions || '',
            } as Medication;
          }).filter(Boolean) as Medication[];

          if (parsed.length > 0) {
            foundMeds = parsed;
            matchedRx = r;
            break;
          }
        }
      }

      if (!matchedRx || foundMeds.length === 0) {
        return toast.info('No earlier prescription with medicines for this patient');
      }

      setEditedData((p) => ({
        ...p,
        medications: [...p.medications.filter((m) => (m.name || '').trim()), ...foundMeds]
      }));

      const dateLabel = new Date(matchedRx.created_at).toLocaleDateString();
      const rxLabel = matchedRx.prescription_number ? `${matchedRx.prescription_number} (${dateLabel})` : dateLabel;
      toast.success(`Loaded ${foundMeds.length} medicine${foundMeds.length > 1 ? 's' : ''} from ${rxLabel}`);
    } catch (err: any) {
      console.error('[loadPreviousRx] unexpected error', err);
      toast.error('Failed to load previous prescription');
    } finally {
      setLoadingPrev(false);
    }
  };

  const handleOpenSaveTemplate = () => {
    if (!templateName && editedData.diagnosis) {
      setTemplateName(`${editedData.diagnosis} Regimen`);
    }
    setSaveTemplateOpen(true);
  };

  const handleSaveTemplate = async () => {
    const trimmedName = templateName.trim();
    if (!trimmedName) {
      toast.error('Please enter a template name');
      return;
    }

    const cleanMeds = (editedData.medications || [])
      .filter((m) => m && m.name && m.name.trim().length > 0)
      .map((m) => ({
        name: m.name.trim(),
        generic_name: m.generic_name?.trim() || undefined,
        strength: m.strength?.trim() || '',
        dosage: m.dosage?.trim() || '1 tablet',
        frequency: m.frequency?.trim() || '1-0-1',
        frequency_label: m.frequency_label?.trim() || '',
        timing: m.timing?.trim() || 'After food',
        duration: m.duration?.trim() || '7 days',
        instructions: m.instructions?.trim() || '',
        application_method: (m as any).application_method?.trim() || '',
        precautions: (m as any).precautions?.trim() || '',
      }));

    if (cleanMeds.length === 0 && !editedData.instructions?.trim() && !editedData.diagnosis?.trim()) {
      toast.error('Please add at least one medication, instruction, or diagnosis to save as a template');
      return;
    }

    setIsSavingTemplate(true);
    try {
      let effectiveDoctorId = doctorId;
      if (!effectiveDoctorId) {
        const { data: authData } = await supabase.auth.getUser();
        effectiveDoctorId = authData.user?.id || null;
      }

      const { error } = await (supabase as any).from('prescription_templates').insert({
        template_name: trimmedName,
        description: templateDescription.trim() || editedData.diagnosis?.trim() || null,
        default_condition_name: editedData.diagnosis?.trim() || null,
        condition_keywords: editedData.diagnosis?.trim()
          ? [editedData.diagnosis.trim().toLowerCase()]
          : null,
        medications: cleanMeds.length > 0 ? cleanMeds : null,
        instructions: editedData.instructions?.trim() || null,
        follow_up_instructions: editedData.followUp?.trim() || null,
        special_notes: warningsText.trim() || editedData.notes || null,
        clinic_id: clinicId || null,
        doctor_id: effectiveDoctorId || null,
        is_active: true,
        usage_count: 0,
      });

      if (error) {
        console.error('Save template error:', error);
        toast.error(error.message || 'Failed to save template');
        return;
      }

      toast.success(`Template "${trimmedName}" saved successfully`);
      setSaveTemplateOpen(false);
      setTemplateName('');
      setTemplateDescription('');
      onTemplateSaved?.();
    } catch (err: any) {
      console.error('Save template exception:', err);
      toast.error(err.message || 'Error saving template');
    } finally {
      setIsSavingTemplate(false);
    }
  };
  const [langs, setLangs] = useState<{ code: string; name: string }[]>([]);
  useEffect(() => {
    (supabase as any).from('prescription_languages').select('code, name').eq('is_active', true).order('sort_order')
      .then(({ data }: any) => setLangs(data || []));
  }, []);

  /** Pick a medicine in the quick-add box → a new pre-filled row; the box stays ready for the next one. */
  const quickAddMedicine = (s: any) => {
    setEditedData((prev) => {
      const hasNamed = prev.medications.some((m) => (m.name || '').trim());
      const base = hasNamed ? prev.medications : [];
      return {
        ...prev,
        medications: [
          ...base,
          {
            name: s.brand_name,
            generic_name: s.generic_name || undefined,
            strength: s.strength || '',
            dosage: s.default_dosage || '1 tablet',
            frequency: s.default_frequency || '1-0-1',
            frequency_label: s.default_frequency_label || (s.default_frequency ? resolveFrequencyLabel(s.default_frequency, '', rxOpts.rx_frequency) : ''),
            timing: s.default_timing || 'After food',
            duration: base.length > 0
              ? getNewMedicationDuration(base, s.default_duration || '7 days')
              : (s.default_duration || '7 days'),
            instructions: splitInstructionPresets(s.default_instructions)[0] || '',
            category: (s as any).category || '',
            application_method: s.default_application_method || '',
            precautions: s.default_precautions || '',
          } as any,
        ],
      };
    });
    setQuickAdd('');
  };

  // Rule-based clinical decision support: interactions, allergy conflicts, duplicate therapy.
  const safetyMeds = useMemo(
    () =>
      editedData.medications.map((m) => ({
        name: m.name || (m as any).brand_name,
        generic_name: (m as any).generic_name,
      })),
    [editedData.medications],
  );
  const safetyChecks = usePrescriptionSafetyChecks({
    patientId,
    clinicId: activeClinicId || clinicId,
    medications: safetyMeds,
    notifyInteractions: true,
  });

  const handleAnnotationBatchSaved = useCallback((summary: string) => {
    if (!summary) return;
    setEditedData((prev) => {
      const current = prev.instructions || '';
      if (current.includes(summary)) return prev;
      const note = `Site findings: ${summary}`;
      return { ...prev, instructions: current ? `${current}\n${note}` : note };
    });
  }, []);

  const updateMedication = (index: number, field: keyof Medication, value: string | number) => {
    setEditedData((prev) => {
      if (field === 'duration') {
        return {
          ...prev,
          medications: applyMedicationDuration(prev.medications, index, String(value ?? '')),
        };
      }
      const newMedications = [...prev.medications];
      const existing = newMedications[index];
      newMedications[index] =
        field === 'name' && existing?.name !== value
          ? { ...existing, name: String(value ?? ''), generic_name: undefined }
          : { ...existing, [field]: value };
      return { ...prev, medications: newMedications };
    });
  };

  const applySuggestion = (index: number, s: any) => {
    setEditedData((prev) => {
      const current = prev.medications[index];
      const baseMed = {
        ...current,
        name: s.brand_name,
        generic_name: s.generic_name || undefined,
        strength: s.strength || current?.strength || '',
        dosage: s.default_dosage || current?.dosage || '',
        frequency: s.default_frequency || current?.frequency || '',
        frequency_label: s.default_frequency_label || (s.default_frequency ? resolveFrequencyLabel(s.default_frequency, '', rxOpts.rx_frequency) : current?.frequency_label || ''),
        timing: s.default_timing || current?.timing || '',
        instructions: splitInstructionPresets(s.default_instructions)[0] || current?.instructions || '',
        category: (s as any).category || (current as any)?.category || '',
        application_method: (s as any).default_application_method || (current as any)?.application_method || '',
        precautions: (s as any).default_precautions || (current as any)?.precautions || '',
      } as any;

      let newMedications = [...prev.medications];
      if (index === 0) {
        const nextDuration = s.default_duration || current?.duration || '';
        newMedications[0] = baseMed;
        newMedications = applyMedicationDuration(newMedications, 0, nextDuration);
      } else {
        const nextDuration = current?.duration || prev.medications[0]?.duration || s.default_duration || '';
        newMedications[index] = { ...baseMed, duration: nextDuration };
      }
      return { ...prev, medications: newMedications };
    });
    setTimeout(() => {
      const el = document.getElementById(`med-duration-${index}`) as HTMLInputElement | null;
      if (el) {
        el.focus();
        el.select();
      }
    }, 50);
  };

  const moveMedication = (from: number, to: number) => {
    setExpandedRow(null);
    setEditedData((prev) => ({ ...prev, medications: moveItem(prev.medications, from, to) }));
  };
  const categoryOf = (m: any) => m?.category || medicationSuggestions.defaultFor(m?.name, m?.generic_name)?.category || '';
  const groupMedications = () => {
    setExpandedRow(null);
    setEditedData((prev) => ({ ...prev, medications: groupByCategory(prev.medications.map((m: any) => ({ ...m, category: categoryOf(m) })), categoryOf) }));
  };
  const instructionOptions = (m: any) => {
    const own = splitInstructionPresets(medicationSuggestions.defaultFor(m?.name, m?.generic_name)?.default_instructions).map((v) => ({ value: v, label: v }));
    const seen = new Set(own.map((o) => o.value.toLowerCase()));
    return [...own, ...rxOpts.rx_instructions.filter((o) => !seen.has(o.value.toLowerCase()))];
  };
  const aiFillMedicines = async () => {
    const cid = activeClinicId || clinicId;
    const meds = editedData.medications.filter((m) => (m.name || '').trim());
    if (!cid || !meds.length) return;
    setAiFilling(true);
    try {
      const { data, error } = await supabase.functions.invoke('rx-instruction-assist', {
        body: { clinic_id: cid, diagnosis: (editedData as any).diagnosis || '', medicines: meds.map((m: any) => ({ name: m.name, generic_name: m.generic_name || null })) },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      const byName = new Map<string, any>((data?.items || []).map((i: any) => [String(i.name).toLowerCase(), i]));
      setAiOptions((prev) => {
        const next = { ...prev };
        (data?.items || []).forEach((i: any) => { if (i?.name && i.instructions?.length) next[String(i.name).toLowerCase()] = i.instructions; });
        return next;
      });
      setEditedData((prev) => {
        const filled = prev.medications.map((m: any) => {
          const hit = byName.get(String(m.name || '').toLowerCase());
          if (!hit) return m;
          return { ...m, category: m.category || hit.category || '', instructions: m.instructions || hit.instructions?.[0] || '' };
        });
        return { ...prev, medications: rxPrefs.grouping ? groupByCategory(filled, (x: any) => x.category) : filled };
      });
      toast.success('AI suggestions added', { description: 'Please review every instruction before saving.' });
    } catch (e: any) {
      toast.error('AI suggestion failed', { description: e?.message || 'Please try again' });
    } finally {
      setAiFilling(false);
    }
  };

  const removeMedication = (index: number) => {
    const newMedications = editedData.medications.filter((_, i) => i !== index);
    setEditedData({ ...editedData, medications: newMedications });
  };

  const addMedication = () => {
    setEditedData((prev) => {
      const newMedication: Medication = {
        name: '',
        strength: '',
        dosage: '1 tablet',
        frequency: '1-0-1',
        frequency_label: 'Morning & Evening',
        timing: 'After food',
        duration: getNewMedicationDuration(prev.medications),
        instructions: ''
      };
      return { ...prev, medications: [...prev.medications, newMedication] };
    });
  };

  const handleFieldStep = (index: number, field: 'duration' | 'dosage', delta: number) => {
    const currentVal = (editedData.medications[index] as any)?.[field] || '';
    const nextVal = stepMedicationField(currentVal, delta, field);
    updateMedication(index, field, nextVal);
  };

  const handleStepKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number,
    field: 'duration' | 'dosage'
  ) => {
    let delta = 0;
    if (e.key === 'ArrowUp') {
      delta = e.shiftKey || e.ctrlKey || e.altKey || e.metaKey ? 5 : 1;
    } else if (e.key === 'ArrowDown') {
      delta = e.shiftKey || e.ctrlKey || e.altKey || e.metaKey ? -5 : -1;
    } else if (e.key === 'PageUp') {
      delta = 5;
    } else if (e.key === 'PageDown') {
      delta = -5;
    }

    if (delta !== 0) {
      e.preventDefault();
      handleFieldStep(index, field, delta);
    }
  };

  const updateProcedure = (index: number, field: keyof Procedure, value: string | number) => {
    const newProcedures = [...editedData.procedures];
    newProcedures[index] = { ...newProcedures[index], [field]: value };
    setEditedData({ ...editedData, procedures: newProcedures });
  };

  const removeProcedure = (index: number) => {
    const newProcedures = editedData.procedures.filter((_, i) => i !== index);
    setEditedData({ ...editedData, procedures: newProcedures });
  };

  const addProcedure = () => {
    const newProcedure: Procedure = {
      name: '',
      type: 'Therapeutic',
      frequency: 'Once every 2 weeks',
      sessions: 4,
      instructions: ''
    };
    setEditedData({ ...editedData, procedures: [...editedData.procedures, newProcedure] });
  };

  const generateUpdatedHtml = (): string => applyLabPresentation(generateRawHtml(), labDisplay, on('labs') ? editedData.lab_tests || [] : []);
  const generateRawHtml = (): string => {
    // Generate updated HTML from edited data
    const rxRow = (med: any, index: number) => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #e5e5e5;">${index + 1}</td>
        <td style="padding: 8px; border-bottom: 1px solid #e5e5e5;">
          <strong>${med.name || (med as any).brand_name || '[Select Brand in Editor]'}</strong>${(med as any).generic_name && (med as any).generic_name !== med.name ? ` <span style="color: #4b5563; font-size: 11px;">(Generic: ${(med as any).generic_name})</span>` : ''}
                    ${med.strength ? `<br><span style="color: #6b7280; font-size: 12px;">Strength: ${med.strength}</span>` : ''}
        </td>
        <td data-rx-translate="dosage_duration" style="padding: 8px; border-bottom: 1px solid #e5e5e5;">${med.dosage || '-'}</td>
        <td data-rx-translate="dosage_duration" style="padding: 8px; border-bottom: 1px solid #e5e5e5;">
          <strong style="font-family: monospace; font-size: 14px;">${med.frequency || '-'}</strong>
          ${(() => {
            const lbl = resolveFrequencyLabel(med.frequency, med.frequency_label, rxOpts.rx_frequency);
            return lbl ? `<br><span style="color: #666; font-size: 11px;">${lbl}</span>` : '';
          })()}
        </td>
        <td data-rx-translate="dosage_duration" style="padding: 8px; border-bottom: 1px solid #e5e5e5;">${med.timing || '-'}</td>
        <td data-rx-translate="dosage_duration" style="padding: 8px; border-bottom: 1px solid #e5e5e5;">${med.duration || '-'}</td>
        <td data-rx-translate="dosage_duration" style="padding: 8px; border-bottom: 1px solid #e5e5e5;">${(med as any).application_method || '-'}</td>
        <td data-rx-translate="instructions" style="padding: 8px; border-bottom: 1px solid #e5e5e5; font-size: 12px; color: #666;">${med.instructions || '-'}${(med as any).precautions ? `<br><strong style="color:#b45309">Precautions:</strong> ${(med as any).precautions}` : ''}</td>
      </tr>
    `;
    const outsideMeds = editedData.medications.filter((m: any) => !m.in_house);
    const inHouseMeds = editedData.medications.filter((m: any) => m.in_house);
    const medicationsHtml = outsideMeds.map(rxRow).join('');
    const inHouseHtml = inHouseMeds.length ? `
      <div style="margin-top: 20px; border: 2px solid #10b981; border-radius: 8px; background: #ecfdf5; padding: 8px;">
        <h3 style="margin: 0 0 8px; font-size: 13px; color: #047857; text-transform: uppercase;">Available at Clinic (In-house Products)</h3>
        <table style="width: 100%; border-collapse: collapse;"><thead><tr style="background-color: #d1fae5;">
          <th style="padding: 8px; text-align: left; font-size: 12px;">#</th><th style="padding: 8px; text-align: left; font-size: 12px;">Medicine</th>
          <th style="padding: 8px; text-align: left; font-size: 12px;">Dosage</th><th style="padding: 8px; text-align: left; font-size: 12px;">Frequency</th>
          <th style="padding: 8px; text-align: left; font-size: 12px;">Timing</th><th style="padding: 8px; text-align: left; font-size: 12px;">Duration</th><th style="padding: 8px; text-align: left; font-size: 12px;">Where</th>
          <th style="padding: 8px; text-align: left; font-size: 12px;">Instructions</th></tr></thead>
          <tbody>${inHouseMeds.map(rxRow).join('')}</tbody></table>
      </div>` : '';

    const proceduresHtml = inHouseHtml + (editedData.procedures.length ? `
      <div style="margin-top: 24px;">
        <h3 style="margin: 0 0 12px; font-size: 14px; color: #666; text-transform: uppercase;">Recommended Procedures</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background-color: #fef3c7;">
              <th style="padding: 10px 8px; text-align: left; font-size: 12px;">#</th>
              <th style="padding: 10px 8px; text-align: left; font-size: 12px;">Procedure</th>
              <th style="padding: 10px 8px; text-align: left; font-size: 12px;">Type</th>
              <th style="padding: 10px 8px; text-align: left; font-size: 12px;">Frequency</th>
              <th style="padding: 10px 8px; text-align: left; font-size: 12px;">Sessions</th>
              <th style="padding: 10px 8px; text-align: left; font-size: 12px;">Instructions</th>
            </tr>
          </thead>
          <tbody>
            ${editedData.procedures.map((proc, index) => `
              <tr>
                <td style="padding: 8px; border-bottom: 1px solid #fde68a;">${index + 1}</td>
                <td style="padding: 8px; border-bottom: 1px solid #fde68a;"><strong>${proc.name}</strong></td>
                <td style="padding: 8px; border-bottom: 1px solid #fde68a;">${proc.type || '-'}</td>
                <td style="padding: 8px; border-bottom: 1px solid #fde68a;">${proc.frequency || '-'}</td>
                <td style="padding: 8px; border-bottom: 1px solid #fde68a;">${proc.sessions || '-'}</td>
                <td style="padding: 8px; border-bottom: 1px solid #fde68a;">${proc.instructions || '-'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : '');
    const labList = (editedData.lab_tests || []).filter((l) => (l.name || '').trim());
    const labsHtml = labList.length ? `
      <div style="margin-top: 24px;">
        <h3 style="margin: 0 0 12px; font-size: 14px; color: #666; text-transform: uppercase;">Lab Tests Advised</h3>
        <ol style="margin: 0; padding-left: 20px; font-size: 13px;">
          ${labList.map((l) => `<li style="padding: 3px 0;"><strong>${l.name}</strong>${l.instructions ? ` — <span style="color:#666">${l.instructions}</span>` : ''}</li>`).join('')}
        </ol>
      </div>` : '';

    // If we have an existing prescription HTML template containing a table body, update it.
    if (prescriptionHtml && prescriptionHtml.includes('<tbody>')) {
      let withSections = prescriptionHtml.replace(
        /<tbody>[\s\S]*?<\/tbody>/,
        `<tbody>${medicationsHtml || '<tr><td colspan="7" style="padding:16px;text-align:center;color:#666;">No medications prescribed</td></tr>'}</tbody>`,
      );
      // Linear-time replacement of Recommended Procedures block (avoids regex backtracking on large HTML).
      const procTitleIdx = withSections.indexOf('Recommended Procedures');
      if (procTitleIdx !== -1) {
        const divStart = withSections.lastIndexOf('<div style="margin-top: 24px;">', procTitleIdx);
        const tableEnd = withSections.indexOf('</table>', procTitleIdx);
        const divEnd = tableEnd !== -1 ? withSections.indexOf('</div>', tableEnd) : -1;
        if (divStart !== -1 && divEnd !== -1) {
          withSections = withSections.slice(0, divStart) + proceduresHtml + labsHtml + withSections.slice(divEnd + 6);
        }
      }
      const withLabs = labsHtml && !withSections.includes('Lab Tests Advised')
        ? withSections.replace(/(<\/body>|$)/, `${labsHtml}$1`) : withSections;
      const customAll = customSections.map((c) => customHtml(c.key)).join('');
      const withCustom = customAll ? withLabs.replace(/(<\/body>|$)/, `${customAll}$1`) : withLabs;
      const finalHtml = applyFollowUpToHtml(withCustom, on('followUp') ? editedData.followUp : '');

      return orderPrescriptionMetadata(applyDiagnosisToHtml(finalHtml, (editedData as any).diagnosis));
    }

    // Otherwise (e.g. Manual Rx, new draft, or missing template), build the full HTML document.
    const todayStr = new Date(savedMeta?.date || editedData.prescriptionDate || Date.now()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const warningsList = normalizeWarnings(editedData.warnings);
    const warningsHtml = warningsList.length ? `
      <div style="margin-top: 16px; padding: 10px 14px; background-color: #fef2f2; border-left: 4px solid #ef4444; border-radius: 6px;">
        <strong style="color: #b91c1c; font-size: 12px;">Warnings & Precautions:</strong>
        <ul style="margin: 6px 0 0; padding-left: 18px; font-size: 12px; color: #7f1d1d;">
          ${warningsList.map((w) => `<li>${w}</li>`).join('')}
        </ul>
      </div>
    ` : '';

    const instructionsHtml = editedData.instructions ? `
      <div style="margin-top: 16px; padding: 10px 14px; background-color: #f9fafb; border-radius: 6px; font-size: 12px;">
        <strong>Instructions:</strong>
        <p style="margin: 4px 0 0; color: #374151;">${editedData.instructions.replace(/\n/g, '<br>')}</p>
      </div>
    ` : '';

    const followUpHtml = followUpBlock(editedData.followUp);
    const diagnosisHtml = `
          <div data-rx-diagnosis="1" style="margin-bottom: 16px;">
            <h3 style="margin: 0 0 6px; font-size: 13px; color: #666; text-transform: uppercase; letter-spacing: 0.5px;">Diagnosis</h3>
            <p style="margin: 0; font-size: 14px; font-weight: 600; color: #111;">${editedData.diagnosis}</p>
          </div>
        `;
    const medsTableHtml = `
        <!-- Rx Symbol & Legend -->
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
          <div style="font-size: 26px; font-weight: bold; color: #111;">℞</div>
          <div style="padding: 4px 8px; background-color: #f0f9ff; border-radius: 4px; font-size: 11px; color: #0369a1;">
            Frequency: M-A-E-N format (Morning-Afternoon-Evening-Night)
          </div>
        </div>

        <!-- Medications Table -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12px;">
          <thead>
            <tr style="background-color: #f3f4f6;">
              <th style="padding: 8px; text-align: left; border-bottom: 2px solid #e5e5e5; width: 30px;">#</th>
              <th style="padding: 8px; text-align: left; border-bottom: 2px solid #e5e5e5;">Medicine</th>
              <th style="padding: 8px; text-align: left; border-bottom: 2px solid #e5e5e5;">Dosage</th>
              <th style="padding: 8px; text-align: left; border-bottom: 2px solid #e5e5e5;">Frequency</th>
              <th style="padding: 8px; text-align: left; border-bottom: 2px solid #e5e5e5;">Timing</th>
              <th style="padding: 8px; text-align: left; border-bottom: 2px solid #e5e5e5;">Duration</th>
              <th style="padding: 8px; text-align: left; border-bottom: 2px solid #e5e5e5;">Where</th>
              <th style="padding: 8px; text-align: left; border-bottom: 2px solid #e5e5e5;">Instructions</th>
            </tr>
          </thead>
          <tbody>
            ${medicationsHtml || '<tr><td colspan="8" style="padding: 16px; text-align: center; color: #666;">No medications added yet</td></tr>'}
          </tbody>
        </table>

`;

    return `
      <div style="font-family: 'Inter', Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 24px; background: white; color: #111;">
        <!-- Header -->
        <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 16px;">
          <div>
            <h2 style="margin: 0; font-size: 20px; font-weight: 700; letter-spacing: 0.5px;">PRESCRIPTION</h2>
            <div style="font-size: 12px; color: #666; margin-top: 4px;">${clinicName || 'Clinic Prescription'}</div>
          </div>
          <div style="text-align: right; font-size: 12px; color: #555;">
            ${rxMetaHtml(savedMeta?.number, todayStr)}
          </div>
        </div>

        <!-- Patient Info -->
        <div style="background-color: #f9fafb; padding: 10px 14px; border-radius: 6px; margin-bottom: 16px; font-size: 12px; display: flex; gap: 20px; flex-wrap: wrap;">
          <div>Patient: <strong>${patientName || 'Patient'}</strong></div>
          ${editedData.patientAge ? `<div>Age: <strong>${editedData.patientAge}</strong></div>` : ''}
          ${editedData.patientGender ? `<div>Gender: <strong>${editedData.patientGender}</strong></div>` : ''}
        </div>

        ${rxLayout.filter((sec) => sec.enabled).map((sec) => {
          switch (sec.key) {
            case 'diagnosis': return editedData.diagnosis ? diagnosisHtml : '';
            case 'medications': return medsTableHtml;
            case 'procedures': return proceduresHtml;
            case 'labs': return labsHtml;
            case 'instructions': return instructionsHtml;
            case 'warnings': return warningsHtml;
            case 'followUp': return followUpHtml;
            default: return sec.custom ? customHtml(sec.key) : '';
          }
        }).join('')}

        <!-- Digital Disclaimer Footer -->
        <div data-rx-disclaimer="1" style="margin-top: 24px; padding-top: 12px; border-top: 1px solid #e5e5e5; text-align: center; font-size: 10px; color: #9ca3af;">
          Digitally generated · Powered by Medikno
        </div>
      </div>
    `;
  };

  const [translatedPreview, setTranslatedPreview] = useState<string | null>(null);
  const [previewTranslating, setPreviewTranslating] = useState(false);
  const [previewTranslationError, setPreviewTranslationError] = useState(false);
  const previewSource = viewMode === 'preview' ? generateUpdatedHtml() : '';
  useEffect(() => {
    let active = true;
    setTranslatedPreview(null);
    setPreviewTranslationError(false);
    if (!previewSource || rxLang === 'en') { setPreviewTranslating(false); return; }
    setPreviewTranslating(true);
    translateRxHtml(previewSource, multilingual, rxLang).then(html => {
      if (active) setTranslatedPreview(html);
    }).catch(() => {
      if (active) setPreviewTranslationError(true);
    }).finally(() => { if (active) setPreviewTranslating(false); });
    return () => { active = false; };
  }, [previewSource, rxLang, multilingual]);

  const handleSave = async (action: PrescriptionSaveAction) => {
    if (safetyChecks.isBlocked) {
      toast.error('Please acknowledge the severe safety finding(s) before saving.');
      return;
    }
    setBusyAction(action);
    try {
      let toSave = editedData;
      try {
        const r = await bookPrescriptionExtras(editedData, { clinicId: activeClinicId || clinicId, patientId, doctorId, appointmentId });
        toSave = r.data;
        if (r.labs || r.products) {
          setEditedData(r.data);
          toast.success([r.labs && `${r.labs} lab test(s) sent to the lab`, r.products && `${r.products} product(s) sold`].filter(Boolean).join(' · ') + ' — added to billing');
        }
      } catch (e: any) {
        toast.error(`Lab/product billing failed: ${e.message || e}`);
        return;
      }
      const updatedHtml = generateUpdatedHtml();
      await onSave(toSave, updatedHtml, action, rxLang);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrint = async () => {
    const { printHtmlDocument } = await import('@/utils/printHtmlDocument');
    const { loadPreprintedSetting } = await import('@/lib/print/preprintedStationery');
    try {
      const stationery = await loadPreprintedSetting(activeClinicId || clinicId);
      const html = await translateRxHtml(generateUpdatedHtml(), multilingual, rxLang);
      const opened = printHtmlDocument(html, `Prescription — ${patientName}`, stationery, {
        settings: watermarkSettings,
        scope: 'prescriptions',
        clinicName,
        customText: watermarkSettings?.custom_text,
      });
      if (!opened) toast.error('Please allow pop-ups to print the prescription');
    } catch {
      toast.error('Could not load clinic print settings. Please retry.');
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    let cleanup: (() => void) | null = null;
    try {
      if (editingRxId) {
        const { downloadPrescriptionPdf } = await import('@/lib/prescriptions/prescriptionPdf');
        await downloadPrescriptionPdf(editingRxId, patientName, rxLang, generateUpdatedHtml());
        toast.success('Prescription downloaded');
        return;
      }
      const [{ renderPrintHtml }, { generatePdfBlob }] = await Promise.all([
        import('@/utils/renderPrintElement'),
        import('@/utils/pdfGenerator'),
      ]);
      const cId = activeClinicId || clinicId;
      const { fetchActiveLetterhead, wrapHtmlWithLetterhead, fetchClinicHeaderBranding, buildClinicHeaderHtml } = await import('@/utils/clinicLetterhead');
      const [lh, branding] = await Promise.all([
        fetchActiveLetterhead(cId, printBranchId),
        fetchClinicHeaderBranding(cId),
      ]);
      let html = generateUpdatedHtml();
      if (isWatermarkActiveForScope(watermarkSettings, 'prescriptions')) {
        const wmHtml = buildWatermarkHtml(watermarkSettings, 'prescriptions', { clinicName });
        html = `<div style="position:relative">${wmHtml}${html}</div>`;
      }
      if (lh?.url) {
        html = wrapHtmlWithLetterhead(html, lh);
      } else if (branding) {
        const header = branding.headerHtml?.trim() || buildClinicHeaderHtml(branding);
        html = `<div class="clinic-print-header">${header}</div>` + html;
      }
      html = await translateRxHtml(html, multilingual, rxLang);
      const rendered = await renderPrintHtml(html);
      cleanup = rendered.cleanup;
      const hasLetterheadPage =
        rendered.container.querySelector('.rx-letterhead-page') !== null ||
        rendered.container.classList.contains('rx-letterhead-page');
      const filename = `prescription_${patientName.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
      const blob = await generatePdfBlob(rendered.container, filename, hasLetterheadPage ? [0, 0, 0, 0] : undefined);
      if (!blob) throw new Error('Could not generate the prescription PDF');
      const { savePdfBlob } = await import('@/lib/reports/savePdfFile');
      const res = await savePdfBlob(blob, filename);
      if (res.ok === false) throw new Error(res.error);
      toast.success('Prescription downloaded');
    } catch (err: any) {
      console.error('Download error:', err);
      toast.error('Could not generate PDF. Opening print view instead.');
      void handlePrint();
    } finally {
      cleanup?.();
      setIsDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <AddMedicineToMasterDialog open={!!addMed} onOpenChange={(o) => { if (!o) setAddMed(null); }}
        initialName={addMed?.name || ''} doctorId={doctorId} clinicId={clinicId}
        onAdded={(s) => { if (addMed) applySuggestion(addMed.index, s); setAddMed(null); }} />
      {/* Toggle View Mode */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-2">
          <Button
            variant={viewMode === 'edit' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('edit')}
          >
            Edit
          </Button>
          <Button
            variant={viewMode === 'preview' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('preview')}
          >
            <FileText className="h-4 w-4 mr-1" />
            Preview
          </Button>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSectionsOpen(true)}
            title="Choose which sections appear and their order"
          >
            <Settings2 className="h-4 w-4 mr-1" />
            Sections
          </Button>
          {!rxPrefs.locked && (
            <Button
              type="button"
              variant={rxPrefs.grouping ? 'secondary' : 'outline'}
              size="sm"
              aria-pressed={rxPrefs.grouping}
              onClick={async () => {
                const next = !rxPrefs.grouping;
                if (next && editedData.medications.length > 1) groupMedications();
                const err = await rxPrefs.save({ grouping: next });
                if (err) {
                  toast.error(err.message || 'Could not update grouping preference');
                } else {
                  toast.success(next ? 'Category grouping enabled' : 'Category grouping disabled');
                }
              }}
              title="Show category headings and group medicines"
            >
              <Layers className="h-4 w-4 mr-1" />
              Grouping {rxPrefs.grouping ? 'on' : 'off'}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenSaveTemplate}
            title="Save this prescription as a reusable template"
          >
            <BookmarkPlus className="h-4 w-4 mr-1 text-primary" />
            Save as Template
          </Button>
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-1" />
            Print
          </Button>
          <Button variant="outline" size="sm" onClick={handleDownload} disabled={isDownloading}>
            {isDownloading ? <Clock className="h-4 w-4 mr-1 animate-spin" /> : <Download className="h-4 w-4 mr-1" />}
            Download PDF
          </Button>
          <Badge variant="secondary">
            Patient: {patientName}
          </Badge>
        </div>
      </div>


      {/* Safety findings banner (always visible near top in both Edit & Preview; interactions never block continuing) */}
      <PrescriptionSafetyPanel
        findings={safetyChecks.findings}
        loading={safetyChecks.loading}
        checkingInteractions={safetyChecks.checkingInteractions}
        requiresAcknowledgement={safetyChecks.requiresAcknowledgement}
        acknowledged={safetyChecks.acknowledged}
        onAcknowledgeChange={safetyChecks.setAcknowledged}
      />

      {viewMode === 'preview' ? (
        <Card className="relative overflow-hidden">
          <WatermarkLayer
            scope="prescriptions"
            settings={watermarkSettings}
            clinicName={clinicName}
          />
          <CardContent className="p-6 relative z-10">
            {previewTranslating && <p className="text-sm text-muted-foreground mb-3">Translating prescription…</p>}
            {previewTranslationError && <p role="alert" className="text-sm text-destructive mb-3">Translation unavailable — showing English. Print and send will retry translation.</p>}
            <div 
              dangerouslySetInnerHTML={{ __html: translatedPreview ?? previewSource }} 
              className="prescription-preview"
            />
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Vitals, assessment & diagnosis — shared with the DermaSheet */}
          {(on('vitals') || on('assessment') || on('bodyMap') || on('diagnosis')) && <Card style={{ order: Math.min(...['vitals','assessment','bodyMap','diagnosis'].filter(on).map((k) => rxOrder[k])) }}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Vitals, Assessment & Diagnosis</CardTitle>
              {onClinicalChange && <p className="text-[11px] text-muted-foreground">Filled from the DermaSheet. Changes here are saved back to the DermaSheet.</p>}
            </CardHeader>
            <CardContent className="space-y-3">
              {on('vitals') && <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                {[['bp','BP (mmHg)','120/80'],['pulse','Pulse (bpm)','72'],['temperature','Temp (°F)','98.6'],['spo2','SpO₂ (%)','98'],['weight','Weight (kg)','60']].map(([k,l,ph]) => (
                  <div key={k}>
                    <Label className="text-[11px] text-muted-foreground">{l}</Label>
                    <Input className="h-9" value={vitals[k] || ''} placeholder={ph} onChange={(e) => setVital(k, e.target.value)} />
                  </div>
                ))}
              </div>}
              {on('assessment') && <div>
                <Label className="text-xs">Assessment</Label>
                <Textarea
                  rows={2}
                  value={assessment}
                  onChange={(e) => { setAssessment(e.target.value); onClinicalChange?.({ assessment: e.target.value }); }}
                  placeholder="Mild / Moderate / Severe — with details…"
                />
              </div>}
              {on('bodyMap') && patientId && doctorId && (
                <div>
                  <Label className="text-xs mb-2 block">Body Diagram</Label>
                  <MemoBodyMapAnnotator
                    patientId={patientId}
                    doctorId={doctorId}
                    sessionId={sessionId}
                    compact
                    fresh={!editingRxId}
                    instanceKey={rxInstanceKey}
                    onAnnotationBatchSaved={handleAnnotationBatchSaved}
                  />
                </div>
              )}
              {on('diagnosis') && <div>
                <Label className="text-xs">Diagnosis</Label>
                <div className="mb-2"><DiagnosisPicker mappedNames={diagnosisTemplates.flatMap(t => [t.default_condition_name || '', ...(t.condition_keywords || [])]).filter(Boolean)} onSelect={(diagnosis, code) => { setDiagnosisCode(code); setEditedData(prev => ({ ...prev, diagnosis })); onClinicalChange?.({ diagnosis }); }} /></div>
                <Input
                  value={editedData.diagnosis || ''}
                  onChange={(e) => { setDiagnosisCode(''); setEditedData({ ...editedData, diagnosis: e.target.value }); onClinicalChange?.({ diagnosis: e.target.value }); }}
                  placeholder="Enter diagnosis..."
                />
                <div className="mt-2 flex flex-wrap gap-2">{diagnosisTemplates.filter(t => diagnosisMatches(t, editedData.diagnosis || '', diagnosisCode)).map(t => <Button key={t.id} size="sm" variant="outline" onClick={() => {
                  if (editedData.medications.length && !window.confirm('Replace the current medicines with this regimen?')) return;
                  const normalized = normalizePrescriptionData({ medications: t.medications, instructions: t.instructions || '' } as any);
                  setEditedData(prev => ({ ...prev, medications: normalized.medications, instructions: normalized.instructions }));
                }}>Apply {t.template_name}</Button>)}</div>
              </div>}
            </CardContent>
          </Card>}

          {/* Medications */}
          <Card style={{ order: rxOrder.medications }}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Pill className="h-4 w-4" />
                  Medications ({editedData.medications.length})
                </CardTitle>
                <div className="flex gap-1">
                  {patientId && (
                    <Button size="sm" variant="outline" onClick={loadPreviousRx} disabled={loadingPrev}>
                      <History className="h-4 w-4 mr-1" />Load previous
                    </Button>
                  )}
                  {clinicId && (
                    <Button size="sm" variant="ghost" onClick={() => setManageOpen(true)} aria-label="Manage dropdown lists">
                      <Settings2 className="h-4 w-4" />
                    </Button>
                  )}
                  {rxPrefs.grouping && editedData.medications.length > 1 && (
                    <Button size="sm" variant="outline" onClick={groupMedications} title="Keep medicines of the same category together">
                      <Layers className="h-4 w-4 mr-1" />Group by category
                    </Button>
                  )}
                  {(activeClinicId || clinicId) && editedData.medications.some((m) => (m.name || '').trim()) && (
                    <Button size="sm" variant="outline" onClick={aiFillMedicines} disabled={aiFilling} title="Suggest category and instructions with AI">
                      {aiFilling ? <SpinIcon className="h-4 w-4 mr-1 animate-spin" /> : <Wand2 className="h-4 w-4 mr-1 text-primary" />}AI instructions
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={addMedication}>
                    <Plus className="h-4 w-4 mr-1" />
                    Add
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-primary/30 bg-accent/40 p-3 space-y-1">
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick Add item type">
                  {(['medicine','product','lab'] as const).map(mode => <Button key={mode} type="button" size="sm" variant={quickAddMode === mode ? 'default' : 'outline'} aria-pressed={quickAddMode === mode} onClick={() => { setQuickAddMode(mode); setQuickAdd(''); }}>{mode === 'medicine' ? <Pill className="mr-1 h-4 w-4" /> : mode === 'product' ? <Package className="mr-1 h-4 w-4" /> : <FlaskConical className="mr-1 h-4 w-4" />}{mode === 'lab' ? 'Lab test' : mode === 'product' ? 'Product' : 'Medicine'}</Button>)}
                </div>
                {quickAddMode === 'medicine' ? <MedicineNameInput value={quickAdd} placeholder="Search medicine" suggestions={medicationSuggestions} onChange={setQuickAdd} onPick={quickAddMedicine} /> : <MasterSearchInput value={quickAdd} placeholder={quickAddMode === 'product' ? 'Search stock product' : 'Search lab test'} items={quickAddMode === 'product' ? invMaster.map(i => ({...i,name:i.value})) : labMaster} onChange={setQuickAdd} onPick={item => { setEditedData(prev => addQuickRxItem(prev, quickAddMode === 'product' ? 'product' : 'lab', item, doctorId)); setQuickAdd(''); }} />}
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground bg-muted/40 px-3 py-1.5 rounded-md border border-border/40">
                <span>💡 <strong>Shortcuts:</strong> Type shortcut code (e.g. <code>dox100</code>) + <kbd className="px-1 py-0.5 bg-background border rounded text-[10px]">Tab</kbd> to auto-fill · <kbd className="px-1 py-0.5 bg-background border rounded text-[10px]">↑</kbd>/<kbd className="px-1 py-0.5 bg-background border rounded text-[10px]">↓</kbd> in <strong>Dosage/Duration</strong> steps ±1 (hold <kbd className="px-1 py-0.5 bg-background border rounded text-[10px]">Shift</kbd> for ±5) · <kbd className="px-1 py-0.5 bg-background border rounded text-[10px]">Enter</kbd> on Duration adds row</span>
              </div>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[1120px] text-sm">
                  <thead className="bg-muted/60 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-1 py-2 w-6" aria-label="Reorder" />
                      <th className="px-2 py-2 text-left w-8">#</th>
                      <th className="px-2 py-2 text-left min-w-[220px] max-w-[260px]">Medicine</th>
                      <th className="px-2 py-2 text-left min-w-[115px]">Dosage</th>
                      <th className="px-2 py-2 text-left min-w-[120px]">Frequency</th>
                      <th className="px-2 py-2 text-left min-w-[120px]">When</th>
                      <th className="px-2 py-2 text-left min-w-[110px]">Duration</th>
                      <th className="px-2 py-2 text-left min-w-[130px]">Where</th>
                      <th className="px-2 py-2 text-left min-w-[150px]">Instructions</th>
                      <th className="w-16" />
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {editedData.medications.map((med, index) => (
                      <React.Fragment key={index}>
                        {rxPrefs.grouping && categoryOf(med) && (index === 0 || categoryOf(editedData.medications[index - 1]).toLowerCase() !== categoryOf(med).toLowerCase()) && (
                          <tr className="bg-accent/40"><td colSpan={10} className="px-3 py-1 text-xs font-medium text-accent-foreground">{categoryOf(med)}</td></tr>
                        )}
                        <tr
                          className={`align-top ${dragFrom === index ? 'opacity-50' : ''} ${dragOver === index && dragFrom !== index ? 'border-t-2 border-t-primary' : ''}`}
                          draggable={armedRow === index}
                          onDragStart={(e) => { setDragFrom(index); e.dataTransfer.effectAllowed = 'move'; }}
                          onDragOver={(e) => { if (dragFrom !== null) { e.preventDefault(); setDragOver(index); } }}
                          onDrop={(e) => { e.preventDefault(); if (dragFrom !== null) moveMedication(dragFrom, index); setDragFrom(null); setDragOver(null); setArmedRow(null); }}
                          onDragEnd={() => { setDragFrom(null); setDragOver(null); setArmedRow(null); }}
                        >
                          <td className="px-1 py-2 align-middle">
                            <div className="flex flex-col items-center gap-0.5">
                              <button type="button" aria-label={`Move up medicine ${index + 1}`} disabled={index === 0} onClick={() => moveMedication(index, index - 1)} className="text-muted-foreground hover:text-foreground disabled:opacity-30"><ArrowUp className="h-3 w-3" /></button>
                              <span role="button" tabIndex={0} aria-label={`Drag medicine ${index + 1}`} title="Drag to reorder" className="cursor-grab text-muted-foreground hover:text-foreground"
                                onMouseDown={() => setArmedRow(index)} onMouseUp={() => setArmedRow(null)} onTouchStart={() => setArmedRow(index)}
                                onKeyDown={(e) => { if (e.altKey && e.key === 'ArrowUp' && index > 0) { e.preventDefault(); moveMedication(index, index - 1); } if (e.altKey && e.key === 'ArrowDown' && index < editedData.medications.length - 1) { e.preventDefault(); moveMedication(index, index + 1); } }}>
                                <GripVertical className="h-4 w-4" />
                              </span>
                              <button type="button" aria-label={`Move down medicine ${index + 1}`} disabled={index === editedData.medications.length - 1} onClick={() => moveMedication(index, index + 1)} className="text-muted-foreground hover:text-foreground disabled:opacity-30"><ArrowDown className="h-3 w-3" /></button>
                            </div>
                          </td>
                          <td className="px-2 py-2 text-xs text-muted-foreground">{index + 1}</td>
                          <td className="px-2 py-1.5 max-w-[260px]">
                            <MedicineNameInput
                              value={med.name}
                              strength={med.strength}
                              placeholder="Brand / generic"
                              suggestions={medicationSuggestions}
                              onChange={(v) => updateMedication(index, 'name', v)}
                              onPick={(s) => applySuggestion(index, s)}
                              onAddNew={(name) => setAddMed({ index, name })}
                            />
                            {((med as any).generic_name || med.strength) && (
                              <p className="mt-0.5 text-[11px] text-muted-foreground truncate">
                                {[(med as any).generic_name, med.strength].filter(Boolean).join(' · ')}
                              </p>
                            )}
                            {Array.isArray((med as any).smart_filled) && (med as any).smart_filled.length > 0 && (
                              <p className="mt-0.5 text-[10px] text-primary">✨ Smart filled: {(med as any).smart_filled.map((f: string) => f === 'generic_name' ? 'generic name' : f).join(', ')} — please review</p>
                            )}
                            <label className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground cursor-pointer">
                              <input type="checkbox" checked={!!(med as any).in_house}
                                onChange={(e) => toggleInHouse(index, e.target.checked)} />
                              In-house (sell from clinic)
                            </label>
                            {rxPrefs.grouping && (
                              <Input className="mt-1 h-7 text-[11px]" value={(med as any).category || ''} placeholder={categoryOf(med) || 'Category (e.g. Acne, Hair)'}
                                aria-label={`Category for medicine ${index + 1}`} onChange={(e) => updateMedication(index, 'category' as any, e.target.value)} />
                            )}
                          </td>
                          <td className="px-2 py-1.5">
                            <RxComboCell value={med.dosage || ''} options={rxOpts.rx_dosage} onAddNew={(activeClinicId || clinicId) && !savingOption ? (v) => void addRxOption('rx_dosage', v) : undefined} placeholder="1 tablet"
                              onKeyDown={(e) => handleStepKeyDown(e, index, 'dosage')}
                              onChange={(v) => updateMedication(index, 'dosage', v)} />
                          </td>
                          <td className="px-2 py-1.5">
                            <RxComboCell value={med.frequency || ''} options={rxOpts.rx_frequency} onAddNew={(activeClinicId || clinicId) && !savingOption ? (v) => void addRxOption('rx_frequency', v) : undefined} placeholder="1-0-1"
                              onChange={(v, o) => {
                                const meds = [...editedData.medications];
                                const nextLabel = o ? o.label : resolveFrequencyLabel(v, '', rxOpts.rx_frequency);
                                meds[index] = { ...meds[index], frequency: v, frequency_label: nextLabel };
                                setEditedData({ ...editedData, medications: meds });
                              }} />
                          </td>
                          <td className="px-2 py-1.5">
                            <RxComboCell value={med.timing || ''} options={rxOpts.rx_timing} onAddNew={(activeClinicId || clinicId) && !savingOption ? (v) => void addRxOption('rx_timing', v) : undefined} placeholder="After food"
                              onChange={(v) => updateMedication(index, 'timing', v)} />
                          </td>
                          <td className="px-2 py-1.5">
                            <RxComboCell id={`med-duration-${index}`} value={med.duration || ''} options={rxOpts.rx_duration} onAddNew={(activeClinicId || clinicId) && !savingOption ? (v) => void addRxOption('rx_duration', v) : undefined} placeholder="7 days"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && index === editedData.medications.length - 1) { e.preventDefault(); addMedication(); return; }
                                handleStepKeyDown(e, index, 'duration');
                              }}
                              onChange={(v) => updateMedication(index, 'duration', v)} />
                          </td>
                          <td className="px-2 py-1.5">
                            <RxComboCell value={(med as any).application_method || ''} options={rxOpts.rx_site} onAddNew={(activeClinicId || clinicId) && !savingOption ? (v) => void addRxOption('rx_site', v) : undefined} placeholder="Affected area"
                              onChange={(v) => updateMedication(index, 'application_method' as any, v)} />
                          </td>
                          <td className="px-2 py-1.5">
                            <RxComboCell value={med.instructions || ''}
                              options={[...(aiOptions[String(med.name || '').toLowerCase()] || []).map((v: string) => ({ value: v, label: `✨ ${v}` })), ...instructionOptions(med)]}
                              onAddNew={(activeClinicId || clinicId) && !savingOption ? (v) => void addRxOption('rx_instructions', v) : undefined}
                              onChange={(v) => updateMedication(index, 'instructions', v)} placeholder="Pick or type" />
                          </td>
                          <td className="px-1 py-1.5 whitespace-nowrap">
                            <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="More details"
                              onClick={() => setExpandedRow(expandedRow === index ? null : index)}>
                              <Settings2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" aria-label="Remove"
                              onClick={() => removeMedication(index)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        </tr>
                        {expandedRow === index && (
                          <tr className="bg-muted/30">
                            <td colSpan={2} />
                            <td colSpan={8} className="px-2 py-2">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                <div><Label className="text-xs">Generic / Composition</Label>
                                  <Input className="h-9" value={(med as any).generic_name || ''} placeholder="e.g., Adapalene 0.1%"
                                    onChange={(e) => updateMedication(index, 'generic_name' as any, e.target.value)} /></div>
                                <div><Label className="text-xs">Strength</Label>
                                  <Input className="h-9" value={med.strength || ''} placeholder="e.g., 0.1%"
                                    onChange={(e) => updateMedication(index, 'strength', e.target.value)} /></div>
                                <div><Label className="text-xs">Precautions</Label>
                                  <Input className="h-9" value={(med as any).precautions || ''} placeholder="e.g., Avoid sun exposure"
                                    onChange={(e) => updateMedication(index, 'precautions' as any, e.target.value)} /></div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                    <tr>
                      <td colSpan={9} className="p-0">
                        <button type="button" onClick={addMedication}
                          className="w-full flex items-center gap-1 px-3 py-2.5 text-sm text-primary hover:bg-accent/50">
                          <Plus className="h-4 w-4" /> {editedData.medications.length === 0 ? 'Add first medicine row' : 'Add row'}
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Procedures */}
          {on('procedures') && <Card style={{ order: rxOrder.procedures }}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Syringe className="h-4 w-4" />
                  Procedures ({editedData.procedures.length})
                </CardTitle>
                <Button size="sm" variant="outline" onClick={addProcedure}>
                  <Plus className="h-4 w-4 mr-1" />
                  Add
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[860px] text-sm">
                  <thead className="bg-muted/60 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-2 py-2 text-left w-8">#</th>
                      <th className="px-2 py-2 text-left min-w-[220px] max-w-[260px]">Procedure</th>
                      <th className="px-2 py-2 text-left min-w-[130px]">Type</th>
                      <th className="px-2 py-2 text-left min-w-[150px]">Frequency</th>
                      <th className="px-2 py-2 text-left min-w-[100px]">Sessions</th>
                      <th className="px-2 py-2 text-left min-w-[160px]">Instructions</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {editedData.procedures.map((proc, index) => (
                      <tr key={index} className="align-top">
                        <td className="px-2 py-2 text-xs text-muted-foreground">{index + 1}</td>
                        <td className="px-2 py-1.5">
                          <MasterSearchInput
                            value={proc.name || ''}
                            placeholder="Pick clinic procedure"
                            items={procMaster}
                            onChange={(v) => {
                              const ps = [...editedData.procedures];
                              ps[index] = { ...ps[index], name: v };
                              setEditedData({ ...editedData, procedures: ps });
                            }}
                            onPick={(item) => {
                              const ps = [...editedData.procedures];
                              ps[index] = {
                                ...ps[index],
                                name: item.name,
                                ...(item.sessions ? { sessions: item.sessions } : {}),
                              };
                              setEditedData({ ...editedData, procedures: ps });
                            }}
                            emptyLabel="No matching procedures in catalog"
                          />
                        </td>
                        <td className="px-2 py-1.5"><RxComboCell value={proc.type || ''} options={rxOpts.rx_proc_type} onAddNew={(activeClinicId || clinicId) && !savingOption ? (v) => void addRxOption('rx_proc_type', v) : undefined} placeholder="Therapeutic"
                          onChange={(v) => updateProcedure(index, 'type', v)} /></td>
                        <td className="px-2 py-1.5"><RxComboCell value={proc.frequency || ''} options={rxOpts.rx_proc_frequency} onAddNew={(activeClinicId || clinicId) && !savingOption ? (v) => void addRxOption('rx_proc_frequency', v) : undefined} placeholder="Once every 2 weeks"
                          onChange={(v) => updateProcedure(index, 'frequency', v)} /></td>
                        <td className="px-2 py-1.5"><RxComboCell value={proc.sessions ? String(proc.sessions) : ''} options={rxOpts.rx_proc_sessions} onAddNew={(activeClinicId || clinicId) && !savingOption ? (v) => void addRxOption('rx_proc_sessions', v) : undefined} placeholder="4"
                          onChange={(v) => updateProcedure(index, 'sessions', parseInt(v) || 0)} /></td>
                        <td className="px-2 py-1.5"><RxComboCell value={proc.instructions || ''} options={rxOpts.rx_proc_instructions || []} onAddNew={(activeClinicId || clinicId) && !savingOption ? (v) => void addRxOption('rx_proc_instructions', v) : undefined} placeholder="Instructions / Notes"
                          onChange={(v) => updateProcedure(index, 'instructions', v)} /></td>
                        <td className="px-1 py-1.5"><Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" aria-label="Remove procedure"
                          onClick={() => removeProcedure(index)}><Trash2 className="h-3.5 w-3.5" /></Button></td>
                      </tr>
                    ))}
                    <tr><td colSpan={7} className="p-0">
                      <button type="button" onClick={addProcedure} className="w-full flex items-center gap-1 px-3 py-2.5 text-sm text-primary hover:bg-accent/50">
                        <Plus className="h-4 w-4" /> {editedData.procedures.length === 0 ? 'Add first procedure' : 'Add row'}
                      </button>
                    </td></tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>}

          {/* Lab tests */}
          {on('labs') && <Card style={{ order: rxOrder.labs }}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <FlaskConical className="h-4 w-4" />
                Lab tests ({labs.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[600px] text-sm">
                  <thead className="bg-muted/60 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-2 py-2 text-left w-8">#</th>
                      <th className="px-2 py-2 text-left min-w-[240px]">Test</th>
                      <th className="px-2 py-2 text-left min-w-[180px]">Instructions</th>
                      <th className="px-2 py-2 text-left w-36">Book in our lab</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {labs.map((lab, index) => (
                      <tr key={index} className="align-top">
                        <td className="px-2 py-2 text-xs text-muted-foreground">{index + 1}</td>
                        <td className="px-2 py-1.5">
                          <MasterSearchInput
                            value={lab.name || ''}
                            placeholder="Pick lab test"
                            items={labMaster}
                            onChange={(v) => {
                              const l = [...labs];
                              l[index] = { ...l[index], name: v };
                              setLabs(l);
                            }}
                            onPick={(item) => {
                              const l = [...labs];
                              l[index] = { ...l[index], name: item.name, test_id: item.id || null };
                              setLabs(l);
                            }}
                            onAddNew={(activeClinicId || clinicId) ? (v) => void addLabToMaster(index, v) : undefined}
                            addLabel="Add to lab masters"
                            emptyLabel="No matching lab tests in catalog"
                          />
                          {lab.ordered && <Badge variant="secondary" className="mt-1 text-[10px]">Ordered for this visit</Badge>}
                        </td>
                        <td className="px-2 py-1.5"><Input className="h-9 text-sm" value={lab.instructions || ''} placeholder="e.g. Fasting sample"
                          onChange={(e) => { const l = [...labs]; l[index] = { ...l[index], instructions: e.target.value }; setLabs(l); }} /></td>
                        <td className="px-2 py-2">
                          {lab.ordered ? <span className="text-xs text-muted-foreground">Booked</span> : (
                            <label className="flex items-center gap-2 text-xs cursor-pointer">
                              <Checkbox checked={!!lab.book_in_lab} onCheckedChange={(v) => { const l = [...labs]; l[index] = { ...l[index], book_in_lab: !!v }; setLabs(l); }} />
                              Add to lab &amp; bill
                            </label>
                          )}
                        </td>
                        <td className="px-1 py-1.5"><Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" aria-label="Remove lab test"
                          onClick={() => setLabs(labs.filter((_, i) => i !== index))}><Trash2 className="h-3.5 w-3.5" /></Button></td>
                      </tr>
                    ))}
                    <tr><td colSpan={5} className="p-0">
                      <button type="button" onClick={() => setLabs([...labs, { name: '' }])} className="w-full flex items-center gap-1 px-3 py-2.5 text-sm text-primary hover:bg-accent/50">
                        <Plus className="h-4 w-4" /> {labs.length === 0 ? 'Add lab test' : 'Add row'}
                      </button>
                    </td></tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>}

          {/* Products sold */}
          {on('products') && <Card style={{ order: rxOrder.products }}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Package className="h-4 w-4" />
                Products sold ({products.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="bg-muted/60 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-2 py-2 text-left w-8">#</th>
                      <th className="px-2 py-2 text-left min-w-[220px]">Product</th>
                      <th className="px-2 py-2 text-left w-20">Qty</th>
                      <th className="px-2 py-2 text-left w-28">Price (₹)</th>
                      <th className="px-2 py-2 text-left w-52">Sold by</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {products.map((pr, index) => {
                      const upd = (patch: any) => { const l = [...products]; l[index] = { ...l[index], ...patch }; setProducts(l); };
                      return (
                        <tr key={index} className="align-top">
                          <td className="px-2 py-2 text-xs text-muted-foreground">{index + 1}</td>
                          <td className="px-2 py-1.5">
                            <RxComboCell value={pr.name} options={invMaster} placeholder="Pick product from stock"
                              onChange={(v, o: any) => upd(o ? { name: v, inventory_item_id: o.id, unit_price: o.price, gst_percent: o.gst, hsn_code: o.hsn } : { name: v, inventory_item_id: '' })} />
                            {pr.billed && <Badge variant="secondary" className="mt-1 text-[10px]">Billed</Badge>}
                            {!pr.billed && pr.name && !pr.inventory_item_id && <p className="mt-0.5 text-[11px] text-destructive">Pick from the list so stock and bill update</p>}
                          </td>
                          <td className="px-2 py-1.5"><Input type="number" min={1} className="h-9" value={pr.quantity} disabled={pr.billed}
                            onChange={(e) => upd({ quantity: Math.max(1, parseInt(e.target.value) || 1) })} /></td>
                          <td className="px-2 py-1.5"><Input type="number" min={0} className="h-9" value={pr.unit_price} disabled={pr.billed}
                            onChange={(e) => upd({ unit_price: Number(e.target.value) || 0 })} /></td>
                          <td className="px-2 py-1.5">
                            <Select value={pr.sold_by || ''} onValueChange={(v) => upd({ sold_by: v })} disabled={pr.billed}>
                              <SelectTrigger className="h-9"><SelectValue placeholder="Choose staff" /></SelectTrigger>
                              <SelectContent container={followUpContainer} className="z-[250]" collisionPadding={8}>
                                {doctorId && <SelectItem value={doctorId}>Me (doctor)</SelectItem>}
                                {staffList.filter((st) => st.id !== doctorId).map((st) => <SelectItem key={st.id} value={st.id}>{st.name}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-1 py-1.5">{!pr.billed && <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" aria-label="Remove product"
                            onClick={() => setProducts(products.filter((_, i) => i !== index))}><Trash2 className="h-3.5 w-3.5" /></Button>}</td>
                        </tr>
                      );
                    })}
                    <tr><td colSpan={6} className="p-0">
                      <button type="button" onClick={() => setProducts([...products, { inventory_item_id: '', name: '', quantity: 1, unit_price: 0, sold_by: doctorId || null }])}
                        className="w-full flex items-center gap-1 px-3 py-2.5 text-sm text-primary hover:bg-accent/50">
                        <Plus className="h-4 w-4" /> {products.length === 0 ? 'Add product sale' : 'Add row'}
                      </button>
                    </td></tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">On save, ticked lab tests go to the lab portal and products are taken from stock — both are added to the patient's bill.</p>
            </CardContent>
          </Card>}

          {/* Instructions & Follow-up */}
          {(on('instructions') || on('followUp') || on('warnings')) && <Card style={{ order: Math.min(...['instructions','followUp','warnings'].filter(on).map((k) => rxOrder[k])) }}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Instructions & Follow-up</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {on('instructions') && <div>
                <Label className="text-xs">General Instructions</Label>
                <Textarea
                  value={editedData.instructions || ''}
                  onChange={(e) => setEditedData({ ...editedData, instructions: e.target.value })}
                  placeholder="General instructions for the patient..."
                  rows={2}
                />
              </div>}
              {on('followUp') && <div>
                <Label className="text-xs">Follow-up Date</Label>
                <Popover open={followUpOpen} onOpenChange={setFollowUpOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal h-9"
                      ref={followUpTriggerRef}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                      {editedData.followUp
                        ? (() => {
                            const d = new Date(editedData.followUp);
                            return isValid(d) ? format(d, 'dd MMM yyyy') : editedData.followUp;
                          })()
                        : <span className="text-muted-foreground">Pick a date…</span>}
                      {!followUpManual.current && editedData.followUp && <span className="ml-auto text-[10px] text-muted-foreground">auto</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent container={followUpContainer} className="z-[250] w-auto max-w-[calc(100vw-1rem)] p-0" align="start" collisionPadding={8}>
                    <Calendar
                      mode="single"
                      selected={editedData.followUp && isValid(new Date(editedData.followUp)) ? new Date(editedData.followUp) : undefined}
                      onSelect={(date) => {
                        followUpManual.current = !!date;
                        setEditedData({ ...editedData, followUp: date ? format(date, 'yyyy-MM-dd') : '' });
                        setFollowUpOpen(false);
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>}
              {on('warnings') && <div>
                <Label className="text-xs">Warnings</Label>
                <Textarea
                  value={warningsText}
                  onChange={(e) => setWarningsText(e.target.value)}
                  onBlur={() => setEditedData({
                    ...editedData,
                    warnings: warningsText.split('\n').filter(Boolean)
                  })}
                  placeholder="One warning per line..."
                  rows={2}
                />
              </div>}
            </CardContent>
          </Card>}
          {customSections.filter((sec) => sec.enabled).map((sec) => (
            <Card key={sec.key} style={{ order: rxOrder[sec.key] }}>
              <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">{sec.title}</CardTitle></CardHeader>
              <CardContent>
                <Textarea rows={3} value={customValues[sec.key] || ''} placeholder={sec.placeholder || `Write ${sec.title.toLowerCase()}…`} onChange={(e) => setCustomValue(sec.key, e.target.value)} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <RxSectionSettingsDialog open={sectionsOpen} onOpenChange={setSectionsOpen} layout={rxLayout} onSave={saveRxLayout} />
      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto z-[200]" overlayClassName="z-[200]">
          <DialogHeader><DialogTitle>Prescription dropdown lists</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">Changes apply to every doctor in this clinic. Also in Masters → Pharmacy → Rx Dropdowns.</p>
          <RxOptionsManager clinicId={activeClinicId || clinicId} />
        </DialogContent>
      </Dialog>

      {/* Save as Template Dialog */}
      <Dialog open={saveTemplateOpen} onOpenChange={setSaveTemplateOpen}>
        <DialogContent className="sm:max-w-md z-[200]" overlayClassName="z-[200]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookmarkPlus className="h-5 w-5 text-primary" />
              Save Prescription as Template
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-xs text-muted-foreground">
              Save this prescription's medications and clinical instructions as a reusable template for quick reuse.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="template-name" className="text-xs font-semibold">
                Template Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="template-name"
                placeholder={editedData.diagnosis ? `e.g. ${editedData.diagnosis} Regimen` : 'e.g. Acne Standard Regimen'}
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && templateName.trim()) {
                    e.preventDefault();
                    void handleSaveTemplate();
                  }
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="template-desc" className="text-xs text-muted-foreground">
                Description / Condition (Optional)
              </Label>
              <Input
                id="template-desc"
                placeholder="e.g. Mild to moderate acne, twice daily topical care"
                value={templateDescription}
                onChange={(e) => setTemplateDescription(e.target.value)}
              />
            </div>
            <div className="rounded-md bg-muted/50 p-2.5 text-xs space-y-1 text-muted-foreground border">
              <div className="font-medium text-foreground">Template will include:</div>
              <div>• {editedData.medications.filter(m => m.name?.trim()).length} medication(s)</div>
              {editedData.diagnosis && <div>• Diagnosis: <span className="text-foreground">{editedData.diagnosis}</span></div>}
              {editedData.instructions && <div>• Instructions included</div>}
              {editedData.followUp && <div>• Follow-up timeline</div>}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSaveTemplateOpen(false)}
              disabled={isSavingTemplate}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSaveTemplate}
              disabled={isSavingTemplate || !templateName.trim()}
            >
              {isSavingTemplate ? (
                <>
                  <Clock className="h-4 w-4 mr-1.5 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-4 w-4 mr-1.5" /> Save Template
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Actions — sticky so doctors don't scroll back to the top */}
      <div className="sticky bottom-0 z-10 -mx-1 bg-background/95 backdrop-blur-sm border-t border-border py-2 px-1">
        <div className="flex items-center gap-2 flex-wrap">
          <Button size="sm" variant="outline" onClick={onCancel} disabled={!!busyAction}>
            <X className="h-4 w-4 mr-1.5" /> Cancel
          </Button>
          <div className="flex items-center gap-1.5">
            <Label className="text-xs text-muted-foreground whitespace-nowrap">Prescription language</Label>
            <select
              aria-label="Prescription language"
              value={rxLang}
              onChange={(e) => { languageManual.current = true; setRxLang(e.target.value); }}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="en">English only</option>
              {langs.filter(l => l.code !== 'en').map((l) => (
                <option key={l.code} value={l.code}>{multilingual.mode === 'single' ? l.name : `English + ${l.name}`}</option>
              ))}
            </select>
          </div>
          <div className="flex-1" />
          <Button
            size="sm"
            variant="outline"
            onClick={handleOpenSaveTemplate}
            disabled={!!busyAction}
            title="Save this prescription as a reusable template"
          >
            <BookmarkPlus className="h-4 w-4 mr-1.5 text-primary" /> Save as Template
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleSave('save')} disabled={!!busyAction || safetyChecks.isBlocked}>
            {busyAction === 'save' ? <Clock className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />} Save
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleSave('print')} disabled={!!busyAction || safetyChecks.isBlocked}>
            {busyAction === 'print' ? <Clock className="h-4 w-4 mr-1.5 animate-spin" /> : <Printer className="h-4 w-4 mr-1.5" />} Print
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleSave('whatsapp')} disabled={!!busyAction || safetyChecks.isBlocked}>
            {busyAction === 'whatsapp' ? <Clock className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />} WhatsApp
          </Button>
          {canEndConsultation && (
            <Button size="sm" onClick={() => handleSave('end')} disabled={!!busyAction || safetyChecks.isBlocked}>
              {busyAction === 'end' ? <Clock className="h-4 w-4 mr-1.5 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-1.5" />} Save & End Consultation
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
