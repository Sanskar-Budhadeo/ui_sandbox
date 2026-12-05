import { isFinalPackageSession, packageAmountToCollect } from "@/lib/billing/packageSettlement";
import { loadPackageVisitCoverage } from '@/lib/billing/packageVisitBilling';
import { useEffect, useMemo, useState } from "react";
import { fillConsentText } from "@/lib/consent/fillConsentText";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Stepper } from "@/components/ui/stepper";
import { CheckCircle, ClipboardCheck, DoorOpen, KeyRound, Shield, UserCheck, Users, Loader2 } from "lucide-react";
import { ProcedureChecklist } from "@/components/procedures/ProcedureChecklist";
import { ClinicProtocolChecklist } from "@/components/procedures/ClinicProtocolChecklist";
import { protocolReady, type ProtocolStep } from '@/lib/procedureProtocol';
import { ContraindicationAlert } from "@/components/procedures/ContraindicationAlert";
import { QuickCollectSheet } from "@/components/billing/QuickCollectSheet";
import { StaffPicker } from "@/shared/components/staff/StaffPicker";
import { useDoctorAuth } from "@/doctor/hooks/useDoctorAuth";
import { useContraindications } from "@/hooks/useContraindications";
import { useClinic } from "@/hooks/useClinic";
import { getProcedurePaymentTiming } from "@/hooks/useClinicSettings";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { requestArrivalOtp } from "@/components/procedures/requestArrivalOtp";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { ComprehensiveFacialScanInterface } from "@/components/doctor/ComprehensiveFacialScanInterface";
import { ComprehensiveHairScanInterface } from "@/components/doctor/ComprehensiveHairScanInterface";
import { Camera, Pencil, FileSignature, BadgeCheck, Star, Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ConsentQRGenerator } from "@/components/patient-profile/ConsentQRGenerator";
import { checkInPageEnabled, loadCheckInConfig, DEFAULT_CHECKIN_CONFIG, type ProcedureCheckInConfig } from "@/lib/procedureCheckInConfig";
import { ScanLocationChooser } from "@/components/scan/ScanLocationChooser";
import { SignaturePad } from "@/components/signature/SignaturePad";
import { Textarea } from "@/components/ui/textarea";
import { QuickPrescriptionDialog } from "@/doctor/components/QuickPrescriptionDialog";

const CONTRA_QS: [string, string][] = [
  ["sun", "Sun exposure or tanning in the last 72 hours"],
  ["retinoid", "Using retinoids / isotretinoin (or stopped recently)"],
  ["pregnant", "Pregnant or breastfeeding"],
  ["allergy", "Allergy to numbing cream, anaesthetic or any product"],
  ["infection", "Active infection, cold sore or open wound at the site"],
  ["newmeds", "New medicines or illness since the last session"],
];

interface ProcedureCheckInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCheckInSuccess?: () => void;
  session: {
    id: string;
    session_number: number;
    scheduled_date: string;
    status: string;
    therapist_id?: string | null;
    therapist_name?: string | null;
    room_id?: string | null;
    clinic_id?: string | null;
    booking: {
      patient_id: string;
      procedure_id?: string;
      doctor_id?: string | null;
      total_sessions?: number;
      appointment_id?: string | null;
      patient: { id?: string; full_name?: string; email?: string; phone?: string | null } | { id?: string; full_name?: string; email?: string; phone?: string | null }[];
      procedure: {
        id?: string;
        procedure_name: string;
        procedure_category?: string;
        doctor_id?: string | null;
        clinic_id?: string | null;
        precautions?: string | null;
        procedure_type?: { id?: string; analysis_category: string };
      };
    };
  };
}

interface Room { id: string; resource_name: string; resource_type: string; busy: boolean }

export interface ProcedureSessionConsumable {
  id: string;
  inventory_item_id: string;
  item_name: string;
  unit: string;
  default_quantity: number;
  quantity: number;
  is_required: boolean;
  selected: boolean;
  current_stock?: number | null;
  selling_price?: number;
  mrp?: number;
  notes?: string | null;
}

export const ProcedureCheckInDialog = ({ open, onOpenChange, onCheckInSuccess, session }: ProcedureCheckInDialogProps) => {
  const { clinic } = useClinic();
  const [step, setStep] = useState(1);
  const [checklistDone, setChecklistDone] = useState(false);
  const [safetyAck, setSafetyAck] = useState(false);
  const [ackedContra, setAckedContra] = useState<string[]>([]);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [therapistId, setTherapistId] = useState<string | null>(session.therapist_id ?? null);
  const [therapistName, setTherapistName] = useState<string | null>(null);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [splitAssist, setSplitAssist] = useState(false);
  const [assistingId, setAssistingId] = useState<string | null>(null);
  const [assistingShare, setAssistingShare] = useState(30);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [bookedTherapistId, setBookedTherapistId] = useState<string | null>(null);
  const [bookedTherapistName, setBookedTherapistName] = useState<string | null>(null);
  const [bookedRoomId, setBookedRoomId] = useState<string | null>(null);
  const [ownApptId, setOwnApptId] = useState<string | null>(null);
  const [editTherapist, setEditTherapist] = useState(false);
  const [editRoom, setEditRoom] = useState(false);
  const [consentTemplates, setConsentTemplates] = useState<any[]>([]);
  const [consentTplId, setConsentTplId] = useState<string | null>(null);
  const [patientSig, setPatientSig] = useState<string | null>(null);
  const [consentAgree, setConsentAgree] = useState(false);
  const [consentSaved, setConsentSaved] = useState(false);
  const [therapistSig, setTherapistSig] = useState<string | null>(null);
  const [signoffNotes, setSignoffNotes] = useState("");
  const [signoffAck, setSignoffAck] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [aftercare, setAftercare] = useState("");
  const [fbScore, setFbScore] = useState(0);
  const [fbPain, setFbPain] = useState(3);
  const [fbSide, setFbSide] = useState("");
  const [fbComments, setFbComments] = useState("");
  const [cfg, setCfg] = useState<ProcedureCheckInConfig>(DEFAULT_CHECKIN_CONFIG);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState('');
  const [configReload, setConfigReload] = useState(0);
  const [protocolSteps, setProtocolSteps] = useState<ProtocolStep[] | null>(null);
  const [protocolChecked, setProtocolChecked] = useState<Record<string, boolean>>({});
  const [protocolNotes, setProtocolNotes] = useState<Record<string, string>>({});
  const [protocolConfirmed, setProtocolConfirmed] = useState(false);
  const [consumables, setConsumables] = useState<ProcedureSessionConsumable[]>([]);
  const [consumablesLoading, setConsumablesLoading] = useState(false);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [vitals, setVitals] = useState({ bp: "", pulse: "", temp: "", spo2: "", weight: "" });
  const [contraAns, setContraAns] = useState<Record<string, boolean>>({});
  const [contraReviewed, setContraReviewed] = useState(false);
  const [collectOpen, setCollectOpen] = useState(false);
  const [payDue, setPayDue] = useState<{ total: number; extras: number; installments: number } | null>(null);
  const [payAck, setPayAck] = useState(false);
  const [packageInvoiceId, setPackageInvoiceId] = useState<string | undefined>();
  const [paymentRefresh, setPaymentRefresh] = useState(0);
  const [payLoadError, setPayLoadError] = useState(false);
  const [rxOpen, setRxOpen] = useState(false);
  const [rxDone, setRxDone] = useState(false);
  const isFinalSession = isFinalPackageSession(session.session_number, session.booking.total_sessions);
  useEffect(() => {
    if (!open || !((step === 6 && cfg.steps.payment) || step === 11)) return;
    let cancelled = false;
    setPayDue(null);
    setPayLoadError(false);
    setPackageInvoiceId(undefined);
    (async () => {
      let extras = 0, installments = 0;
      try {
        if (ownApptId) {
          const { data } = await (supabase as any).rpc("package_visit_extra_due", { p_appointment_id: ownApptId });
          extras = Number(data) || 0;
        }
      } catch { /* ignore */ }
      try {
        if (!clinic?.id || !ownApptId) throw new Error('Visit unavailable');
        const coverage = await loadPackageVisitCoverage(clinic.id, session.booking.patient_id, ownApptId);
        if (coverage.covered && !coverage.patientPackageId) throw new Error('Package link unavailable');
        if (coverage.patientPackageId) {
          const { data, error } = await supabase.from("patient_package_installments")
            .select("amount, paid_amount, due_date").eq('clinic_id', clinic.id)
            .eq('patient_package_id', coverage.patientPackageId);
          if (error) throw error;
          installments = packageAmountToCollect(data || [], format(new Date(), 'yyyy-MM-dd'), step === 11 && isFinalSession);
          if (!cancelled) setPackageInvoiceId(coverage.invoiceId);
        }
      } catch { if (!cancelled) setPayLoadError(true); }
      if (!cancelled) setPayDue({ total: extras + installments, extras, installments });
    })();
    return () => { cancelled = true; };
  }, [open, step, cfg.steps.payment, ownApptId, session.booking.patient_id, isFinalSession, clinic?.id, paymentRefresh]);
  const isOn = (n: number) => checkInPageEnabled(cfg, n);
  const go = (n: number) => {
    const dir = n < step ? -1 : 1;
    let t = n;
    while (t >= 1 && t <= 10 && !isOn(t)) t += dir;
    if (t > 10) { onOpenChange(false); reset(); return; }
    if (t < 1) return;
    setStep(t);
  };
  const [showDobFallback, setShowDobFallback] = useState(false);
  const [dobInput, setDobInput] = useState("");
  const [otpException, setOtpException] = useState(false);

  const { user } = useDoctorAuth();
  const payTiming = getProcedurePaymentTiming((clinic as any)?.settings);
  const [scanHere, setScanHere] = useState(false);
  const qc = useQueryClient();

  const procedureId = session.booking.procedure_id || session.booking.procedure.id;
  const { contraindications, checkPatientConditions } = useContraindications(procedureId, session.booking.procedure.procedure_type?.id);
  const contra = checkPatientConditions([], contraindications);
  const blocked = contra.hasAbsolute;

  const reset = () => {
    setStep(1); setChecklistDone(false); setSafetyAck(false); setAckedContra([]);
    setOtpVerified(false); setOtpException(false); setShowDobFallback(false); setDobInput(""); setTherapistId(session.therapist_id ?? null); setDoctorId(null);
    setSplitAssist(false); setAssistingId(null); setRoomId(null);
    setEditTherapist(false); setEditRoom(false);
    setConsentTplId(null); setPatientSig(null); setConsentAgree(false); setConsentSaved(false);
    setTherapistSig(null); setSignoffNotes(""); setSignoffAck(false);
    setAftercare(""); setFbScore(0); setFbPain(3); setFbSide(""); setFbComments("");
    setConsumables([]);
  };

  // Load consent forms for this procedure
  useEffect(() => {
    if (!open || !procedureId) return;
    (async () => {
      const { data } = await supabase.from("consent_templates")
        .select("id, template_name, template_description, template_content, requires_witness")
        .eq("procedure_id", procedureId).eq("is_active", true);
      const list = (data as any[]) || [];
      setConsentTemplates(list);
      setConsentTplId(list[0]?.id ?? null);
      const { data: existing } = await supabase.from("patient_consents")
        .select("id").eq("procedure_session_id", session.id).limit(1);
      if (existing && existing.length) setConsentSaved(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, procedureId, session.id]);

  // Load mapped consumables for this procedure (mandatory items default to selected, optional default to unselected)
  useEffect(() => {
    if (!open || !procedureId) return;
    let cancelled = false;
    setConsumablesLoading(true);
    (async () => {
      try {
        const { data: mappings, error: mapErr } = await supabase
          .from("procedure_consumables_map")
          .select(`
            id,
            inventory_item_id,
            default_quantity,
            is_required,
            notes,
            inventory_items (
              id,
              item_name,
              unit_of_measure,
              selling_price,
              mrp,
              current_stock
            )
          `)
          .eq("procedure_id", procedureId);

        if (mapErr) throw mapErr;
        if (cancelled) return;

        // Check if session already has saved consumables_used in progress_notes
        const savedConsumables: any[] = (session as any)?.progress_notes?.consumables_used || [];
        const savedMap = new Map<string, any>(savedConsumables.map((s: any) => [s.inventory_item_id, s]));

        const items: ProcedureSessionConsumable[] = (mappings || []).map((m: any) => {
          const inv = m.inventory_items;
          const isRequired = !!m.is_required;
          const saved = savedMap.get(m.inventory_item_id);
          const qty = saved ? Number(saved.quantity) : Number(m.default_quantity) || 1;
          const selected = saved !== undefined ? true : isRequired;

          return {
            id: m.id || m.inventory_item_id,
            inventory_item_id: m.inventory_item_id,
            item_name: inv?.item_name || "Consumable item",
            unit: inv?.unit_of_measure || "units",
            default_quantity: Number(m.default_quantity) || 1,
            quantity: qty > 0 ? qty : 1,
            is_required: isRequired,
            selected: isRequired ? true : selected, // Mandatory is pre-selected; Optional is unselected by default
            current_stock: inv?.current_stock ?? null,
            selling_price: Number(inv?.selling_price) || 0,
            mrp: Number(inv?.mrp) || 0,
            notes: m.notes || null,
          };
        });

        setConsumables(items);
      } catch (e) {
        console.warn("Failed to load procedure consumables:", e);
      } finally {
        if (!cancelled) setConsumablesLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, procedureId, session.id]);

  const toggleConsumable = (itemId: string, checked: boolean) => {
    setConsumables(prev =>
      prev.map(c => {
        if (c.inventory_item_id !== itemId) return c;
        if (c.is_required) return c; // Mandatory cannot be unchecked
        return { ...c, selected: checked };
      })
    );
  };

  const updateConsumableQuantity = (itemId: string, newQty: number) => {
    const qty = Math.max(1, newQty);
    setConsumables(prev =>
      prev.map(c => {
        if (c.inventory_item_id !== itemId) return c;
        return { ...c, quantity: qty };
      })
    );
  };

  const rawPatientProp = session.booking?.patient;
  const initialPatientName =
    (Array.isArray(rawPatientProp) ? rawPatientProp[0]?.full_name : rawPatientProp?.full_name) ||
    (session as any)?.patient?.full_name ||
    (session as any)?.patient_name ||
    "";
  const initialPatientPhone =
    (Array.isArray(rawPatientProp) ? rawPatientProp[0]?.phone : rawPatientProp?.phone) ||
    (session as any)?.patient?.phone ||
    "";

  const [resolvedPatientName, setResolvedPatientName] = useState<string>(initialPatientName);
  const [resolvedPatientPhone, setResolvedPatientPhone] = useState<string>(initialPatientPhone);
  const [resolvedPatientCode, setResolvedPatientCode] = useState<string>("");
  const [resolvedClinicName, setResolvedClinicName] = useState<string>(clinic?.clinic_name || (clinic as any)?.name || "");
  const [consentDoctorName, setConsentDoctorName] = useState<string | null>(null);

  // Sync patient name/phone when session changes
  useEffect(() => {
    const raw = session.booking?.patient;
    const name =
      (Array.isArray(raw) ? raw[0]?.full_name : raw?.full_name) ||
      (session as any)?.patient?.full_name ||
      (session as any)?.patient_name ||
      "";
    if (name) setResolvedPatientName(name);
    const phone = (Array.isArray(raw) ? raw[0]?.phone : raw?.phone) || (session as any)?.patient?.phone || "";
    if (phone) setResolvedPatientPhone(phone);
  }, [session]);

  // Sync clinic name when clinic bootstrap updates
  useEffect(() => {
    const cName = clinic?.clinic_name || (clinic as any)?.name;
    if (cName) setResolvedClinicName(cName);
  }, [clinic?.clinic_name, (clinic as any)?.name]);

  // Robust async resolution for patient profile, clinic name, patient code, and doctor/practitioner name (KAN-89)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const patientId = session.booking?.patient_id || (session as any)?.patient_id;
    const procId = session.booking?.procedure_id || (session.booking?.procedure as any)?.id;
    const candidateClinicId = clinic?.id || (session as any)?.clinic_id || (session.booking?.procedure as any)?.clinic_id;

    // 1. Resolve Patient Name & Phone from profiles if missing
    if (patientId) {
      supabase.from("profiles").select("full_name, phone").eq("id", patientId).maybeSingle().then(({ data }) => {
        if (!cancelled && data) {
          if (data.full_name) setResolvedPatientName(data.full_name);
          if (data.phone) setResolvedPatientPhone(data.phone);
        }
      });
    }

    // 2. Resolve Clinic Patient Code
    if (patientId && candidateClinicId) {
      supabase.from("clinic_patient_relationships")
        .select("clinic_patient_id, patient_code")
        .eq("clinic_id", candidateClinicId)
        .eq("patient_id", patientId)
        .maybeSingle()
        .then(({ data }) => {
          if (!cancelled && data) {
            setResolvedPatientCode((data as any).clinic_patient_id || (data as any).patient_code || "");
          }
        });
    }

    // 3. Resolve Clinic Name if not loaded from useClinic
    (async () => {
      let cName = clinic?.clinic_name || (clinic as any)?.name || null;
      if (!cName && candidateClinicId) {
        const { data: c } = await supabase.from("clinics").select("clinic_name").eq("id", candidateClinicId).maybeSingle();
        cName = c?.clinic_name ?? null;
      }
      if (!cName && (ownApptId || (session.booking as any)?.appointment_id)) {
        const targetApptId = ownApptId || (session.booking as any)?.appointment_id;
        const { data: a } = await supabase.from("appointments").select("clinic_id, clinics(clinic_name)").eq("id", targetApptId).maybeSingle();
        cName = (a as any)?.clinics?.clinic_name || null;
        if (!cName && a?.clinic_id) {
          const { data: c } = await supabase.from("clinics").select("clinic_name").eq("id", a.clinic_id).maybeSingle();
          cName = c?.clinic_name ?? null;
        }
      }
      if (!cName && procId) {
        const { data: cp } = await supabase.from("clinic_procedures").select("clinic_id, clinics(clinic_name)").eq("id", procId).maybeSingle();
        cName = (cp as any)?.clinics?.clinic_name || null;
        if (!cName && (cp as any)?.clinic_id) {
          const { data: c } = await supabase.from("clinics").select("clinic_name").eq("id", (cp as any).clinic_id).maybeSingle();
          cName = c?.clinic_name ?? null;
        }
      }
      if (!cancelled && cName) {
        setResolvedClinicName(cName);
      }
    })();

    // 4. Resolve Doctor / Practitioner Name through profiles (KAN-89 rule: check doctor_profiles user_id -> profiles)
    const resolveDocName = async (candidate: string | null | undefined): Promise<string | null> => {
      if (!candidate) return null;
      try {
        const { data: dp } = await supabase.from("doctor_profiles").select("user_id").or(`id.eq.${candidate},user_id.eq.${candidate}`).limit(1).maybeSingle();
        const targetUserId = dp?.user_id || candidate;
        const { data: prof } = await supabase.from("profiles").select("full_name").eq("id", targetUserId).maybeSingle();
        const name = (prof as any)?.full_name?.trim();
        if (!name) return null;
        return /^dr\.?\s/i.test(name) ? name : `Dr. ${name}`;
      } catch {
        return null;
      }
    };

    (async () => {
      // Priority 1: User-selected doctorId
      if (doctorId) {
        const n = await resolveDocName(doctorId);
        if (!cancelled && n) { setConsentDoctorName(n); return; }
      }
      // Priority 2: Doctor on procedure booking
      const bkDoc = (session.booking as any)?.doctor_id;
      if (bkDoc) {
        const n = await resolveDocName(bkDoc);
        if (!cancelled && n) { setConsentDoctorName(n); return; }
      }
      // Priority 3: Doctor on procedure
      const procDoc = (session.booking?.procedure as any)?.doctor_id;
      if (procDoc) {
        const n = await resolveDocName(procDoc);
        if (!cancelled && n) { setConsentDoctorName(n); return; }
      }
      // Priority 4: Doctor on linked appointment
      const targetApptId = ownApptId || (session.booking as any)?.appointment_id;
      if (targetApptId) {
        const { data: ap } = await supabase.from("appointments").select("doctor_id").eq("id", targetApptId).maybeSingle();
        if (ap?.doctor_id) {
          const n = await resolveDocName(ap.doctor_id);
          if (!cancelled && n) { setConsentDoctorName(n); return; }
        }
      }
      // Priority 5: Assigned therapist
      const currentTherapist = therapistName || bookedTherapistName || session.therapist_name;
      if (currentTherapist) {
        if (!cancelled) { setConsentDoctorName(currentTherapist); return; }
      }
      // Priority 6: Logged in doctor/staff user profile
      if (user?.id) {
        const n = await resolveDocName(user.id);
        if (!cancelled && n) { setConsentDoctorName(n); return; }
      }
    })();

    return () => { cancelled = true; };
  }, [open, doctorId, user?.id, session, ownApptId, clinic, therapistName, bookedTherapistName]);

  const effectivePatientName = resolvedPatientName ||
    (Array.isArray(session.booking?.patient) ? session.booking.patient[0]?.full_name : session.booking?.patient?.full_name) ||
    (session as any)?.patient?.full_name ||
    (session as any)?.patient_name ||
    "";

  const effectiveClinicName = resolvedClinicName ||
    clinic?.clinic_name ||
    (clinic as any)?.name ||
    "";

  const effectiveDoctorName = consentDoctorName ||
    therapistName ||
    bookedTherapistName ||
    session.therapist_name ||
    "";

  const rawProc = session.booking?.procedure;
  const effectiveProcedureName =
    (Array.isArray(rawProc) ? rawProc[0]?.procedure_name : rawProc?.procedure_name) ||
    (session as any)?.procedure_name ||
    "";

  // KAN-89: fill patient/doctor/clinic placeholders via the shared normalizer.
  const consentText = (c: any): string => fillConsentText(c, {
    patient_name: effectivePatientName,
    patient_phone: resolvedPatientPhone,
    patient_code: resolvedPatientCode,
    clinic_name: effectiveClinicName,
    doctor_name: effectiveDoctorName,
    procedure_name: effectiveProcedureName,
    date: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
  });

  const checkConsentSigned = async () => {
    let q = supabase.from("patient_consents").select("id")
      .eq("patient_id", session.booking.patient_id).eq("consent_status", "signed")
      .gte("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString());
    if (consentTplId) q = q.eq("template_id", consentTplId);
    const { data } = await q.limit(1);
    if (data && data.length) {
      await supabase.from("patient_consents").update({ procedure_session_id: session.id } as any).eq("id", (data[0] as any).id);
      setConsentSaved(true); toast.success("Patient signed the consent"); return true;
    }
    toast.info("Not signed yet", { description: "Ask the patient to finish signing on their phone." });
    return false;
  };

  const saveConsent = async () => {
    if (!user || !consentTplId || !patientSig) return;
    setSaving(true);
    try {
      const tpl = consentTemplates.find((t) => t.id === consentTplId);
      const now = new Date().toISOString();
      const { error } = await supabase.from("patient_consents").insert({
        patient_id: session.booking.patient_id,
        doctor_id: user.id,
        template_id: consentTplId,
        procedure_session_id: session.id,
        appointment_id: ownApptId,
        consent_content: tpl?.template_content ?? {},
        consent_status: "signed",
        signature_data: patientSig,
        signature_timestamp: now,
        recorded_by: user.id,
        recorded_by_role: "staff",
        device_info: navigator.userAgent.slice(0, 200),
      } as any);
      if (error) throw error;
      setConsentSaved(true);
      toast.success("Consent signed");
      go(8);
    } catch (e: any) {
      toast.error("Could not save consent", { description: e?.message });
    } finally { setSaving(false); }
  };

  const completeProcedure = async () => {
    if (!user || (cfg.steps.signoff && !therapistSig)) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const tId = therapistId || user.id;
      let tName = therapistName;
      if (!tName) {
        const { data: p } = await supabase.from("profiles").select("full_name").eq("id", tId).maybeSingle();
        tName = (p as any)?.full_name ?? null;
        if (tName) setTherapistName(tName);
      }
      const usedConsumables = consumables.filter(c => c.selected);
      const consumablesPayload = usedConsumables.map(c => ({
        inventory_item_id: c.inventory_item_id,
        item_name: c.item_name,
        quantity: c.quantity,
        unit: c.unit,
        is_required: c.is_required,
        unit_cost: c.selling_price || c.mrp || 0,
        mrp: c.mrp || c.selling_price || 0,
        charged_price: c.selling_price || 0,
      }));

      const { data: cur } = await supabase.from("procedure_sessions").select("progress_notes").eq("id", session.id).maybeSingle();
      const notes = {
        ...(((cur as any)?.progress_notes) || {}),
        ...(cfg.steps.signoff ? { therapist_signature: therapistSig, therapist_signoff_at: now, therapist_signoff_by: tId } : { signoff_disabled: true }),
        consumables_used: consumablesPayload,
      };
      const { error } = await supabase.from("procedure_sessions").update({
        status: "completed",
        completed_at: now,
        completed_by: user.id,
        therapist_id: tId,
        therapist_name: tName,
        ...(cfg.steps.signoff ? { therapist_signature_data: therapistSig, therapist_signed_at: now } : {}),
        session_notes: signoffNotes || null,
        progress_notes: notes,
      } as any).eq("id", session.id);
      if (error) throw error;

      // Sync consumables to appointment_consumables if an appointment is linked
      if (ownApptId && usedConsumables.length > 0) {
        try {
          const { data: existing } = await supabase
            .from("appointment_consumables")
            .select("inventory_item_id")
            .eq("appointment_id", ownApptId);
          const existingIds = new Set((existing || []).map((e: any) => e.inventory_item_id));
          const toInsert = usedConsumables
            .filter(c => !existingIds.has(c.inventory_item_id))
            .map(c => ({
              appointment_id: ownApptId,
              inventory_item_id: c.inventory_item_id,
              quantity_used: c.quantity,
              unit_cost: c.selling_price || c.mrp || 0,
              mrp: c.mrp || c.selling_price || 0,
              charged_price: c.selling_price || 0,
              is_auto_added: c.is_required,
            }));
          if (toInsert.length > 0) {
            await supabase.from("appointment_consumables").insert(toInsert);
          }
        } catch (consumableErr) {
          console.warn("Could not record appointment consumables:", consumableErr);
        }
      }
      await syncAppointment({ status: "completed" });
      qc.invalidateQueries({ queryKey: ["procedureSessions"] });
      qc.invalidateQueries({ queryKey: ["procedureBookings"] });
      toast.success("Procedure completed and signed off");
      onCheckInSuccess?.();
      setSessionCompleted(true);
      setStep(10);
    } catch (e: any) {
      toast.error("Could not complete procedure", { description: e?.message });
    } finally { setSaving(false); }
  };

  // Keep the linked calendar appointment in step with the session
  const syncAppointment = async (patch: Record<string, any>) => {
    if (!ownApptId) return;
    const { error } = await supabase.from("appointments").update({ ...patch, updated_at: new Date().toISOString() } as any).eq("id", ownApptId);
    if (error) toast.warning("Calendar card not updated", { description: error.message });
  };

  const finishProcedure = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const { data: cur } = await supabase.from("procedure_sessions").select("progress_notes").eq("id", session.id).maybeSingle();
      const notes = { ...(((cur as any)?.progress_notes) || {}), aftercare_notes: aftercare || null, finished_at: now, finished_by: user.id };
      await supabase.from("procedure_sessions").update({ progress_notes: notes } as any).eq("id", session.id);
      if (fbScore > 0) {
        const { error } = await supabase.from("procedure_session_feedback").insert({
          session_id: session.id,
          patient_id: session.booking.patient_id,
          doctor_id: user.id,
          booking_id: (session as any).booking_id ?? (session.booking as any).id,
          satisfaction_score: fbScore,
          pain_level: fbPain,
          side_effects: fbSide || null,
          comments: fbComments || null,
          requires_attention: fbScore <= 2 || fbPain >= 8,
        } as any);
        if (error) throw error;
      }
      qc.invalidateQueries({ queryKey: ["procedureSessions"] });
      qc.invalidateQueries({ queryKey: ["session-signatures"] });
      toast.success("Session record completed");
      setStep(11);
    } catch (e: any) {
      toast.error("Could not save aftercare/feedback", { description: e?.message });
    } finally { setSaving(false); }
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setConfigLoading(true); setConfigError('');
    setProtocolConfirmed(false); setProtocolChecked({}); setProtocolNotes({});
    setChecklistDone(false); setSessionCompleted(false);
    const scope = session.clinic_id || session.booking.procedure.clinic_id || clinic?.id;
    if (!scope || !procedureId) {
      setConfigError('Procedure clinic unavailable'); setConfigLoading(false); return;
    }
    Promise.all([loadCheckInConfig(scope, procedureId), supabase.from('clinic_procedures').select('protocol_steps').eq('clinic_id', scope).eq('id', procedureId).single()]).then(async ([c, result]) => {
      if (result.error) throw result.error;
      if (cancelled) return;
      setCfg(c);
      setProtocolSteps(result.data.protocol_steps as unknown as ProtocolStep[] | null);
      if (result.data.protocol_steps !== null) setChecklistDone(true);
      const first = [1, 2, 3, 4, 5].find(n => checkInPageEnabled(c, n)) ?? 6;
      // Resume: an already checked-in session continues after check-in
      const { data: cur, error: sessionError } = await supabase.from("procedure_sessions").select("status").eq("id", session.id).maybeSingle();
      if (sessionError) throw sessionError;
      if (cancelled) return;
      const st = (cur as any)?.status ?? (session as any).status;
      if (st === "completed") { setSessionCompleted(true); setStep(10); return; }
      if (st === "checked_in") {
        const { data: cons } = await supabase.from("patient_consents").select("id").eq("procedure_session_id", session.id).limit(1);
        const signed = !!cons?.length;
        const order = signed ? [8, 9] : [7, 8, 9];
        const keys: Record<number, string> = { 7: "consent", 8: "scan", 9: "signoff" };
        const next = order.find((n) => (c.steps as any)[keys[n]]);
        setStep(next ?? 10);
        return;
      }
      setStep(first);
    }).catch(e => { if (!cancelled) setConfigError(e.message); }).finally(() => { if (!cancelled) setConfigLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, clinic?.id, procedureId, session.id, configReload]);

  // Load therapist + room assigned at booking time
  useEffect(() => {
    if (!open) return;
    (async () => {
      let tId = session.therapist_id ?? null;
      let tName = session.therapist_name ?? null;
      let rId = session.room_id ?? null;
      if (!tId || !tName || !rId) {
        const { data: s } = await supabase.from("procedure_sessions")
          .select("therapist_id, therapist_name, room_id").eq("id", session.id).maybeSingle();
        tId = tId ?? (s as any)?.therapist_id ?? null;
        tName = tName ?? (s as any)?.therapist_name ?? null;
        rId = rId ?? (s as any)?.room_id ?? null;
      }
      // Fall back to the patient's linked appointment that day
      const day = new Date(session.scheduled_date);
      const start = new Date(day); start.setHours(0, 0, 0, 0);
      const end = new Date(day); end.setHours(23, 59, 59, 999);
      const { data: ap } = await supabase.from("appointments")
        .select("id, resource_id, therapist_id")
        .eq("patient_id", session.booking.patient_id)
        .eq('clinic_id', clinic?.id || '')
        .gte("appointment_date", start.toISOString())
        .lte("appointment_date", end.toISOString())
        .limit(1).maybeSingle();
      if (ap) {
        setOwnApptId((ap as any).id);
        rId = rId ?? (ap as any).resource_id ?? null;
        tId = tId ?? (ap as any).therapist_id ?? null;
      }
      if (tId && !tName) {
        const { data: p } = await supabase.from("profiles").select("full_name").eq("id", tId).maybeSingle();
        tName = (p as any)?.full_name ?? null;
      }
      setBookedTherapistId(tId); setBookedTherapistName(tName); setBookedRoomId(rId);
      setTherapistId(tId); setTherapistName(tName); setRoomId(rId);
      setEditTherapist(!tId); setEditRoom(!rId);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, session.id]);

  // Load rooms with busy flag for the session time
  useEffect(() => {
    if (!open || step !== 5 || !clinic?.id) return;
    (async () => {
      const { data: res } = await supabase
        .from("clinic_resources")
        .select("id, resource_name, resource_type")
        .eq("clinic_id", clinic.id)
        .eq("is_available", true)
        .order("resource_name");
      const day = new Date(session.scheduled_date);
      const start = new Date(day); start.setHours(0, 0, 0, 0);
      const end = new Date(day); end.setHours(23, 59, 59, 999);
      const { data: appts } = await supabase
        .from("appointments")
        .select("id, resource_id, appointment_date, duration_minutes, status, checked_in_at")
        .eq("clinic_id", clinic.id)
        .gte("appointment_date", start.toISOString())
        .lte("appointment_date", end.toISOString())
        .not("resource_id", "is", null);
      const t = day.getTime();
      const busyIds = new Set(
        (appts || [])
          .filter((a: any) => !["cancelled", "completed", "no_show"].includes((a.status || "").toLowerCase()))
          .filter((a: any) => a.id !== ownApptId)
          .filter((a: any) => {
            const s = new Date(a.appointment_date).getTime();
            const e = s + (a.duration_minutes || 30) * 60000;
            return t >= s && t < e;
          })
          .map((a: any) => a.resource_id),
      );
      const list = (res || []).map((r: any) => ({ ...r, busy: busyIds.has(r.id) }));
      setRooms(list);
      // Rooms can hold several patients at once; a busy room never blocks check-in.
      if (!roomId) setRoomId(list.find((r) => !r.busy)?.id ?? list[0]?.id ?? null);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step, clinic?.id]);

  const runOtp = async () => {
    setOtpBusy(true);
    try {
      const ok = await requestArrivalOtp({
        referenceId: session.id,
        patientId: session.booking.patient_id,
        patientName: effectivePatientName || "Patient",
        procedureName: session.booking.procedure.procedure_name,
        when: format(new Date(session.scheduled_date), "EEE d MMM, h:mm a"),
        location: effectiveClinicName || clinic?.clinic_name,
      });
      if (ok) { setOtpVerified(true); setOtpException(false); go(4); }
      else setShowDobFallback(true);
    } catch { setShowDobFallback(true); } finally { setOtpBusy(false); }
  };

  const verifyBirthYear = async () => {
    const { data } = await supabase.from("profiles").select("birth_date, phone").eq("id", session.booking.patient_id).maybeSingle();
    const bd = (data as any)?.birth_date as string | null;
    const phoneDigits = String((data as any)?.phone || "").replace(/\D/g, "");
    const entered = dobInput.trim();
    // Clinics may make DOB optional, so the last 4 digits of the registered phone also work.
    const yearOk = !!bd && String(new Date(bd).getFullYear()) === entered;
    const phoneOk = phoneDigits.length >= 4 && phoneDigits.endsWith(entered);
    if (!yearOk && !phoneOk) {
      toast.error(bd ? "Birth year / phone digits do not match" : "No birth date on file — enter the last 4 digits of the patient's registered phone");
      return;
    }
    setOtpVerified(true); setOtpException(true);
    toast.success("Verified by birth year", { description: "Marked as exception: OTP not received." });
    go(4);
  };

  const room = useMemo(() => rooms.find((r) => r.id === roomId), [rooms, roomId]);

  const complete = async () => {
    if (!user) return;
    if (protocolSteps && (!protocolConfirmed || !protocolReady(protocolSteps, protocolChecked))) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const { data: previous, error: notesError } = await supabase.from('procedure_sessions').select('progress_notes').eq('id', session.id).single();
      if (notesError) throw notesError;
      const progressNotes = { ...((previous.progress_notes as Record<string, unknown> | null) ?? {}), ...(protocolSteps ? { protocol_checklist: { checked: protocolChecked, notes: protocolNotes, steps: protocolSteps, recorded_by: user.id, recorded_at: now } } : {}) };
      const therapist = therapistId || user.id;
      let tName = therapistName;
      if (!tName) {
        const { data: p } = await supabase.from("profiles").select("full_name").eq("id", therapist).maybeSingle();
        tName = (p as any)?.full_name ?? null;
      }
      const { error } = await supabase
        .from("procedure_sessions")
        .update({
          status: "checked_in",
          checked_in_at: now,
          checked_in_by: user.id,
          therapist_id: therapist,
          therapist_name: tName,
          supervised_by: doctorId,
          room_id: roomId,
          otp_verified_at: otpException || !cfg.steps.otp ? null : now,
          safety_acknowledged_at: cfg.steps.safety ? now : null,
          progress_notes: progressNotes,
        } as any)
        .eq("id", session.id);
      if (error) throw error;

      const extra: Record<string, any> = {};
      if (splitAssist && assistingId) Object.assign(extra, { assisting_staff_id: assistingId, assisting_share_percent: assistingShare });
      if (otpException) Object.assign(extra, { otp_exception: true, otp_exception_reason: "OTP not received", verified_by: "birth_year", otp_exception_by: user.id, otp_exception_at: now });
      if (cfg.steps.vitals) extra.pre_vitals = { ...vitals, omitted: vitals.bp === "Omitted" || vitals.bp === "Skipped", recorded_at: now, recorded_by: user.id };
      if (cfg.steps.contraindications) extra.contraindication_recheck = { answers: contraAns, flagged: Object.values(contraAns).some(Boolean), at: now, by: user.id };
      if (cfg.steps.payment && payDue) extra.payment_check = { due: payDue.total, extras_due: payDue.extras, installments_overdue: payDue.installments, acknowledged: payDue.total > 1 ? payAck : null, at: now };
      if (Object.keys(extra).length) {
        await supabase.from("procedure_sessions").update({ progress_notes: { ...progressNotes, ...extra } } as any).eq("id", session.id);
      }

      await syncAppointment({ status: "checked_in", checked_in_at: now, ...(roomId ? { resource_id: roomId } : {}), ...(therapist ? { therapist_id: therapist } : {}) });
      qc.invalidateQueries({ queryKey: ["procedureSessions"] });
      qc.invalidateQueries({ queryKey: ["procedureBookings"] });
      toast.success(`${effectivePatientName || "Patient"} checked in`);
      onCheckInSuccess?.();
      go(7);
    } catch (e: any) {
      toast.error("Check-in failed", { description: e?.message });
    } finally { setSaving(false); }
  };

  const steps = [
    { title: "Safety Check", icon: Shield },
    { title: "Verify Session", icon: ClipboardCheck },
    { title: "OTP", icon: KeyRound },
    { title: "Therapist", icon: UserCheck },
    { title: "Room", icon: DoorOpen },
    { title: "Check-In", icon: CheckCircle },
    { title: "Consent", icon: FileSignature },
    { title: "Scan", icon: Camera },
    { title: "Sign-off", icon: BadgeCheck },
    { title: "Finish", icon: CheckCircle },
  ];
  const cat = (session.booking.procedure.procedure_type?.analysis_category || session.booking.procedure.procedure_category || "").toLowerCase();
  const scanType: "facial" | "hair" = cat.includes("hair") || cat.includes("trich") ? "hair" : "facial";
  const scanPatient = { id: session.booking.patient_id, patient: { id: session.booking.patient_id, full_name: effectivePatientName || "Patient", email: (session.booking?.patient as any)?.email || "" } };
  const finishScan = () => { toast.success("Scan saved"); go(9); };

  const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
    <div className="flex justify-between gap-4 text-sm"><span className="font-medium text-muted-foreground">{k}</span><span className="text-right">{v}</span></div>
  );

  return (
    <>
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) reset(); }}>
      {/* While scanning, drop the dialog's centering transform so the scan's fixed full-screen layer covers the viewport, not just the dialog box. */}
      <DialogContent className={step === 8 && scanHere
        ? "max-w-none w-screen h-[100dvh] max-h-none left-0 top-0 translate-x-0 translate-y-0 p-0 border-0 rounded-none overflow-hidden data-[state=open]:zoom-in-100 data-[state=open]:slide-in-from-left-0 data-[state=open]:slide-in-from-top-0"
        : "max-w-3xl max-h-[90vh] overflow-y-auto"}>
        {!(step === 8 && scanHere) && <DialogHeader><DialogTitle>Procedure Check-In</DialogTitle></DialogHeader>}
        {configLoading ? <div className="flex items-center gap-2 py-6"><Loader2 className="h-5 w-5 animate-spin" />Loading procedure steps…</div> : configError ? <div role="alert" className="space-y-3 text-destructive">{configError}<Button variant="outline" onClick={() => setConfigReload(n => n + 1)}>Retry</Button></div> : <>
        <Stepper steps={steps.filter((_, i) => isOn(i + 1))} currentStep={steps.filter((_, i) => isOn(i + 1) && i + 1 <= step).length} />

        <div className="space-y-4 mt-6">
          {step === 1 && (
            <>
              {contra.matchedContraindications.length > 0 && (
                <ContraindicationAlert
                  contraindications={contra.matchedContraindications}
                  onAcknowledge={(id) => setAckedContra((p) => [...p, id])}
                  acknowledged={ackedContra}
                />
              )}
              {blocked ? (
                <Alert variant="destructive"><AlertDescription>This procedure cannot proceed due to absolute contraindications.</AlertDescription></Alert>
              ) : (
                <>
                  {!checklistDone && (
                    <ProcedureChecklist
                      doctorId={user?.id || ""}
                      procedureId={procedureId}
                      procedureSessionId={session.id}
                      clinicId={session.clinic_id || session.booking.procedure.clinic_id || clinic?.id}
                      patientId={session.booking.patient_id}
                      onComplete={() => setChecklistDone(true)}
                      onSkip={() => setChecklistDone(true)}
                    />
                  )}
                  {checklistDone && (
                    <div className="rounded-xl border p-4 space-y-3">
                      {session.booking.procedure.precautions && (
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">{session.booking.procedure.precautions}</p>
                      )}
                      {cfg.steps.contraindications && (
                        <div className="rounded-xl bg-muted p-3 space-y-2">
                          <p className="text-sm font-semibold">Contraindication &amp; allergy re-check</p>
                          <p className="text-xs text-muted-foreground">Ask the patient and tick any that apply.</p>
                          {CONTRA_QS.map(([k, l]) => (
                            <label key={k} className="flex items-start gap-3 cursor-pointer">
                              <Checkbox checked={!!contraAns[k]} onCheckedChange={(v) => setContraAns((a) => ({ ...a, [k]: !!v }))} className="mt-0.5" />
                              <span className="text-sm">{l}</span>
                            </label>
                          ))}
                          {Object.values(contraAns).some(Boolean) && (
                            <Alert variant="destructive"><AlertDescription>Flag raised — check with the doctor before continuing.</AlertDescription></Alert>
                          )}
                          <label className="flex items-start gap-3 cursor-pointer pt-1">
                            <Checkbox checked={contraReviewed} onCheckedChange={(v) => setContraReviewed(!!v)} className="mt-0.5" />
                            <span className="text-sm font-medium">I asked all of the above and reviewed the answers.</span>
                          </label>
                        </div>
                      )}
                      {cfg.steps.safety && <label className="flex items-start gap-3 cursor-pointer">
                        <Checkbox checked={safetyAck} onCheckedChange={(v) => setSafetyAck(!!v)} className="mt-0.5" />
                        <span className="text-sm">All safety instructions, precautions and Terms &amp; Conditions have been explained to the patient.</span>
                      </label>}
                      <Button className="w-full" disabled={(cfg.steps.safety && !safetyAck) || (cfg.steps.contraindications && !contraReviewed)} onClick={() => go(2)}>Continue</Button>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <div className="bg-muted p-4 rounded-xl space-y-2">
                <Row k="Patient" v={effectivePatientName || "Patient"} />
                <Row k="Procedure / Package" v={session.booking.procedure.procedure_name} />
                <Row k="Session" v={`${session.session_number}${session.booking.total_sessions ? ` / ${session.booking.total_sessions}` : ""}`} />
                <Row k="Date & time" v={format(new Date(session.scheduled_date), "EEE d MMM yyyy, h:mm a")} />
                {(effectiveClinicName || clinic?.clinic_name) && <Row k="Clinic" v={effectiveClinicName || clinic?.clinic_name} />}
              </div>
              {cfg.steps.vitals && (
                <div className="rounded-xl border border-border p-4 space-y-3">
                  <p className="text-sm font-semibold">Pre-procedure vitals</p>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      ["bp", "BP (mmHg)", "120/80"], ["pulse", "Pulse (bpm)", "72"],
                      ["temp", "Temp (°F)", "98.6"], ["spo2", "SpO2 (%)", "98"], ["weight", "Weight (kg)", "60"],
                    ] as const).map(([k, l, ph]) => (
                      <div key={k} className="space-y-1">
                        <Label className="text-xs">{l}</Label>
                        <Input className="h-10" value={vitals[k]} placeholder={ph} onChange={(e) => setVitals((v) => ({ ...v, [k]: e.target.value }))} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => go(1)}>Back</Button>
                <Button 
                  className="flex-1" 
                  disabled={cfg.steps.vitals && !cfg.vitals_optional && (!vitals.bp.trim() || !vitals.pulse.trim()) && vitals.bp !== "Omitted"} 
                  onClick={() => go(3)}
                >
                  Confirm session
                </Button>
                {cfg.steps.vitals && (
                  <Button 
                    type="button"
                    variant="secondary" 
                    onClick={() => {
                      setVitals({ bp: "Omitted", pulse: "Omitted", temp: "", spo2: "", weight: "" });
                      go(3);
                    }} 
                    title="Skip recording vitals for this session"
                  >
                    Skip vitals
                  </Button>
                )}
              </div>
            </>
          )}

          {step === 3 && (
            <div className="rounded-xl border p-4 space-y-3 text-center">
              <KeyRound className="h-10 w-10 text-primary mx-auto" />
              <p className="text-sm text-muted-foreground">Send a one-time code to the patient's phone and enter the code they read out.</p>
              {otpVerified ? (
                <p className="text-sm text-primary font-medium">{otpException ? "Verified by birth year (exception: OTP not received)" : "Patient verified"}</p>
              ) : null}
              {!otpVerified && !showDobFallback && (
                <Button variant="link" size="sm" onClick={() => setShowDobFallback(true)}>OTP not received?</Button>
              )}
              {!otpVerified && showDobFallback && (
                <div className="rounded-xl border border-border bg-muted/40 p-3 space-y-2 text-left">
                  <p className="text-sm font-medium">OTP not received — confirm birth year or phone instead</p>
                  <p className="text-xs text-muted-foreground">Ask the patient their year of birth, or the last 4 digits of their registered phone if no birth date is on file. This check-in will be marked as an exception.</p>
                  <div className="flex gap-2">
                    <Input inputMode="numeric" maxLength={4} placeholder="e.g. 1990 or 4321" value={dobInput} onChange={(e) => setDobInput(e.target.value.replace(/\D/g, ""))} />
                    <Button disabled={dobInput.length !== 4} onClick={verifyBirthYear}>Confirm</Button>
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => go(2)}>Back</Button>
                <Button className="flex-1" onClick={otpVerified ? () => go(4) : runOtp} disabled={otpBusy}>
                  {otpBusy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {otpVerified ? "Continue" : "Send code & verify"}
                </Button>
              </div>
            </div>
          )}

          {step === 4 && clinic?.id && (
            <div className="rounded-xl border p-4 space-y-3">
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Therapist assigned at booking</Label>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-muted p-3">
                  <div className="text-sm">
                    <div className="font-medium">{bookedTherapistName || (bookedTherapistId ? "Assigned therapist" : "Not assigned at booking")}</div>
                    {therapistId && therapistId !== bookedTherapistId && (
                      <div className="text-xs text-primary">Changed to: {therapistName || "new therapist"}</div>
                    )}
                  </div>
                  {!editTherapist && (
                    <Button size="sm" variant="outline" onClick={() => setEditTherapist(true)}><Pencil className="h-3.5 w-3.5 mr-1" />Change</Button>
                  )}
                </div>
                {editTherapist && (
                  <div className="pt-2 space-y-1">
                    <p className="text-xs text-muted-foreground">Therapist unavailable? Pick another:</p>
                    <StaffPicker clinicId={clinic.id} value={therapistId}
                      onChange={async (id) => {
                        setTherapistId(id); setTherapistName(null);
                        if (id) {
                          const { data: p } = await supabase.from("profiles").select("full_name").eq("id", id).maybeSingle();
                          setTherapistName((p as any)?.full_name ?? null);
                        }
                      }}
                      filter="therapist" placeholder="Select therapist" />
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Supervising doctor (optional)</Label>
                <StaffPicker clinicId={clinic.id} value={doctorId} onChange={setDoctorId} filter="doctor" placeholder="Select doctor" />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="split-assist" className="text-xs flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Assisting staff</Label>
                <Switch id="split-assist" checked={splitAssist} onCheckedChange={setSplitAssist} />
              </div>
              {splitAssist && (
                <div className="space-y-2 pl-2 border-l-2 border-primary/30">
                  <StaffPicker clinicId={clinic.id} value={assistingId} onChange={setAssistingId} filter="all"
                    placeholder="Select assisting staff" excludeIds={therapistId ? [therapistId] : []} />
                  <div className="flex items-center gap-2">
                    <Label className="text-xs whitespace-nowrap">Share %</Label>
                    <Input type="number" min={1} max={99} value={assistingShare} onChange={(e) => setAssistingShare(Number(e.target.value))} className="h-8 w-24" />
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => go(3)}>Back</Button>
                <Button className="flex-1" disabled={!therapistId} onClick={() => go(5)}>Confirm therapist</Button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="rounded-xl border p-4 space-y-3">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Room assigned at booking</Label>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-muted p-3">
                <div className="text-sm">
                  <div className="font-medium">{rooms.find((r) => r.id === bookedRoomId)?.resource_name || "Not assigned at booking"}</div>
                  {rooms.find((r) => r.id === bookedRoomId)?.busy && <div className="text-xs text-muted-foreground">Another patient is also in this room — you can still continue.</div>}
                  {roomId && roomId !== bookedRoomId && <div className="text-xs text-primary">Changed to: {room?.resource_name}</div>}
                </div>
                {!editRoom && rooms.length > 0 && (
                  <Button size="sm" variant="outline" onClick={() => setEditRoom(true)}><Pencil className="h-3.5 w-3.5 mr-1" />Change</Button>
                )}
              </div>
              {!editRoom ? null : rooms.length === 0 ? (
                <p className="text-sm text-muted-foreground">No rooms set up for this clinic. You can continue without a room.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {rooms.map((r) => (
                    <button key={r.id} type="button" onClick={() => setRoomId(r.id)}
                      className={`rounded-xl border p-3 text-left text-sm transition ${roomId === r.id ? "border-primary bg-primary/10" : "border-border"} hover:border-primary/50`}>
                      <div className="font-medium">{r.resource_name}</div>
                      <div className="text-xs text-muted-foreground">{r.busy ? "In use (shared)" : r.resource_type}</div>
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => go(4)}>Back</Button>
                <Button className="flex-1" onClick={() => go(6)}>Confirm room</Button>
              </div>
            </div>
          )}

          {step === 6 && (
            <>
              <div className="bg-muted p-4 rounded-xl space-y-2">
                <Row k="Patient" v={effectivePatientName || "Patient"} />
                <Row k="Procedure" v={`${session.booking.procedure.procedure_name} · Session ${session.session_number}`} />
                {cfg.steps.safety && <Row k="Safety & T&C" v="Explained" />}
                {cfg.steps.otp && <Row k="OTP" v="Verified" />}
                <Row k="Therapist" v={therapistName || "Selected"} />
                <Row k="Room" v={room?.resource_name || "—"} />
                {cfg.steps.otp && <Row k="Verification" v={otpException ? "Exception – OTP not received (birth year confirmed)" : "OTP verified"} />}
              </div>
              {protocolSteps !== null && !protocolConfirmed && <ClinicProtocolChecklist key={session.id} steps={protocolSteps} onComplete={(checked, notes) => { setProtocolChecked(checked); setProtocolNotes(notes); setProtocolConfirmed(true); }} />}

              {/* Consumables & Medications mapping section */}
              {consumables.length > 0 && (
                <div className="rounded-xl border border-border p-4 space-y-3 bg-card">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold flex items-center gap-2">
                        <Package className="h-4 w-4 text-primary" />
                        Procedure Consumables &amp; Medications
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Mandatory items are included automatically. Tick optional items if used in this session.
                      </p>
                    </div>
                    <span className="text-xs font-medium text-muted-foreground">
                      {consumables.filter(c => c.selected).length} of {consumables.length} included
                    </span>
                  </div>

                  <div className="space-y-2 pt-1">
                    {consumables.map(c => (
                      <div
                        key={c.inventory_item_id}
                        className={`flex items-center justify-between p-2.5 rounded-lg border transition ${
                          c.selected ? 'border-primary/40 bg-primary/5' : 'border-border bg-muted/20 opacity-70'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Checkbox
                            id={`consumable-${c.inventory_item_id}`}
                            checked={c.selected}
                            disabled={c.is_required}
                            onCheckedChange={(val) => toggleConsumable(c.inventory_item_id, !!val)}
                            className="mt-0.5"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <label
                                htmlFor={`consumable-${c.inventory_item_id}`}
                                className={`text-sm font-medium ${c.is_required ? 'cursor-default' : 'cursor-pointer'}`}
                              >
                                {c.item_name}
                              </label>
                              {c.is_required ? (
                                <Badge className="text-[10px] h-4 px-1.5 bg-red-100 text-red-800 hover:bg-red-100 border-red-200">
                                  Mandatory
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] h-4 px-1.5 border-amber-300 bg-amber-50 text-amber-800">
                                  Optional
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                              <span>Default: {c.default_quantity} {c.unit}</span>
                              {c.current_stock !== null && (
                                <span className={c.current_stock <= 0 ? 'text-destructive font-medium' : ''}>
                                  Stock: {c.current_stock} {c.unit}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {c.selected && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-muted-foreground mr-1">Qty:</span>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => updateConsumableQuantity(c.inventory_item_id, c.quantity - 1)}
                              disabled={c.quantity <= 1}
                            >
                              -
                            </Button>
                            <Input
                              type="number"
                              min={1}
                              value={c.quantity}
                              onChange={(e) => updateConsumableQuantity(c.inventory_item_id, Number(e.target.value))}
                              className="h-7 w-14 text-center text-xs px-1"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => updateConsumableQuantity(c.inventory_item_id, c.quantity + 1)}
                            >
                              +
                            </Button>
                            <span className="text-xs text-muted-foreground ml-1">{c.unit}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {cfg.steps.payment && (
                <div className="rounded-xl border border-border p-4 space-y-2">
                  <p className="text-sm font-semibold">Payment check · {payTiming === "pre" ? "collect before procedure" : "collect after procedure"}</p>
                  {payLoadError ? <p role="alert" className="text-sm text-destructive">Unable to verify package dues. <Button variant="outline" size="sm" onClick={() => setPaymentRefresh(k => k + 1)}>Try again</Button></p> : payDue === null ? (
                    <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Checking dues…</p>
                  ) : payDue.total <= 1 ? (
                    <p className="text-sm text-primary">No payment due. Package / service is covered.</p>
                  ) : payTiming === "post" ? (
                    <p className="text-sm text-muted-foreground">
                      ₹{Math.round(payDue.total).toLocaleString("en-IN")} is due. Your clinic collects after the procedure — you'll be asked to collect it and print the receipt after sign-off.
                    </p>
                  ) : (
                    <>
                      <Alert variant="destructive">
                        <AlertDescription>
                          ₹{Math.round(payDue.total).toLocaleString("en-IN")} due before the procedure
                          {payDue.extras > 1 && ` · extra services ₹${Math.round(payDue.extras).toLocaleString("en-IN")}`}
                          {payDue.installments > 1 && ` · installments ₹${Math.round(payDue.installments).toLocaleString("en-IN")}`}
                        </AlertDescription>
                      </Alert>
                      <p className="text-sm text-muted-foreground">Collect it from the appointment's payment card (Take payment), then tick below.</p>
                      <label className="flex items-start gap-3 cursor-pointer">
                        <Checkbox checked={payAck} onCheckedChange={(v) => setPayAck(!!v)} className="mt-0.5" />
                        <span className="text-sm">Payment has been collected.</span>
                      </label>
                    </>
                  )}
                </div>
              )}
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => go(5)}>Back</Button>
                <Button className="flex-1" onClick={complete} disabled={saving || (protocolSteps !== null && !protocolConfirmed) || (cfg.steps.payment && (payLoadError || payDue === null || (payTiming === "pre" && payDue.total > 1 && !payAck)))}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Check in patient
                </Button>
              </div>
            </>
          )}

          {step === 8 && (
            <div className="space-y-3">
              <Alert><AlertDescription>Consent signed. Choose where to capture the scan.</AlertDescription></Alert>
              {!scanHere ? (
                <ScanLocationChooser
                  request={{ clinicId: clinic?.id, patientId: session.booking.patient_id, patientName: effectivePatientName || "Patient", appointmentId: (session as any).appointment_id ?? (session.booking as any).appointment_id ?? null, procedureSessionId: session.id, source: "procedure", scanType }}
                  onScanHere={() => setScanHere(true)}
                  onRemoteDone={finishScan}
                  onSkip={() => go(9)}
                />
              ) : scanType === "hair" ? (
                <ComprehensiveHairScanInterface patient={scanPatient} onSuccess={finishScan} isProcessing={false} doctorId={user?.id || ""} sessionId={session.id} />
              ) : (
                <ComprehensiveFacialScanInterface patient={scanPatient} onSuccess={finishScan} isProcessing={false} sessionId={session.id} />
              )}
              {scanHere && <Button variant="secondary" className="fixed bottom-4 left-4 z-[60] shadow-lg" onClick={() => setScanHere(false)}>Back to scan options</Button>}
            </div>
          )}

          {step === 7 && (
            <div className="space-y-4">
              {consentSaved ? (
                <Alert><AlertDescription>Consent for this session is already signed.</AlertDescription></Alert>
              ) : consentTemplates.length === 0 ? (
                <Alert variant="destructive"><AlertDescription>No consent form is set up for {session.booking.procedure.procedure_name}. Add one in the procedure's Consent forms tab{cfg.block_without_consent ? ". Your clinic requires a signed consent, so this procedure can't continue until one is added." : " or take a paper consent before continuing."}</AlertDescription></Alert>
              ) : (
                <>
                  {consentTemplates.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                      {consentTemplates.map((t) => (
                        <Button key={t.id} size="sm" variant={t.id === consentTplId ? "default" : "outline"} onClick={() => setConsentTplId(t.id)}>{t.template_name}</Button>
                      ))}
                    </div>
                  )}
                  {(() => { const t = consentTemplates.find((x) => x.id === consentTplId); return (
                    <div className="rounded-2xl border border-border bg-muted/40 p-4 max-h-64 overflow-y-auto">
                      <p className="font-semibold mb-2">{t?.template_name}</p>
                      <p className="text-sm whitespace-pre-wrap text-muted-foreground">{consentText(t?.template_content) || t?.template_description || "—"}</p>
                    </div>
                  ); })()}
                  <label className="flex items-start gap-2 text-sm">
                    <Checkbox checked={consentAgree} onCheckedChange={(v) => setConsentAgree(!!v)} />
                    <span>The patient has read and understood this consent and agrees to the procedure.</span>
                  </label>
                  <div className="flex flex-wrap gap-2 rounded-2xl border border-border p-3">
                    <span className="text-sm text-muted-foreground flex-1 min-w-[180px]">Or let the patient sign on their own phone by scanning a QR code.</span>
                    <Button size="sm" variant="outline" onClick={() => setQrOpen(true)}>Show QR code</Button>
                    <Button size="sm" variant="outline" onClick={checkConsentSigned}>Check if signed</Button>
                  </div>
                  {consentTplId && (
                    <ConsentQRGenerator
                      open={qrOpen}
                      onClose={() => { setQrOpen(false); checkConsentSigned(); }}
                      patientId={session.booking.patient_id}
                      templateId={consentTplId}
                      bookingId={ownApptId || session.id}
                      templateName={consentTemplates.find((t) => t.id === consentTplId)?.template_name || "Consent"}
                    />
                  )}
                  {patientSig ? (
                    <div className="space-y-2">
                      <Label>Patient signature</Label>
                      <img src={patientSig} alt="Patient signature" className="h-24 rounded-md border border-border bg-background" />
                      <Button size="sm" variant="outline" onClick={() => setPatientSig(null)}>Sign again</Button>
                    </div>
                  ) : (
                    <SignaturePad title="Patient signature" onSave={setPatientSig} />
                  )}
                </>
              )}
              <div className="flex gap-2">
                {consentSaved || (consentTemplates.length === 0 && !cfg.block_without_consent) ? (
                  <Button className="flex-1" onClick={() => go(8)}>Continue to scan</Button>
                ) : (
                  <Button className="flex-1" disabled={consentTemplates.length === 0 || !consentAgree || !patientSig || saving} onClick={saveConsent}>
                    {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Save consent
                  </Button>
                )}
              </div>
            </div>
          )}

          {step === 9 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border p-4 space-y-2">
                <Row k="Patient" v={effectivePatientName || "Patient"} />
                <Row k="Procedure" v={session.booking.procedure.procedure_name} />
                <Row k="Therapist" v={therapistName || "—"} />
                <Row k="Consent" v={consentSaved ? "Signed" : "Not signed"} />
              </div>

              {/* Consumables Used review */}
              {consumables.length > 0 && (
                <div className="rounded-xl border border-border p-3.5 space-y-2 bg-muted/30">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Package className="h-3.5 w-3.5 text-primary" /> Consumables Used
                    </span>
                    <span>{consumables.filter(c => c.selected).length} items</span>
                  </div>
                  <div className="space-y-1.5">
                    {consumables.map(c => (
                      <div key={c.inventory_item_id} className="flex items-center justify-between text-sm py-1 border-b border-border/40 last:border-b-0">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            id={`signoff-consumable-${c.inventory_item_id}`}
                            checked={c.selected}
                            disabled={c.is_required}
                            onCheckedChange={(val) => toggleConsumable(c.inventory_item_id, !!val)}
                            className="mt-0.5"
                          />
                          <label
                            htmlFor={`signoff-consumable-${c.inventory_item_id}`}
                            className={`text-sm ${c.selected ? 'font-medium' : 'text-muted-foreground line-through'} ${c.is_required ? 'cursor-default' : 'cursor-pointer'}`}
                          >
                            {c.item_name}
                          </label>
                          {c.is_required ? (
                            <Badge className="text-[10px] h-4 px-1 bg-red-100 text-red-800 border-red-200">Mandatory</Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] h-4 px-1 border-amber-300 bg-amber-50 text-amber-800">Optional</Badge>
                          )}
                        </div>
                        {c.selected && (
                          <span className="text-xs font-medium text-muted-foreground">
                            {c.quantity} {c.unit}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <Label>Procedure notes (optional)</Label>
                <Textarea value={signoffNotes} onChange={(e) => setSignoffNotes(e.target.value)} placeholder="Settings used, patient response, aftercare given…" />
              </div>
              <label className="flex items-start gap-2 text-sm">
                <Checkbox checked={signoffAck} onCheckedChange={(v) => setSignoffAck(!!v)} />
                <span>I confirm the procedure was performed as planned and aftercare was explained.</span>
              </label>
              {therapistSig ? (
                <div className="space-y-2">
                  <Label>Therapist signature</Label>
                  <img src={therapistSig} alt="Therapist signature" className="h-24 rounded-md border border-border bg-background" />
                  <Button size="sm" variant="outline" onClick={() => setTherapistSig(null)}>Sign again</Button>
                </div>
              ) : (
                <SignaturePad title="Therapist signature" onSave={setTherapistSig} />
              )}
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => go(8)}>Back to scan</Button>
                <Button variant="outline" onClick={() => { onOpenChange(false); reset(); }}>Finish later</Button>
                <Button className="flex-1" disabled={!signoffAck || !therapistSig || saving} onClick={completeProcedure}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Complete procedure
                </Button>
              </div>
            </div>
          )}

          {step === 11 && (
            <div className="space-y-4">
              <Alert><AlertDescription>
                {session.booking.procedure.procedure_name} completed and signed off by {therapistName || "the therapist"}.
              </AlertDescription></Alert>
              {session.booking.total_sessions ? (
                <p className="text-sm font-medium">
                  {isFinalSession
                    ? `Final session (${session.session_number} of ${session.booking.total_sessions}) — package settlement`
                    : `Covered by package (Session ${session.session_number} of ${session.booking.total_sessions}) — no new invoice needed`}
                </p>
              ) : null}
              {payLoadError ? <p role="alert" className="text-sm text-destructive">Unable to verify package dues. <Button variant="outline" size="sm" onClick={() => setPaymentRefresh(k => k + 1)}>Try again</Button></p> : !payDue ? <p className="text-sm text-muted-foreground">Checking dues…</p> : payDue.total > 1 ? (
                <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
                  {isFinalSession
                    ? `₹${Math.round(payDue.total).toLocaleString("en-IN")} remaining on the package. Collect the full balance from the appointment's payment card (Take payment).`
                    : `₹${Math.round(payDue.total).toLocaleString("en-IN")} is due now (installments / extra services). Collect it from the appointment's payment card (Take payment).`}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{isFinalSession ? "Package fully settled. Print the final receipt from billing." : "No balance is due right now. Open billing to view the invoice or reprint a receipt."}</p>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                <Button variant="outline" className="flex-1" onClick={() => {
                  const esc = (s: unknown) => String(s ?? "—").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
                  const p = session.booking.procedure;
                  const usedCons = consumables.filter(c => c.selected);
                  const rows: [string, unknown][] = [
                    ["Patient", (Array.isArray(session.booking.patient) ? session.booking.patient[0] : session.booking.patient)?.full_name],
                    ["Procedure", p?.procedure_name],
                    ["Category", p?.procedure_category],
                    ["Session", session.booking.total_sessions ? `${session.session_number} of ${session.booking.total_sessions}` : session.session_number],
                    ["Date", new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })],
                    ["Doctor", consentDoctorName],
                    ["Therapist / Staff", therapistName || session.therapist_name],
                    ...(usedCons.length > 0 ? [["Consumables used", usedCons.map(c => `${c.item_name} (${c.quantity} ${c.unit})`).join(", ")] as [string, unknown]] : []),
                  ];
                  const w = window.open("", "_blank", "width=720,height=900");
                  if (!w) return;
                  w.document.write(`<html><head><title>Treatment Slip</title><style>body{font-family:Inter,Arial,sans-serif;padding:32px;color:#171717}h1{font-size:20px;margin:0}h2{font-size:15px;margin:4px 0 20px;color:#555}table{width:100%;border-collapse:collapse}td{padding:8px;border-bottom:1px solid #e5e5e5;font-size:14px}td:first-child{font-weight:600;width:38%}.sig{display:flex;justify-content:space-between;margin-top:64px;font-size:13px}.sig div{border-top:1px solid #999;padding-top:6px;width:40%;text-align:center}</style></head><body><h1>${esc(clinic?.clinic_name || "Clinic")}</h1><h2>Treatment Slip</h2><table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table>${p?.precautions ? `<p style="margin-top:20px;font-size:13px"><b>Aftercare / precautions:</b> ${esc(p.precautions)}</p>` : ""}<div class="sig"><div>Doctor signature</div><div>Therapist signature</div></div><script>window.onload=()=>{window.print()}</script></body></html>`);
                  w.document.close();
                }}>Print treatment slip</Button>
                <Button variant="outline" onClick={() => { onOpenChange(false); reset(); }}>Done</Button>
              </div>
            </div>
          )}

          {step === 10 && (
            !sessionCompleted ? <Button disabled={saving} onClick={completeProcedure}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Complete procedure</Button> :
            <div className="space-y-4">
              <Alert><AlertDescription>Procedure completed. Add aftercare advice and the patient's feedback to close the session record.</AlertDescription></Alert>
              <div className="space-y-1">
                <Label>Aftercare instructions given</Label>
                <Textarea value={aftercare} onChange={(e) => setAftercare(e.target.value)} placeholder="e.g. Apply sunscreen, avoid heat and scrubbing for 48 hours, next session in 4 weeks…" />
              </div>
              {cfg.steps.aftercare_rx && (
                <div className="rounded-2xl border border-border p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">Post-procedure prescription</p>
                    <p className="text-xs text-muted-foreground">{rxDone ? "Prescription saved for this session." : "Soothing creams, sunscreen, pain relief or antibiotics after the procedure."}</p>
                  </div>
                  <Button variant={rxDone ? "outline" : "default"} onClick={() => setRxOpen(true)}>
                    {rxDone ? "Edit Rx" : "Add Rx"}
                  </Button>
                </div>
              )}
              <div className="rounded-2xl border border-border p-4 space-y-4">
                <p className="text-sm font-semibold">Patient feedback</p>
                <div className="space-y-1">
                  <Label>Overall satisfaction</Label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((r) => (
                      <button key={r} type="button" aria-label={`${r} star`} onClick={() => setFbScore(r)}>
                        <Star className={`h-7 w-7 ${r <= fbScore ? "fill-primary text-primary" : "text-muted-foreground"}`} />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Pain level: {fbPain} / 10</Label>
                  <input type="range" min={0} max={10} value={fbPain} onChange={(e) => setFbPain(Number(e.target.value))} className="w-full accent-primary" />
                </div>
                <div className="space-y-1">
                  <Label>Side effects noticed</Label>
                  <Input value={fbSide} onChange={(e) => setFbSide(e.target.value)} placeholder="Redness, swelling, none…" />
                </div>
                <div className="space-y-1">
                  <Label>Comments or concerns</Label>
                  <Textarea value={fbComments} onChange={(e) => setFbComments(e.target.value)} />
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => { onOpenChange(false); reset(); }}>Skip</Button>
                <Button className="flex-1" disabled={saving || (!aftercare.trim() && fbScore === 0)} onClick={finishProcedure}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Finish procedure
                </Button>
              </div>
            </div>
          )}
        </div>
        </>}
      </DialogContent>
    </Dialog>
    {collectOpen && (
      <QuickCollectSheet open={collectOpen} onOpenChange={setCollectOpen}
        patientId={session.booking.patient_id} clinicId={clinic?.id} invoiceId={packageInvoiceId}
        finalPackageSettlement={step === 11 && isFinalSession}
        onCollected={() => { setCollectOpen(false); setPaymentRefresh(k => k + 1); }} />
    )}
    {rxOpen && user && (
      <QuickPrescriptionDialog
        open={rxOpen}
        onOpenChange={(o) => { setRxOpen(o); if (!o) setRxDone(true); }}
        patientId={session.booking.patient_id}
        patientName={effectivePatientName || "Patient"}
        doctorId={doctorId || user.id}
        clinicId={clinic?.id}
        appointmentId={ownApptId}
        initialTab="template"
      />
    )}
    </>
  );
};
