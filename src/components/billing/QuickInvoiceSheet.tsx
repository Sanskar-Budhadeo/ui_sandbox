import { SoldByAllSelect } from './core/SoldByAllSelect';
import { withCheckoutBenefits } from '@/lib/billing/checkoutBenefits';
import { searchMyClinicPatients } from '@/lib/patients/searchClinicPatients';
/**
 * QuickInvoiceSheet
 * Simplified, shared invoice creation drawer with progressive disclosure.
 * Used by Clinic Admin and Staff portals.
 */
import { useSoldByStaff } from './core/useSoldByStaff';
import { StaffPicker } from '@/components/staff/StaffPicker';
import { requirePackageDoctor } from '@/lib/billing/packageSaleValidation';
import { loadPackageVisitCoverage, requireUncoveredVisitItems } from '@/lib/billing/packageVisitBilling';
import { bookedServiceEntries } from '@/lib/bookedServiceEntries';
import { activateSoldPackages } from './core/activateSoldPackages';
import { packageTaxMode } from '@/lib/billing/packageLineTax';
import React, { useState, useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Separator } from '@/components/ui/separator';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { Search, Loader2, ChevronDown, Settings2, UserPlus, Phone, Mail, User, CalendarIcon, Building2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  useInvoiceBuilder,
  useCatalogSearch,
  usePaymentProcessor,
  InvoiceTotalsPanel,
  BillingItemType,
} from './core';
import { CompactLineItem } from './core/CompactLineItem';
import { UnifiedItemPicker } from './core/UnifiedItemPicker';
import { BillingQuickItemPicker } from './core/BillingQuickItemPicker';
import { CouponApplyBlock } from './CouponApplyBlock';
import { InlineWalletRedemption } from './InlineWalletRedemption';
import { InlineVoucherRedemption, VoucherRedeemSelection } from './InlineVoucherRedemption';
import { InlineGiftCardRedemption, GiftCardRedeemSelection, redeemGiftCard } from './InlineGiftCardRedemption';
import { InvoiceSeriesSelect } from './InvoiceSeriesSelect';
import { useClinic } from '@/hooks/useClinic';
import { therapistOptions } from '@/lib/booking/therapistOptions';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';
import { usePatientDobRequirement } from '@/hooks/usePatientDobRequirement';
import { extractFunctionError } from '@/lib/supabaseFunctionError';

const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

const ageFromDob = (dob: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return '';
  const [ty, tm, td] = todayIST().split('-').map(Number);
  const [by, bm, bd] = dob.split('-').map(Number);
  let a = ty - by;
  if (tm < bm || (tm === bm && td < bd)) a -= 1;
  return a >= 0 && a <= 130 ? String(a) : '';
};

interface PatientOption {
  id: string;
  full_name: string;
  phone: string | null;
}

export interface QuickInvoiceSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  branchId?: string | null;
  /** Pre-selected patient (e.g. from patient sheet) */
  patientId?: string;
  patientName?: string;
  /** Link invoice to an appointment so calendar card and payment state update instantly */
  appointmentId?: string;
  /** Show advanced attribution fields (Admin only) */
  showAttribution?: boolean;
  /** Callback after successful invoice creation */
  onInvoiceCreated: (invoiceId?: string) => void;
  /** Pre-fill invoice date for back-dating */
  defaultInvoiceDate?: Date;
  /** Pre-fill doctor */
  defaultDoctorId?: string;
  /** Link invoice to a scan session (for reconciliation) */
  sessionId?: string;
  /** Pre-fill procedure on line 1 (KAN-112) */
  defaultProcedureId?: string;
}

export const QuickInvoiceSheet: React.FC<QuickInvoiceSheetProps> = ({
  open,
  onOpenChange,
  clinicId: clinicIdProp,
  branchId,
  patientId: preselectedPatientId,
  patientName: preselectedPatientName,
  appointmentId,
  showAttribution = false,
  onInvoiceCreated,
  defaultInvoiceDate,
  defaultDoctorId,
  sessionId,
  defaultProcedureId,
}) => {
  const { clinic } = useClinic();
  const clinicId = clinicIdProp || clinic?.id || '';
  const permissions = useClinicActionPermissions(clinicId);
  const { requirePatientDob, dobPolicyLoading, dobPolicyError } = usePatientDobRequirement(clinicId);
  // Patient search
  const [patientSearch, setPatientSearch] = useState('');
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientOption | null>(null);

  // New patient inline form
  const [showNewPatientForm, setShowNewPatientForm] = useState(false);
  const [newPatientData, setNewPatientData] = useState({ full_name: '', phone: '', email: '', birthDate: '', age: '', gender: '' });
  const [dobUnknown, setDobUnknown] = useState(false);
  const [creatingPatient, setCreatingPatient] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<{ id: string; full_name: string; phone: string | null } | null>(null);

  // Advanced options
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [therapistId, setTherapistId] = useState('');
  const [referralSourceId, setReferralSourceId] = useState('');
  const [invoiceDate, setInvoiceDate] = useState<Date>(new Date());
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [invoiceSeriesId, setInvoiceSeriesId] = useState<string | null>(null);

  // Attribution data
  const [clinicDoctors, setClinicDoctors] = useState<{ id: string; name: string }[]>([]);
  const soldByStaff = useSoldByStaff(clinicId);
  const [soldPackages, setSoldPackages] = useState<any[]>([]);
  const [clinicStaff, setClinicStaff] = useState<{ id: string; name: string }[]>([]);
  const [clinicTherapists, setClinicTherapists] = useState<{ id: string; name: string }[]>([]);
  const [referralSources, setReferralSources] = useState<{ id: string; name: string }[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);

  // Resolve effective branch: prop > selectedBranch > default from clinic settings
  const [defaultBranchId, setDefaultBranchId] = useState<string | null>(null);
  useEffect(() => {
    if (!clinicId) return;
    const fetchDefaults = async () => {
      // Fetch default branch
      if (!branchId) {
        const { data } = await supabase
          .from('clinics')
          .select('settings')
          .eq('id', clinicId)
          .single();
        const s = data?.settings as Record<string, any> | null;
        if (s?.default_branch_id) setDefaultBranchId(s.default_branch_id);
      }
      // Fetch all branches for selector
      const { data: branchData } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');
      setBranches((branchData || []).map(b => ({ id: b.id, name: b.branch_name })));
    };
    fetchDefaults();
  }, [clinicId, branchId]);

  const rawBranchId = selectedBranchId || branchId || defaultBranchId || null;
  const effectiveBranchId = (rawBranchId && rawBranchId !== 'all' && rawBranchId !== 'none' && String(rawBranchId).trim() !== '') 
    ? String(rawBranchId).trim() 
    : null;

  // Unified catalog + builder
  const catalog = useCatalogSearch({ clinicId, branchId: effectiveBranchId, autoFetch: open });
  const builder = useInvoiceBuilder({
    pricingTiers: catalog.pricingTiers,
    branchOverrides: catalog.branchOverrides,
    productBranchOverrides: catalog.productBranchOverrides,
    procedures: catalog.procedures,
  });
  const processor = usePaymentProcessor({ totalAmount: 0 });
  const [walletRedeemAmount, setWalletRedeemAmount] = useState(0);
  const [voucherRedeem, setVoucherRedeem] = useState<VoucherRedeemSelection>({ voucherId: null, amount: 0 });
  const [giftCardRedeem, setGiftCardRedeem] = useState<GiftCardRedeemSelection>({ giftCardId: null, amount: 0 });

  // Reset on open
  useEffect(() => {
    if (open) {
      if (preselectedPatientId && !preselectedPatientName) {
        supabase.from('profiles').select('full_name, phone').eq('id', preselectedPatientId).maybeSingle()
          .then(({ data }) => { if (data) setSelectedPatient(prev => prev?.id === preselectedPatientId ? { ...prev, full_name: data.full_name || 'Patient', phone: data.phone } : prev); });
      }
      setSelectedPatient(
        preselectedPatientId
          ? { id: preselectedPatientId, full_name: preselectedPatientName || '', phone: null }
          : null
      );
      setPatientSearch('');
      setPatients([]);
      setNotes('');
      setDoctorId(defaultDoctorId || '');
      setSoldPackages([]);
      setTherapistId('');
      setReferralSourceId('');
      setInvoiceDate(defaultInvoiceDate || new Date());
      setSelectedBranchId(branchId || null);
      setAdvancedOpen(false);
      setShowNewPatientForm(false);
      setNewPatientData({ full_name: '', phone: '', email: '', birthDate: '', age: '', gender: '' });
      setCreatingPatient(false);
      setDuplicateWarning(null);
      builder.setItemsBulk([]);
      builder.setInvoiceDiscountPercent(0);
      builder.setInvoiceDiscountType('amount');
      builder.setInvoiceDiscountValue(0);
      builder.setPostTaxDiscountValue(0);
      builder.setFinalAmountOverride(null);
      builder.clearCoupon?.();
      setInvoiceSeriesId(null);
      setWalletRedeemAmount(0);
      setVoucherRedeem({ voucherId: null, amount: 0 });
      setGiftCardRedeem({ giftCardId: null, amount: 0 });
    }
  }, [open]);

  // Pre-fill the booked (primary) service and any add-ons from the appointment,
  // so staff see what was booked first and only add extras on top.
  const prefilledFor = React.useRef<string | null>(null);
  const resolvedTokenIdRef = React.useRef<string | null>(null);
  const resolvedBookingIdRef = React.useRef<string | null>(null);
  const resolvedProcedureSessionIdRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (!open) {
      prefilledFor.current = null;
      resolvedTokenIdRef.current = null;
      resolvedBookingIdRef.current = null;
      resolvedProcedureSessionIdRef.current = null;
      return;
    }
    if (!appointmentId || prefilledFor.current === appointmentId) return;
    prefilledFor.current = appointmentId;
    resolvedTokenIdRef.current = null;
    resolvedBookingIdRef.current = null;
    resolvedProcedureSessionIdRef.current = null;
    (async () => {
      try {
      const coverage = preselectedPatientId ? await loadPackageVisitCoverage(clinicId, preselectedPatientId, appointmentId) : { covered: false, procedureIds: [] };
      // 1. Check appointments table
      const { data: appt } = await (supabase as any).from('appointments')
        .select('id, procedure_id, appointment_type, notes, doctor_id, branch_id').eq('id', appointmentId).maybeSingle();

      if (appt?.doctor_id && !doctorId) {
        setDoctorId(appt.doctor_id);
      }
      if (appt?.branch_id && !selectedBranchId) {
        setSelectedBranchId(appt.branch_id);
      }

      // 2. Check procedure_bookings table (where appointmentId is booking.id OR booking.appointment_id)
      const { data: pb } = await (supabase as any).from('procedure_bookings')
        .select('id, appointment_id, procedure_id, agreed_price, total_amount, clinic_procedures(id, procedure_name, base_price)')
        .or(`id.eq.${appointmentId},appointment_id.eq.${appointmentId}`)
        .limit(1)
        .maybeSingle();

      // 3. Check procedure_sessions table (where appointmentId is session.id or session.booking_id)
      let sessionPb: any = null;
      let resolvedProcSessionId: string | null = null;
      if (!pb) {
        const { data: sess } = await (supabase as any).from('procedure_sessions')
          .select('id, booking_id, procedure_bookings(id, appointment_id, procedure_id, agreed_price, total_amount, clinic_procedures(id, procedure_name, base_price))')
          .or(`id.eq.${appointmentId},booking_id.eq.${appointmentId}`)
          .limit(1)
          .maybeSingle();
        sessionPb = sess?.procedure_bookings;
        if (sess?.id && sess.id === appointmentId) {
          resolvedProcSessionId = sess.id;
        }
      }

      const activePb = pb || sessionPb;
      resolvedTokenIdRef.current = appt?.id || activePb?.appointment_id || null;
      resolvedBookingIdRef.current = activePb?.id || null;
      resolvedProcedureSessionIdRef.current = resolvedProcSessionId;

      // 4. Extras from appointment_services
      const bookingIds = [appointmentId, activePb?.id].filter(Boolean);
      const { data: extras } = await (supabase as any).from('appointment_services')
        .select('procedure_id, service_name, price, service_category')
        .in('appointment_id', bookingIds);

      const primaryProcId = defaultProcedureId || activePb?.procedure_id || appt?.procedure_id;
      const primaryAgreedPrice = activePb?.agreed_price != null 
        ? Number(activePb.agreed_price) 
        : (activePb?.total_amount != null ? Number(activePb.total_amount) : undefined);
      const procEntries = bookedServiceEntries({
        id: primaryProcId, agreedPrice: primaryAgreedPrice, name: activePb?.clinic_procedures?.procedure_name,
      }, extras || [], appt?.appointment_type);

      for (const entry of procEntries) {
        if (coverage.covered && (!entry.id || coverage.procedureIds.includes(entry.id))) continue;
        let proc = entry.id ? catalog.findProcedure(entry.id) : null;
        if (!proc && entry.id) {
          const { data: dbProc } = await (supabase as any)
            .from('clinic_procedures')
            .select('*')
            .eq('id', entry.id)
            .maybeSingle();
          if (dbProc) {
            const isPackageOrExistingVisit = !!appointmentId || coverage.covered || Boolean((appt as any)?.patient_package_id);
            if (dbProc.is_active === false && !isPackageOrExistingVisit) {
              toast.warning(`Service "${dbProc.procedure_name}" is inactive and cannot be billed.`);
              continue;
            }
            proc = dbProc as any;
          }
        }
        // If still not found by ID, try finding in catalog by name
        if (!proc && entry.name) {
          const lowerName = entry.name.toLowerCase().trim();
          proc = (catalog.procedures || []).find(p => p.procedure_name.toLowerCase().trim() === lowerName) as any;
        }

        if (proc) {
          const uid = builder.addItem('procedure');
          builder.selectProcedureItem(uid, proc, 'procedure');
          if (entry.agreedPrice !== undefined && entry.agreedPrice >= 0) {
            builder.updateItemField(uid, 'unit_price', entry.agreedPrice);
          }
        } else if (entry.name && !entry.id) {
          const uid = builder.addItem('procedure');
          builder.updateItemField(uid, 'item_name', entry.name);
          builder.updateItemField(uid, 'unit_price', entry.agreedPrice || 0);
          builder.updateItemField(uid, 'quantity', 1);
          builder.updateItemField(uid, 'ref_id', `custom-${uid}`);
        }
      }
      } catch { toast.error('Could not verify booked package coverage. Check the visit before billing.'); }
    })();
  }, [open, appointmentId]);


  // Fetch attribution + staff when needed
  useEffect(() => {
    if (open && clinicId) {
      fetchStaffList();
      fetchAttribution();
    }
  }, [open, showAttribution, clinicId, effectiveBranchId]);

  const fetchStaffList = async () => {
    try {
      const query = supabase
        .from('branch_staff')
        .select('user_id, full_name, staff_role, branch_id')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);
      if (effectiveBranchId) query.eq('branch_id', effectiveBranchId);
      const { data } = await query;
      setClinicStaff(
        (data || []).map((s: any) => ({
          id: s.user_id,
          name: s.full_name || 'Staff',
        }))
      );
      setClinicTherapists(
        therapistOptions((data || []) as any[], effectiveBranchId || undefined, true).map(t => ({
          id: t.id,
          name: t.full_name,
        }))
      );
    } catch (err) {
      console.error('Error fetching staff:', err);
    }
  };

  const fetchAttribution = async () => {
    try {
      const { data: doctors } = await supabase
        .from('doctor_profiles').select('user_id').eq('clinic_id', clinicId);
      const doctorIds = (doctors || []).map(d => d.user_id);
      if (doctorIds.length > 0) {
        const { data: profs } = await supabase.from('profiles').select('id, full_name').in('id', doctorIds);
        setClinicDoctors((profs || []).map((p: any) => ({ id: p.id, name: p.full_name || 'Doctor' })));
      }

      const { data: refSources } = await supabase
        .from('patient_referral_sources').select('id, source_name')
        .eq('clinic_id', clinicId).eq('is_active', true).order('source_name');
      setReferralSources((refSources || []).map((r: any) => ({ id: r.id, name: r.source_name })));
    } catch (err) {
      console.error('Error fetching attribution:', err);
    }
  };

  const searchPatients = async (query: string) => {
    setPatientSearch(query);
    if (query.length < 2) { setPatients([]); return; }

    // Clinic-only patient search (no platform-wide fallback)
    if (!clinicId) { setPatients([]); return; }
    const list = (await searchMyClinicPatients(query, clinicId)).slice(0, 10);
    setPatients(list as unknown as PatientOption[]);
  };

  // Create new patient inline
  const handleCreateNewPatient = async (forceCreate = false) => {
    const { full_name, phone, email, birthDate, age, gender } = newPatientData;
    if (!full_name.trim()) { toast.error('Patient name is required'); return; }
    if (!phone.trim()) { toast.error('Phone number is required'); return; }
    if (clinicId && (dobPolicyLoading || dobPolicyError)) {
      toast.error('Clinic settings unavailable. Please try again.');
      return;
    }
    if (requirePatientDob && !birthDate && !age) {
      toast.error('Date of birth or age is required');
      return;
    }
    const ageNum = age ? parseInt(age, 10) : null;
    if (age && (ageNum === null || Number.isNaN(ageNum) || ageNum < 0 || ageNum > 120)) {
      toast.error('Enter a valid age (0–120)');
      return;
    }
    let resolvedBirthDate = birthDate || null;
    if (!resolvedBirthDate && ageNum != null) {
      const y = Number(todayIST().slice(0, 4)) - ageNum;
      resolvedBirthDate = `${y}-01-01`;
    }

    setCreatingPatient(true);
    try {
      // Duplicate phone check (unless force-creating)
      if (!forceCreate) {
        const normalizedPhone = phone.trim().replace(/\D/g, '').slice(-10);
        if (normalizedPhone.length >= 10) {
          const { data: existing } = await supabase
            .from('profiles')
            .select('id, full_name, phone')
            .ilike('phone', `%${normalizedPhone}%`)
            .limit(1);
          if (existing && existing.length > 0) {
            setDuplicateWarning({ id: existing[0].id, full_name: existing[0].full_name || 'Unknown', phone: existing[0].phone });
            setCreatingPatient(false);
            return;
          }
        }
      }
      setDuplicateWarning(null);

      // Resolve a doctor ID for the invite-patient edge function
      let resolveDoctorId = doctorId || defaultDoctorId || '';
      if (!resolveDoctorId && clinicId) {
        const { data: docs } = await supabase
          .from('doctor_profiles').select('user_id').eq('clinic_id', clinicId).limit(1);
        resolveDoctorId = docs?.[0]?.user_id || '';
      }
      if (!resolveDoctorId && !clinicId) {
        toast.error('No doctor found in this clinic. Please add a doctor first.');
        setCreatingPatient(false);
        return;
      }

      const { data: fnData, error: fnError } = await supabase.functions.invoke('invite-patient', {
        body: {
          patientName: full_name.trim(),
          patientEmail: email.trim() || null,
          phone: phone.trim(),
          birthDate: resolvedBirthDate,
          gender: gender || undefined,
          doctorId: resolveDoctorId || undefined,
          clinicId: clinicId || undefined,
          forceCreate: forceCreate,
        },
      });

      if (fnError) throw new Error((await extractFunctionError(fnError)) || 'Failed to create patient');
      if (fnData?.duplicateFound && !forceCreate) {
        const match = fnData.matches?.[0];
        if (match) {
          setDuplicateWarning({ id: match.id, full_name: match.full_name || 'Unknown', phone: match.phone });
          setCreatingPatient(false);
          return;
        }
      }
      if (!fnData?.success) throw new Error(fnData?.error || 'Failed to create patient');

      const newId = fnData.userId || fnData.patientId || fnData.patient_id;
      if (!newId) throw new Error('Patient was created but no ID was returned');

      if (resolvedBirthDate || ageNum != null || gender) {
        const profileUpdate: Record<string, any> = {};
        if (resolvedBirthDate) profileUpdate.birth_date = resolvedBirthDate;
        if (ageNum != null) profileUpdate.age = ageNum;
        if (gender) profileUpdate.gender = gender;
        await supabase.from('profiles').update(profileUpdate as any).eq('id', newId);
      }

      // Ensure clinic link exists
      if (clinicId && newId) {
        await supabase.from('clinic_patient_relationships').insert({
          clinic_id: clinicId,
          patient_id: newId,
          relationship_status: 'active',
          consent_given: true,
        } as any).then(({ error: clErr }) => {
          if (clErr && !clErr.message?.includes('duplicate')) console.warn('Clinic link:', clErr.message);
        });
      }

      setSelectedPatient({ id: newId, full_name: full_name.trim(), phone: phone.trim() });
      setShowNewPatientForm(false);
      setNewPatientData({ full_name: '', phone: '', email: '', birthDate: '', age: '', gender: '' });
      setDobUnknown(false);
      setPatients([]);
      toast.success('Patient created & selected');
    } catch (err: any) {
      console.error('Error creating patient:', err);
      toast.error(err.message || 'Failed to create patient');
    } finally {
      setCreatingPatient(false);
    }
  };

  const handleUseDuplicatePatient = () => {
    if (duplicateWarning) {
      setSelectedPatient({ id: duplicateWarning.id, full_name: duplicateWarning.full_name, phone: duplicateWarning.phone });
      setDuplicateWarning(null);
      setShowNewPatientForm(false);
      setNewPatientData({ full_name: '', phone: '', email: '', birthDate: '', age: '', gender: '' });
      setDobUnknown(false);
    }
  };

  // Unified item picker → add to builder
  const handleUnifiedItemSelected = (refId: string, type: BillingItemType) => {
    const uid = builder.addItem(type);
    // Now select the actual item
    if (['consultation', 'procedure'].includes(type)) {
      const proc = catalog.findProcedure(refId);
      if (proc) {
        builder.selectProcedureItem(uid, proc, type);
      } else {
        builder.updateItemField(uid, 'ref_id', refId);
        builder.updateItemField(uid, 'item_name', 'Procedure');
      }
    } else if (type === 'lab_test') {
      const labTest = catalog.findLabTest(refId);
      if (labTest) {
        builder.selectLabTestItem(uid, labTest);
      } else {
        const proc = catalog.findProcedure(refId);
        if (proc) {
          builder.selectProcedureItem(uid, proc, 'lab_test');
        } else {
          builder.updateItemField(uid, 'ref_id', refId);
          builder.updateItemField(uid, 'item_name', 'Lab Test');
        }
      }
    } else if (type === 'service') {
      const svc = catalog.findService(refId);
      if (svc) {
        builder.selectServiceItem(uid, svc);
      } else {
        builder.updateItemField(uid, 'ref_id', refId);
        builder.updateItemField(uid, 'item_name', 'Service');
      }
    } else if (type === 'voucher') {
      const tpl = catalog.findVoucherTemplate(refId);
      if (tpl) {
        builder.selectVoucherTemplateItem(uid, tpl);
      } else {
        builder.updateItemField(uid, 'ref_id', refId);
        builder.updateItemField(uid, 'item_name', 'Voucher');
      }
    } else {
      const prod = catalog.findProduct(refId);
      if (prod) {
        builder.selectProductItem(uid, prod);
      } else {
        builder.updateItemField(uid, 'ref_id', refId);
        builder.updateItemField(uid, 'item_name', 'Product');
      }
    }
  };

  // Package selection → expand into line items
  const handlePackageSelected = (packageId: string) => {
    const pkg = catalog.findPackage(packageId);
    if (!pkg) return;
    setSoldPackages(prev => [...prev, pkg]);
    setAdvancedOpen(true);

    const includedProcedures = Array.isArray(pkg.included_procedures)
      ? pkg.included_procedures
      : [];

    // Store package reference in notes
    const pkgNote = `Package: ${pkg.package_name}`;
    setNotes(prev => prev ? `${prev} | ${pkgNote}` : pkgNote);

    // KAN-41: the package's own tax setting (off / on redemption / inclusive)
    // decides GST, not each procedure's catalog rate.
    const pkgTax = packageTaxMode(pkg as any);

    // Empty package → sell as a single flat-bundle line item
    if (includedProcedures.length === 0) {
      const uid = builder.addItem('service');
      builder.updateItemField(uid, 'item_name', pkg.package_name);
      builder.updateItemField(uid, 'unit_price', pkg.selling_price || 0);
      builder.updateItemField(uid, 'ref_id', pkg.id);
      builder.updateItemField(uid, 'quantity', 1);
      builder.updateItemField(uid, 'package_name', pkg.package_name);
      builder.applyPackageTax(uid, pkgTax);
      toast.success(`Added package: ${pkg.package_name}`);
      return;
    }

    includedProcedures.forEach((proc: any) => {
      // Add procedure line item with package pricing
      const uid = builder.addItem('procedure');
      const catalogProc = proc.procedure_id ? catalog.findProcedure(proc.procedure_id) : null;
      
      if (catalogProc) {
        builder.selectProcedureItem(uid, catalogProc, 'procedure');
        // Override price with package price_per_session
        if (proc.price_per_session !== undefined) {
          builder.updateItemField(uid, 'unit_price', proc.price_per_session);
        }
      } else {
        // No matching catalog procedure — set manually
        builder.updateItemField(uid, 'item_name', proc.procedure_name || 'Package Item');
        builder.updateItemField(uid, 'unit_price', proc.price_per_session || 0);
        builder.updateItemField(uid, 'ref_id', proc.procedure_id || packageId);
      }

      // Set quantity to sessions
      if (proc.sessions && proc.sessions > 0) {
        builder.updateItemField(uid, 'quantity', proc.sessions);
      }
      // Tag with package name
      builder.updateItemField(uid, 'package_name', pkg.package_name);
      builder.applyPackageTax(uid, pkgTax);

      // Add included services within this procedure
      const services = Array.isArray(proc.services) ? proc.services : [];
      services.forEach((svc: any) => {
        const svcUid = builder.addItem('service');
        const catalogSvc = svc.service_id ? catalog.findService(svc.service_id) : null;
        if (catalogSvc) {
          builder.selectServiceItem(svcUid, catalogSvc);
          if (svc.price !== undefined) {
            builder.updateItemField(svcUid, 'unit_price', svc.price);
          }
        } else {
          builder.updateItemField(svcUid, 'item_name', svc.service_name || 'Service');
          builder.updateItemField(svcUid, 'unit_price', svc.price || 0);
          builder.updateItemField(svcUid, 'ref_id', svc.service_id || packageId);
        }
        builder.updateItemField(svcUid, 'package_name', pkg.package_name);
        builder.applyPackageTax(svcUid, pkgTax);
      });
    });

    toast.success(`Added package: ${pkg.package_name}`);
  };

  // Auto-derive invoice type
  const deriveInvoiceType = () => {
    const typeCounts: Record<string, number> = {};
    builder.items.filter(i => i.ref_id || i.item_name?.trim()).forEach(i => {
      const category =
        i.item_type === 'consultation' ? 'consultation' :
        i.item_type === 'procedure' || i.item_type === 'service' ? 'procedure' :
        i.item_type === 'lab_test' ? 'lab' :
        ['product', 'medicine', 'consumable'].includes(i.item_type) ? 'pharmacy' :
        'consultation';
      typeCounts[category] = (typeCounts[category] || 0) + 1;
    });
    const types = Object.keys(typeCounts);
    if (types.length > 1) return 'mixed';
    return types[0] || 'consultation';
  };

  const handleSubmit = async () => {
    if (!permissions.canCreateInvoice) { toast.error('You do not have permission to create invoices'); return; }
    if (!selectedPatient) { toast.error('Please select a patient'); return; }
    if (builder.items.length === 0) { toast.error('Add at least one item'); return; }
    if (builder.hasUnselectedItems) { toast.error('All items must be selected'); return; }
    try { requirePackageDoctor(soldPackages.length, doctorId); }
    catch (error) { toast.error((error as Error).message); setAdvancedOpen(true); return; }

    try {
      const coverage = await loadPackageVisitCoverage(clinicId, selectedPatient.id, appointmentId);
      requireUncoveredVisitItems(coverage, builder.items);
      const user = (await supabase.auth.getUser()).data.user;
      const invoiceDateStr = format(invoiceDate, 'yyyy-MM-dd');

      // Register wallet & voucher as payment splits before creation
      if (walletRedeemAmount > 0) {
        processor.addPaymentMethod('wallet');
        processor.updatePaymentAmount('wallet', walletRedeemAmount);
        processor.setAllowPartialPayment(true);
      }
      if (voucherRedeem.voucherId && voucherRedeem.amount > 0) {
        processor.addPaymentMethod('voucher');
        processor.updatePaymentAmount('voucher', voucherRedeem.amount);
        processor.setAllowPartialPayment(true);
      }
      if (giftCardRedeem.giftCardId && giftCardRedeem.amount > 0) {
        processor.addPaymentMethod('gift_card' as any);
        processor.updatePaymentAmount('gift_card' as any, giftCardRedeem.amount);
        processor.setAllowPartialPayment(true);
      }

      const result = await processor.createInvoiceWithPayment({
        paymentSplits: withCheckoutBenefits(processor.payments, [
          { method: 'wallet', amount: walletRedeemAmount },
          { method: 'voucher', amount: voucherRedeem.amount },
          { method: 'gift_card', amount: giftCardRedeem.amount },
        ], builder.totals.total),
        voucherId: voucherRedeem.voucherId,
        clinicId,
        patientId: selectedPatient.id,
        branchId: effectiveBranchId,
        doctorId: doctorId || null,
        therapistId: therapistId || null,
        referralSourceId: referralSourceId || null,
        invoiceType: deriveInvoiceType(),
        totals: builder.totals,
        discountPercent: builder.invoiceDiscountPercent,
        notes: notes || undefined,
        createdBy: user?.id,
        itemPayloads: builder.buildInvoiceItemPayloads('temp'),
        invoiceDate: invoiceDateStr,
        sessionId: sessionId || undefined,
        tokenId: resolvedTokenIdRef.current || undefined,
        couponId: builder.appliedCouponId,
        couponDiscountAmount: builder.couponDiscountAmount,
        invoiceSeriesId,
      });

      // Coupon usage is recorded atomically by the invoice trigger.

      // Voucher redemption is committed atomically with the invoice.


      // Record gift card redemption (best-effort) — gift_cards table
      if (giftCardRedeem.giftCardId && giftCardRedeem.amount > 0) {
        try {
          await redeemGiftCard(giftCardRedeem.giftCardId, giftCardRedeem.amount);
        } catch (e) {
          console.error('Gift card redemption logging failed:', e);
        }
      }

      // Auto-create appointment for back-dated invoices
      const today = format(new Date(), 'yyyy-MM-dd');
      if (invoiceDateStr !== today && doctorId) {
        const { data: existingAppt } = await supabase
          .from('appointments')
          .select('id')
          .eq('patient_id', selectedPatient.id)
          .eq('doctor_id', doctorId)
          .eq('clinic_id', clinicId)
          .eq('appointment_date', invoiceDateStr)
          .limit(1);
        if (!existingAppt?.length) {
          await supabase.from('appointments').insert({
            patient_id: selectedPatient.id,
            doctor_id: doctorId,
            branch_id: effectiveBranchId,
            clinic_id: clinicId,
            appointment_date: invoiceDateStr,
            start_time: '10:00',
            end_time: '10:30',
            status: 'completed',
            appointment_type: 'consultation',
            notes: 'Auto-created from back-dated invoice',
          } as any);
        }
      }

      // Link invoice payment state and invoice_id directly to appointment, procedure_bookings, and procedure_sessions
      if (appointmentId && result?.invoice) {
        try {
          const invId = result.invoice.id;
          const isPaid = result.status === 'paid';
          const isPartial = result.status === 'partially_paid';
          const paymentStatus = isPaid ? 'paid' : isPartial ? 'partially_paid' : 'pending';
          const tokenIdToLink = resolvedTokenIdRef.current;
          const bookingIdToLink = resolvedBookingIdRef.current;
          const procSessionIdToLink = resolvedProcedureSessionIdRef.current;

          if (tokenIdToLink) {
            await supabase.from('appointments').update({
              payment_status: paymentStatus,
            } as any).eq('id', tokenIdToLink).eq('clinic_id', clinicId);
          }

          if (bookingIdToLink || tokenIdToLink) {
            const pbFilter = bookingIdToLink && tokenIdToLink
              ? `id.eq.${bookingIdToLink},appointment_id.eq.${tokenIdToLink}`
              : bookingIdToLink
                ? `id.eq.${bookingIdToLink}`
                : `appointment_id.eq.${tokenIdToLink}`;
            await (supabase as any).from('procedure_bookings').update({
              payment_status: paymentStatus,
              invoice_id: invId,
            }).or(pbFilter);
          }

          if (procSessionIdToLink) {
            await (supabase as any).from('procedure_sessions').update({
              invoice_id: invId,
            }).eq('id', procSessionIdToLink);
          }
        } catch (linkErr) {
          console.error('Failed to link appointment & procedure booking payment status/invoice_id:', linkErr);
        }
      }

      if (soldPackages.length && selectedPatient?.id) {
        try {
          await activateSoldPackages({ packages: soldPackages, patientId: selectedPatient.id, clinicId, doctorId: doctorId || null, invoiceId: result.invoice.id });
          toast.success('Package sessions added to the patient');
        } catch (e) {
          toast.error(`Invoice saved, but package sessions could not be added: ${(e as Error).message}`);
          onInvoiceCreated(result.invoice.id);
          onOpenChange(false);
          return;
        }
        setSoldPackages([]);
      }
      if ((result as any)?.dualResult?.mode === 'split') {
        const clinNum = result?.invoice?.invoice_number || 'INV';
        const pharmNum = (result as any)?.dualResult?.pharmacy_invoice?.invoice_number || 'PHARM';
        toast.success(`Dual GSTIN invoices generated: Clinical (${clinNum}) & Pharmacy (${pharmNum})`);
      } else {
        toast.success('Invoice created');
      }
      onInvoiceCreated(result.invoice.id);
      onOpenChange(false);
    } catch (err: any) {
      console.error('Error creating invoice:', err);
      toast.error(err.message || 'Failed to create invoice');
    }
  };

  const selectedItems = builder.items.filter(i => i.ref_id || i.item_name?.trim());
  const hasItems = selectedItems.length > 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md flex flex-col p-0 gap-0">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-lg">New Invoice</SheetTitle>
        </SheetHeader>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 space-y-4 pb-4">
          {/* Patient Search */}
          {selectedPatient ? (
            <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/20">
              <div>
                <p className="text-sm font-medium">{selectedPatient.full_name || 'Loading patient…'}</p>
                {selectedPatient.phone && (
                  <p className="text-xs text-muted-foreground">{selectedPatient.phone}</p>
                )}
              </div>
              {!preselectedPatientId && (
                <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => setSelectedPatient(null)}>
                  Change
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-1">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search patient by name or phone..."
                  value={patientSearch}
                  onChange={(e) => searchPatients(e.target.value)}
                  className="pl-9 h-9"
                  autoFocus
                />
              </div>
              {patients.length > 0 && (
                <div className="border rounded-lg shadow-sm max-h-40 overflow-y-auto bg-background">
                  {patients.map(p => (
                    <button
                      key={p.id}
                      className="w-full text-left px-3 py-2 hover:bg-muted/50 text-sm transition-colors"
                      onClick={() => { setSelectedPatient(p); setPatients([]); setShowNewPatientForm(false); }}
                    >
                      <span className="font-medium">{p.full_name}</span>
                      {p.phone && <span className="text-muted-foreground ml-2 text-xs">{p.phone}</span>}
                    </button>
                  ))}
                </div>
              )}

              {/* + New Patient button */}
              {!showNewPatientForm && (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full h-8 text-xs gap-1.5 border-dashed"
                  onClick={() => setShowNewPatientForm(true)}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Create New Patient
                </Button>
              )}

              {/* Inline New Patient Form */}
              {showNewPatientForm && (
                <div className="border rounded-lg p-3 space-y-3 bg-muted/10">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium">New Patient</p>
                    <Button variant="ghost" size="sm" className="h-6 text-[10px] px-2" onClick={() => setShowNewPatientForm(false)}>Cancel</Button>
                  </div>
                  <div className="space-y-2">
                    <div className="relative">
                      <User className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Full Name *"
                        value={newPatientData.full_name}
                        onChange={(e) => setNewPatientData(d => ({ ...d, full_name: e.target.value }))}
                        className="pl-8 h-8 text-xs"
                      />
                    </div>
                    <div className="relative">
                      <Phone className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Phone *"
                        value={newPatientData.phone}
                        onChange={(e) => setNewPatientData(d => ({ ...d, phone: e.target.value }))}
                        className="pl-8 h-8 text-xs"
                      />
                    </div>
                    <div className="relative">
                      <Mail className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Email (optional)"
                        type="email"
                        value={newPatientData.email}
                        onChange={(e) => setNewPatientData(d => ({ ...d, email: e.target.value }))}
                        className="pl-8 h-8 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {!dobUnknown ? (
                        <div className="relative">
                          <CalendarIcon className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                          <Input
                            type="date"
                            placeholder={requirePatientDob ? 'Date of Birth *' : 'Date of Birth (Optional)'}
                            value={newPatientData.birthDate}
                            max={todayIST()}
                            onChange={(e) => setNewPatientData(d => ({ ...d, birthDate: e.target.value, age: ageFromDob(e.target.value) }))}
                            className="pl-8 h-8 text-xs"
                          />
                          {newPatientData.age !== '' && (
                            <span className="absolute right-8 top-2 text-[10px] text-muted-foreground pointer-events-none">{newPatientData.age} yrs</span>
                          )}
                        </div>
                      ) : (
                        <Input
                          type="number"
                          min={0}
                          max={120}
                          placeholder={requirePatientDob ? 'Age *' : 'Age (Optional)'}
                          value={newPatientData.age}
                          onChange={(e) => setNewPatientData(d => ({ ...d, age: e.target.value, birthDate: '' }))}
                          className="h-8 text-xs"
                        />
                      )}
                      <Select value={newPatientData.gender} onValueChange={(v) => setNewPatientData(d => ({ ...d, gender: v }))}>
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="Gender (Optional)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <button
                      type="button"
                      className="text-[10px] text-muted-foreground hover:text-foreground underline"
                      onClick={() => { setDobUnknown(v => !v); setNewPatientData(d => ({ ...d, birthDate: '', age: '' })); }}
                    >
                      {dobUnknown ? 'Use date of birth instead' : "Don't know DOB? Enter age"}
                    </button>
                  </div>
                  {/* Duplicate warning */}
                  {duplicateWarning && (
                    <div className="rounded-md border border-amber-300 bg-amber-50 p-2.5 space-y-2">
                      <p className="text-xs text-amber-800 font-medium">⚠ Patient with same phone already exists</p>
                      <p className="text-xs text-amber-700">{duplicateWarning.full_name} — {duplicateWarning.phone}</p>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" className="flex-1 h-7 text-xs" onClick={handleUseDuplicatePatient}>
                          Use Existing
                        </Button>
                        <Button size="sm" variant="destructive" className="flex-1 h-7 text-xs" onClick={() => { setDuplicateWarning(null); handleCreateNewPatient(true); }}>
                          Create Anyway
                        </Button>
                      </div>
                    </div>
                  )}
                  <Button
                    size="sm"
                    className="w-full h-8 text-xs"
                    onClick={() => handleCreateNewPatient()}
                    disabled={creatingPatient}
                  >
                    {creatingPatient && <Loader2 className="h-3 w-3 animate-spin mr-1.5" />}
                    Create & Select Patient
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Line Items — Compact */}
          {hasItems && (
            <div className="space-y-0">
              <SoldByAllSelect items={selectedItems} staffOptions={soldByStaff.length ? soldByStaff : clinicStaff} onFieldChange={builder.updateItemField} />
              {selectedItems.map(item => (
                <CompactLineItem
                  key={item.uid}
                  item={item}
                  onRemove={builder.removeItem}
                  onFieldChange={builder.updateItemField}
                  staffOptions={soldByStaff.length ? soldByStaff : clinicStaff}
                />
              ))}
            </div>
          )}

          {/* Unified Item Picker */}
          {!catalog.loading && !catalog.error && <BillingQuickItemPicker getItemOptions={catalog.getItemOptions} onItemSelected={handleUnifiedItemSelected} />}
          {catalog.loading ? (
            <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />Loading catalog...
            </div>
          ) : catalog.error ? (
            <div role="alert" className="space-y-2 py-3 text-sm text-destructive">
              <p>{catalog.error}</p>
              <Button variant="outline" size="sm" onClick={() => void catalog.fetchCatalog()}>Retry catalog</Button>
            </div>
          ) : (
            <UnifiedItemPicker
              allowedTypes={['voucher']}
              triggerLabel="Add Package / Voucher"
              getItemOptions={catalog.getItemOptions}
              onItemSelected={handleUnifiedItemSelected}
              onPackageSelected={handlePackageSelected}
              packages={(catalog.packages || []).map((p: any) => ({
                id: p.id,
                package_name: p.package_name,
                selling_price: p.selling_price || 0,
                total_sessions: p.total_sessions || 0,
              }))}
            />
          )}

          {/* Totals */}
          {soldPackages.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs">Consulting Doctor *</Label>
              <StaffPicker clinicId={clinicId} value={doctorId || null} onChange={(id) => setDoctorId(id || '')} filter="doctor" placeholder="Select consulting doctor" />
            </div>
          )}
          {hasItems && (
            <>
              <Separator />
              <InvoiceTotalsPanel totals={builder.totals} compact />
            </>
          )}

          {/* Coupon */}
          {hasItems && (
            <CouponApplyBlock
              clinicId={clinicId}
              subtotal={builder.totals.subtotal}
              appliedCode={builder.appliedCouponCode}
              appliedAmount={builder.couponDiscountAmount}
              onApply={(id, code, amt) => builder.applyCoupon?.(id, code, amt)}
              onClear={() => builder.clearCoupon?.()}
            />
          )}

          {/* Wallet & Voucher redemption */}
          {hasItems && selectedPatient && (
            <>
              <InlineWalletRedemption
                patientId={selectedPatient.id}
                clinicId={clinicId}
                invoiceTotal={builder.totals.total}
                amount={walletRedeemAmount}
                onChange={setWalletRedeemAmount}
              />
              <InlineVoucherRedemption
                patientId={selectedPatient.id}
                clinicId={clinicId}
                maxAmount={Math.max(0, builder.totals.total - walletRedeemAmount)}
                value={voucherRedeem}
                onChange={setVoucherRedeem}
              />
              <InlineGiftCardRedemption
                patientId={selectedPatient.id}
                clinicId={clinicId}
                maxAmount={Math.max(0, builder.totals.total - walletRedeemAmount - voucherRedeem.amount)}
                value={giftCardRedeem}
                onChange={setGiftCardRedeem}
              />
            </>
          )}

          {/* Advanced Options — Collapsible */}
          {hasItems && (
            <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="w-full justify-between text-xs text-muted-foreground h-8">
                  <span className="flex items-center gap-1.5">
                    <Settings2 className="h-3.5 w-3.5" />
                    More options
                  </span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${advancedOpen ? 'rotate-180' : ''}`} />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-3 pt-2">
                {/* Invoice Date */}
                <div>
                  <Label className="text-xs text-muted-foreground">Invoice Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn("w-full justify-start text-left h-8 text-xs font-normal", !invoiceDate && "text-muted-foreground")}>
                        <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                        {format(invoiceDate, 'PPP')}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={invoiceDate}
                        onSelect={(d) => d && setInvoiceDate(d)}
                        disabled={(date) => date > new Date()}
                        initialFocus
                        className={cn("p-3 pointer-events-auto")}
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Branch */}
                {branches.length > 0 && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Branch</Label>
                    <Select value={effectiveBranchId || 'none'} onValueChange={(v) => setSelectedBranchId(v === 'none' ? null : v)}>
                      <SelectTrigger className="h-8 text-xs">
                        <Building2 className="h-3.5 w-3.5 mr-1.5 flex-shrink-0" />
                        <SelectValue placeholder="Select branch" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No Branch</SelectItem>
                        {branches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Additional Discount (flat ₹, applied on the already-discounted subtotal) */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Additional Discount (₹)</Label>
                  <Input
                    type="number" min={0}
                    value={builder.invoiceDiscountValue || ''}
                    onChange={(e) => {
                      builder.setInvoiceDiscountType('amount');
                      builder.setInvoiceDiscountValue(Number(e.target.value));
                    }}
                    placeholder="₹ 0"
                    className="h-8 text-xs"
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Flat amount applied after item-level discounts.
                  </p>
                </div>

                {/* Final Amount (reverse-calculates GST) */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Final Amount — auto reverse-calculates GST</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-[10px] text-muted-foreground">Post-Tax Disc ₹</span>
                      <Input
                        type="number" min={0}
                        value={builder.postTaxDiscountValue || ''}
                        disabled={builder.finalAmountOverride !== null}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          builder.setFinalAmountOverride(null);
                          builder.setPostTaxDiscountValue(v);
                        }}
                        placeholder="₹ 0"
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground">Final Amount ₹</span>
                      <Input
                        type="number" min={0}
                        value={builder.finalAmountOverride ?? ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === '') {
                            builder.setFinalAmountOverride(null);
                            builder.setPostTaxDiscountValue(0);
                          } else {
                            builder.setFinalAmountOverride(Number(v));
                          }
                        }}
                        placeholder={`₹ ${builder.totals.grandTotalBeforePostDisc.toFixed(0)}`}
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                  {builder.totals.reverseDiscount > 0 && (
                    <p className="text-[10px] text-scoring-good">
                      ✓ GST reverse-calculated: discount ₹{builder.totals.reverseDiscount.toFixed(2)} applied pre-tax, GST recalculated on ₹{builder.totals.taxableAmount.toFixed(2)}
                    </p>
                  )}
                  {builder.totals.postTaxDiscount > 0 && (
                    <p className="text-[10px] text-muted-foreground">
                      Post-tax discount: ₹{builder.totals.postTaxDiscount.toFixed(2)} applied on ₹{builder.totals.grandTotalBeforePostDisc.toFixed(2)}
                    </p>
                  )}
                </div>

                {/* Notes */}
                <div>
                  <Input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Notes (optional)"
                    className="h-8 text-xs"
                  />
                </div>

                {/* Invoice Series prefix */}
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Invoice Number Prefix</Label>
                  <InvoiceSeriesSelect
                    clinicId={clinicId}
                    value={invoiceSeriesId}
                    onChange={setInvoiceSeriesId}
                  />
                </div>

                {/* Attribution — always visible */}
                <div className="grid grid-cols-2 gap-3">
                  {soldPackages.length === 0 && clinicDoctors.length > 0 && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Doctor</Label>
                      <Select value={doctorId || 'none'} onValueChange={(v) => setDoctorId(v === 'none' ? '' : v)}>
                        <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="None" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {clinicDoctors.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {clinicTherapists.length > 0 && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Therapist</Label>
                      <Select value={therapistId || 'none'} onValueChange={(v) => setTherapistId(v === 'none' ? '' : v)}>
                        <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="None" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {clinicTherapists.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {referralSources.length > 0 && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Referral Source</Label>
                      <Select value={referralSourceId || 'none'} onValueChange={(v) => setReferralSourceId(v === 'none' ? '' : v)}>
                        <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="None" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {referralSources.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>

        {/* Footer CTA */}
        <div className="border-t border-border px-5 py-4 bg-background">
          <Button
            onClick={handleSubmit}
            disabled={
              (!permissions.loading && !permissions.canCreateInvoice) ||
              processor.processing ||
              !selectedPatient ||
              builder.items.length === 0 ||
              builder.hasUnselectedItems ||
              (soldPackages.length > 0 && !doctorId)
            }
            className="w-full h-10"
          >
            {processor.processing || permissions.loading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : null}
            {hasItems ? `Create Invoice — ₹${builder.totals.total.toFixed(0)}` : 'Create Invoice'}
          </Button>
          {!permissions.loading && !permissions.canCreateInvoice && (
            <p className="text-[11px] text-destructive text-center mt-1.5">
              You do not have permission to create invoices for this clinic.
            </p>
          )}
          {builder.hasUnselectedItems && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400 text-center mt-1.5">
              Please select or configure all line items before creating the invoice.
            </p>
          )}
          {soldPackages.length > 0 && !doctorId && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400 text-center mt-1.5">
              Please select a consulting doctor for package sales.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};
