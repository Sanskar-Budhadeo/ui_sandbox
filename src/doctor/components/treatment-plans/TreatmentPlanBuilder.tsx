import { useClinic } from '@/hooks/useClinic';
import React, { useState, useEffect } from 'react';
import { format, addDays } from 'date-fns';
import { Plus, Trash2, Calendar, Loader2, Package, DollarSign, Clock, ChevronDown, ChevronUp, Sparkles, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { toast } from 'sonner';

interface Procedure {
  id: string;
  procedure_name: string;
  procedure_category: string;
  duration_minutes: number;
}

interface TreatmentPackage {
  id: string;
  package_name: string;
  package_category: string;
  total_sessions: number;
  selling_price: number;
  mrp: number;
  validity_days: number;
  description: string | null;
  included_procedures: any;
  is_active: boolean | null;
}

interface PlanSession {
  session_number: number;
  procedure_id: string;
  procedure_name: string;
  scheduled_date: Date | null;
}

export interface GeneratedTreatmentDraft {
  id: number;
  treatmentPlan: any;
}

interface TreatmentPlanBuilderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
  onPlanCreated?: () => void;
  inlineAction?: React.ReactNode;
  generatedTreatmentDraft?: GeneratedTreatmentDraft | null;
  clinicId?: string | null;
  doctorId?: string | null;
}

type PlanReminders = { pre_session: boolean; post_session: boolean; daily_care: boolean };
const DEFAULT_REMINDERS: PlanReminders = { pre_session: true, post_session: true, daily_care: false };

const normalizeText = (value: unknown) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const parseSessionCount = (value: unknown) => {
  const count = Number(String(value || '').match(/\d+/)?.[0] || 1);
  return Number.isFinite(count) && count > 0 ? Math.min(count, 12) : 1;
};

const stringifyClinicalSection = (title: string, value: unknown) => {
  if (!value) return '';
  if (Array.isArray(value) && value.length === 0) return '';
  return `${title}\n${Array.isArray(value) ? value.map((item) => `• ${typeof item === 'string' ? item : JSON.stringify(item)}`).join('\n') : JSON.stringify(value, null, 2)}`;
};


export function TreatmentPlanBuilder({
  open,
  onOpenChange,
  patientId,
  patientName,
  onPlanCreated,
  inlineAction,
  generatedTreatmentDraft,
  clinicId: clinicIdProp,
  doctorId: doctorIdProp,
}: TreatmentPlanBuilderProps) {
  const { user, doctorProfile } = useDoctorAuth();
  const { clinic } = useClinic();
  const clinicId = clinicIdProp || clinic?.id;
  const planDoctorId = doctorIdProp || user?.id;
  const [reminders, setReminders] = useState<PlanReminders>(DEFAULT_REMINDERS);
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [packages, setPackages] = useState<TreatmentPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Package selection
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [showCreatePackage, setShowCreatePackage] = useState(false);

  // Custom package creation form
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgCategory, setNewPkgCategory] = useState('general');
  const [newPkgSessions, setNewPkgSessions] = useState(4);
  const [newPkgValidity, setNewPkgValidity] = useState(90);
  const [newPkgMrp, setNewPkgMrp] = useState(0);
  const [newPkgPrice, setNewPkgPrice] = useState(0);
  const [newPkgProcedures, setNewPkgProcedures] = useState<string[]>([]);
  const [savingPackage, setSavingPackage] = useState(false);

  // Form state
  const [planName, setPlanName] = useState('');
  const [planType, setPlanType] = useState<'custom' | 'package'>('custom');
  const [frequencyType, setFrequencyType] = useState<'weekly' | 'biweekly' | 'monthly' | 'custom'>('weekly');
  const [frequencyDays, setFrequencyDays] = useState(7);
  const [billingType, setBillingType] = useState<'upfront' | 'per_session'>('per_session');
  const [totalPrice, setTotalPrice] = useState(0);
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [notes, setNotes] = useState('');
  const [sessions, setSessions] = useState<PlanSession[]>([]);

  useEffect(() => {
    if (open) {
      fetchProcedures();
      fetchPackages();
    }
  }, [open, clinicId]);

  useEffect(() => {
    const daysMap: Record<string, number> = {
      weekly: 7,
      biweekly: 14,
      monthly: 30,
      custom: frequencyDays
    };
    if (frequencyType !== 'custom') {
      setFrequencyDays(daysMap[frequencyType]);
    }
  }, [frequencyType]);

  useEffect(() => {
    if (sessions.length > 0 && startDate) {
      const base = new Date(startDate);
      setSessions(sessions.map((session, index) => ({
        ...session,
        scheduled_date: addDays(base, index * frequencyDays)
      })));
    }
  }, [startDate, frequencyDays]);

  useEffect(() => {
    if (!generatedTreatmentDraft?.treatmentPlan) return;

    const treatmentPlan = generatedTreatmentDraft.treatmentPlan;
    const procedureItems = [
      ...(Array.isArray(treatmentPlan.procedures) ? treatmentPlan.procedures : []),
      ...(Array.isArray(treatmentPlan.cosmetic_procedures) ? treatmentPlan.cosmetic_procedures : []),
    ];
    const base = new Date(startDate);
    const generatedSessions: PlanSession[] = [];

    procedureItems.forEach((item: any) => {
      const procedureName = item?.procedure_name || item?.name || item?.treatment || '';
      const normalizedAiName = normalizeText(procedureName);
      const matchingProcedure = procedures.find((procedure) => {
        const normalizedProcedureName = normalizeText(procedure.procedure_name);
        return normalizedProcedureName.includes(normalizedAiName) || normalizedAiName.includes(normalizedProcedureName);
      });
      if (!matchingProcedure) return;

      const count = parseSessionCount(item?.total_sessions || item?.frequency || item?.sessions);
      for (let index = 0; index < count; index += 1) {
        const sessionNumber = generatedSessions.length + 1;
        generatedSessions.push({
          session_number: sessionNumber,
          procedure_id: matchingProcedure.id,
          procedure_name: matchingProcedure.procedure_name,
          scheduled_date: addDays(base, (sessionNumber - 1) * frequencyDays),
        });
      }
    });

    const condition = treatmentPlan.condition || treatmentPlan.diagnosis || treatmentPlan.primary_condition || 'AI Suggested';
    const sections = [
      stringifyClinicalSection('Treatment Goals', treatmentPlan.treatment_goals),
      stringifyClinicalSection('Immediate Actions', treatmentPlan.immediate_actions),
      stringifyClinicalSection('Medications', treatmentPlan.medications),
      stringifyClinicalSection('Investigations', treatmentPlan.investigations),
      stringifyClinicalSection('Follow Up Plan', treatmentPlan.follow_up_plan),
      stringifyClinicalSection('Doctor Notes', treatmentPlan.notes_for_doctor),
    ].filter(Boolean);

    setPlanName(`${condition} Treatment Plan`);
    setSelectedPackageId(null);
    setPlanType('custom');
    setBillingType('per_session');
    setNotes(sections.join('\n\n'));
    setSessions(generatedSessions);

    if (generatedSessions.length > 0) {
      toast.success(`AI added ${generatedSessions.length} matched session${generatedSessions.length !== 1 ? 's' : ''}`);
    } else {
      toast.info('AI generated plan notes. Add sessions manually or map matching procedures.');
    }
  }, [generatedTreatmentDraft?.id, procedures]);

  const fetchProcedures = async () => {
    if (!clinicId || !user) { setProcedures([]); setLoading(false); return; }
    try {
      const { data, error } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name, procedure_category, duration_minutes')
        .eq('doctor_id', user.id).eq('clinic_id', clinicId)
        .order('procedure_name');
      
      if (error) throw error;
      setProcedures(data || []);
    } catch (error) {
      console.error('Error fetching procedures:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPackages = async () => {
    if (!clinicId) { setPackages([]); return; }
    try {
      const { data, error } = await supabase
        .from('treatment_packages')
        .select('id, package_name, package_category, total_sessions, selling_price, mrp, validity_days, description, included_procedures, is_active, reminders_config')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('package_name');
      
      if (error) throw error;
      setPackages(data || []);
    } catch (error) {
      console.error('Error fetching packages:', error);
    }
  };

  const selectPackage = (pkg: TreatmentPackage) => {
    setSelectedPackageId(pkg.id);
    setReminders({ ...DEFAULT_REMINDERS, ...((pkg as any).reminders_config || {}) });
    setPlanType('package');
    setPlanName(pkg.package_name);
    setTotalPrice(pkg.selling_price);
    setBillingType('upfront');

    // Auto-populate sessions from included_procedures
    const includedProcs = pkg.included_procedures as any[] | null;
    if (includedProcs && Array.isArray(includedProcs)) {
      const newSessions: PlanSession[] = [];
      const base = new Date(startDate);
      let sessionNum = 0;

      for (const inc of includedProcs) {
        const procCount = inc.sessions || inc.session_count || 1;
        const proc = procedures.find(p => p.id === inc.procedure_id);
        for (let i = 0; i < procCount; i++) {
          newSessions.push({
            session_number: sessionNum + 1,
            procedure_id: inc.procedure_id || '',
            procedure_name: proc?.procedure_name || inc.procedure_name || '',
            scheduled_date: addDays(base, sessionNum * frequencyDays)
          });
          sessionNum++;
        }
      }
      setSessions(newSessions);
    } else {
      // No procedure breakdown — create generic sessions
      const newSessions: PlanSession[] = [];
      const base = new Date(startDate);
      for (let i = 0; i < pkg.total_sessions; i++) {
        newSessions.push({
          session_number: i + 1,
          procedure_id: '',
          procedure_name: '',
          scheduled_date: addDays(base, i * frequencyDays)
        });
      }
      setSessions(newSessions);
    }
  };

  const clearPackageSelection = () => {
    setSelectedPackageId(null);
    setPlanType('custom');
    setPlanName('');
    setTotalPrice(0);
    setBillingType('per_session');
    setSessions([]);
  };

  const saveCustomPackage = async () => {
    if (!newPkgName.trim()) {
      toast.error('Package name is required');
      return;
    }
    if (!clinicId) {
      toast.error('Clinic not found');
      return;
    }

    setSavingPackage(true);
    try {
      const includedProcedures = newPkgProcedures.map(procId => {
        const proc = procedures.find(p => p.id === procId);
        return {
          procedure_id: procId,
          procedure_name: proc?.procedure_name || '',
          sessions: 1
        };
      });

      const { data, error } = await supabase
        .from('treatment_packages')
        .insert({
          clinic_id: clinicId,
          doctor_id: user?.id,
          package_name: newPkgName,
          package_category: newPkgCategory,
          total_sessions: newPkgSessions,
          validity_days: newPkgValidity,
          mrp: newPkgMrp,
          selling_price: newPkgPrice,
          included_procedures: includedProcedures,
          is_active: true
        })
        .select()
        .single();

      if (error) throw error;

      toast.success('Package created successfully');
      setShowCreatePackage(false);
      
      // Reset form
      setNewPkgName('');
      setNewPkgCategory('general');
      setNewPkgSessions(4);
      setNewPkgValidity(90);
      setNewPkgMrp(0);
      setNewPkgPrice(0);
      setNewPkgProcedures([]);

      // Refresh and auto-select
      await fetchPackages();
      if (data) {
        selectPackage(data as TreatmentPackage);
      }
    } catch (error) {
      console.error('Error creating package:', error);
      toast.error('Failed to create package');
    } finally {
      setSavingPackage(false);
    }
  };

  const addSession = () => {
    const newSessionNumber = sessions.length + 1;
    const baseDate = sessions.length === 0 
      ? new Date(startDate) 
      : sessions[sessions.length - 1].scheduled_date || new Date(startDate);
    
    setSessions([...sessions, {
      session_number: newSessionNumber,
      procedure_id: '',
      procedure_name: '',
      scheduled_date: sessions.length === 0 ? new Date(startDate) : addDays(baseDate, frequencyDays)
    }]);
  };

  const updateSession = (index: number, updates: Partial<PlanSession>) => {
    setSessions(sessions.map((s, i) => {
      if (i === index) {
        if (updates.procedure_id) {
          const proc = procedures.find(p => p.id === updates.procedure_id);
          return { ...s, ...updates, procedure_name: proc?.procedure_name || '' };
        }
        return { ...s, ...updates };
      }
      return s;
    }));
  };

  const removeSession = (index: number) => {
    setSessions(sessions.filter((_, i) => i !== index).map((s, i) => ({
      ...s,
      session_number: i + 1
    })));
  };

  const savePlan = async () => {
    if (!clinicId || !user) { toast.error('Select a clinic'); return; }
    if (!planName.trim()) {
      toast.error('Plan name is required');
      return;
    }
    if (sessions.length === 0) {
      toast.error('Add at least one session');
      return;
    }
    if (sessions.some(s => !s.procedure_id)) {
      toast.error('All sessions must have a procedure selected');
      return;
    }

    setSaving(true);
    try {
      const { data: plan, error: planError } = await supabase
        .from('patient_treatment_plans')
        .insert({
          patient_id: patientId,
          doctor_id: planDoctorId,
          clinic_id: clinicId,
          reminders_config: reminders,
          plan_name: planName,
          plan_type: planType,
          package_id: selectedPackageId,
          total_sessions: sessions.length,
          frequency_type: frequencyType,
          frequency_days: frequencyDays,
          billing_type: billingType,
          total_price: totalPrice,
          start_date: startDate,
          notes
        })
        .select()
        .single();

      if (planError) throw planError;

      const sessionsData = sessions.map(s => ({
        plan_id: plan.id,
        session_number: s.session_number,
        procedure_id: s.procedure_id,
        scheduled_date: s.scheduled_date ? format(s.scheduled_date, 'yyyy-MM-dd') : null,
        session_status: 'scheduled'
      }));

      const { error: sessionsError } = await supabase
        .from('plan_sessions')
        .insert(sessionsData);

      if (sessionsError) throw sessionsError;

      toast.success('Treatment plan created successfully');
      onOpenChange(false);
      onPlanCreated?.();

      // Reset form
      setPlanName('');
      setSessions([]);
      setNotes('');
      setTotalPrice(0);
      setSelectedPackageId(null);
      setPlanType('custom');
      setReminders(DEFAULT_REMINDERS);
    } catch (error) {
      console.error('Error creating treatment plan:', error);
      toast.error(`Failed to create treatment plan: ${(error as any)?.message || 'unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  const selectedPackage = packages.find(p => p.id === selectedPackageId);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-[600px] z-popup" overlayClassName="z-popup">
        <SheetHeader className="pr-10">
          <SheetTitle>Create Treatment Plan</SheetTitle>
          <SheetDescription>
            Build a multi-session treatment plan for {patientName}
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="h-[calc(100vh-180px)] pr-4 mt-6">
          <div className="space-y-6">
            {/* Package Selection */}
            <div className="space-y-3">

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <Package className="h-4 w-4 text-primary" />
                  Choose a Package or Build Custom
                </h4>
                {inlineAction ? <div className="shrink-0">{inlineAction}</div> : null}
              </div>

              {/* Existing Packages */}
              {packages.length > 0 && (
                <div className="grid grid-cols-1 gap-2">
                  {packages.map((pkg) => (
                    <Card
                      key={pkg.id}
                      className={`cursor-pointer transition-all ${
                        selectedPackageId === pkg.id
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : 'hover:border-primary/40'
                      }`}
                      onClick={() => selectedPackageId === pkg.id ? clearPackageSelection() : selectPackage(pkg)}
                    >
                      <CardContent className="p-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            {selectedPackageId === pkg.id && (
                              <Check className="h-4 w-4 text-primary shrink-0" />
                            )}
                            <div>
                              <div className="font-medium text-sm">{pkg.package_name}</div>
                              <div className="text-xs text-muted-foreground flex items-center gap-2">
                                <span>{pkg.total_sessions} sessions</span>
                                <span>•</span>
                                <span>{pkg.validity_days} days validity</span>
                                {pkg.description && (
                                  <>
                                    <span>•</span>
                                    <span className="truncate max-w-[150px]">{pkg.description}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-semibold text-sm">₹{pkg.selling_price.toLocaleString()}</div>
                            {pkg.mrp > pkg.selling_price && (
                              <div className="text-xs text-muted-foreground line-through">₹{pkg.mrp.toLocaleString()}</div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* Custom Plan Option */}
              {selectedPackageId && (
                <Button variant="ghost" size="sm" onClick={clearPackageSelection} className="text-xs">
                  ✕ Clear package — use custom plan instead
                </Button>
              )}

              {/* Create Custom Package */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCreatePackage(!showCreatePackage)}
                className="w-full border-dashed"
              >
                <Sparkles className="h-4 w-4 mr-2" />
                Create New Package
                {showCreatePackage ? <ChevronUp className="h-4 w-4 ml-auto" /> : <ChevronDown className="h-4 w-4 ml-auto" />}
              </Button>

              {showCreatePackage && (
                <Card className="border-dashed border-primary/30">
                  <CardContent className="p-4 space-y-3">
                    <div>
                      <Label>Package Name</Label>
                      <Input value={newPkgName} onChange={(e) => setNewPkgName(e.target.value)} placeholder="e.g., Laser Hair Removal - 6 Sessions" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Category</Label>
                        <Select value={newPkgCategory} onValueChange={setNewPkgCategory}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="general">General</SelectItem>
                            <SelectItem value="skin">Skin</SelectItem>
                            <SelectItem value="hair">Hair</SelectItem>
                            <SelectItem value="cosmetic">Cosmetic</SelectItem>
                            <SelectItem value="wellness">Wellness</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Total Sessions</Label>
                        <Input type="number" value={newPkgSessions} onChange={(e) => setNewPkgSessions(parseInt(e.target.value) || 1)} min={1} />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <Label>Validity (days)</Label>
                        <Input type="number" value={newPkgValidity} onChange={(e) => setNewPkgValidity(parseInt(e.target.value) || 30)} min={1} />
                      </div>
                      <div>
                        <Label>MRP (₹)</Label>
                        <Input type="number" value={newPkgMrp} onChange={(e) => setNewPkgMrp(parseFloat(e.target.value) || 0)} />
                      </div>
                      <div>
                        <Label>Selling Price (₹)</Label>
                        <Input type="number" value={newPkgPrice} onChange={(e) => setNewPkgPrice(parseFloat(e.target.value) || 0)} />
                      </div>
                    </div>
                    <div>
                      <Label>Included Procedures</Label>
                      <Select onValueChange={(v) => {
                        if (!newPkgProcedures.includes(v)) {
                          setNewPkgProcedures([...newPkgProcedures, v]);
                        }
                      }}>
                        <SelectTrigger><SelectValue placeholder="Add procedure..." /></SelectTrigger>
                        <SelectContent>
                          {procedures.map((proc) => (
                            <SelectItem key={proc.id} value={proc.id}>{proc.procedure_name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {newPkgProcedures.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {newPkgProcedures.map((procId) => {
                            const proc = procedures.find(p => p.id === procId);
                            return (
                              <Badge key={procId} variant="secondary" className="text-xs cursor-pointer" onClick={() => setNewPkgProcedures(newPkgProcedures.filter(id => id !== procId))}>
                                {proc?.procedure_name} ✕
                              </Badge>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <Button size="sm" onClick={saveCustomPackage} disabled={savingPackage} className="w-full">
                      {savingPackage ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Package className="h-4 w-4 mr-2" />}
                      {savingPackage ? 'Creating...' : 'Create & Select Package'}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>

            <Separator />

            {/* Plan Details */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <Package className="h-4 w-4" />
                Plan Details
                {selectedPackage && (
                  <Badge variant="secondary" className="text-xs bg-primary/10 text-primary">
                    From: {selectedPackage.package_name}
                  </Badge>
                )}
              </h4>
              
              <div className="space-y-3">
                <div>
                  <Label>Plan Name</Label>
                  <Input
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    placeholder="e.g., Acne Treatment Program"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Start Date</Label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Frequency</Label>
                    <Select value={frequencyType} onValueChange={(v: any) => setFrequencyType(v)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="biweekly">Bi-weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="custom">Custom</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {frequencyType === 'custom' && (
                  <div>
                    <Label>Days between sessions</Label>
                    <Input
                      type="number"
                      value={frequencyDays}
                      onChange={(e) => setFrequencyDays(parseInt(e.target.value) || 7)}
                      min={1}
                    />
                  </div>
                )}
              </div>
            </div>

            <Separator />

            {/* Billing */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Billing
              </h4>

              <RadioGroup
                value={billingType}
                onValueChange={(v: any) => setBillingType(v)}
                className="grid grid-cols-2 gap-3"
              >
                <div className="flex items-center space-x-2 p-3 border rounded-lg cursor-pointer hover:bg-muted/50">
                  <RadioGroupItem value="upfront" id="upfront" />
                  <Label htmlFor="upfront" className="cursor-pointer">
                    <div>Upfront Payment</div>
                    <span className="text-xs text-muted-foreground">Full payment at start</span>
                  </Label>
                </div>
                <div className="flex items-center space-x-2 p-3 border rounded-lg cursor-pointer hover:bg-muted/50">
                  <RadioGroupItem value="per_session" id="per_session" />
                  <Label htmlFor="per_session" className="cursor-pointer">
                    <div>Per Session</div>
                    <span className="text-xs text-muted-foreground">Pay each visit</span>
                  </Label>
                </div>
              </RadioGroup>

              {billingType === 'upfront' && (
                <div>
                  <Label>Total Package Price (₹)</Label>
                  <Input
                    type="number"
                    value={totalPrice}
                    onChange={(e) => setTotalPrice(parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                  />
                </div>
              )}
            </div>

            <Separator />

            {/* Sessions */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Sessions
                </h4>
                <Button size="sm" variant="outline" onClick={addSession}>
                  <Plus className="h-4 w-4 mr-1" />
                  Add Session
                </Button>
              </div>

              {sessions.length === 0 ? (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">
                    <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>No sessions added yet</p>
                    <p className="text-sm">Select a package above or click "Add Session" to build manually</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {sessions.map((session, index) => (
                    <Card key={index}>
                      <CardContent className="p-3">
                        <div className="flex items-center gap-3">
                          <Badge variant="secondary" className="shrink-0">
                            #{session.session_number}
                          </Badge>
                          
                          <Select
                            value={session.procedure_id}
                            onValueChange={(v) => updateSession(index, { procedure_id: v })}
                          >
                            <SelectTrigger className="flex-1">
                              <SelectValue placeholder="Select procedure" />
                            </SelectTrigger>
                            <SelectContent>
                              {procedures.map((proc) => (
                                <SelectItem key={proc.id} value={proc.id}>
                                  {proc.procedure_name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <Input
                            type="date"
                            value={session.scheduled_date ? format(session.scheduled_date, 'yyyy-MM-dd') : ''}
                            onChange={(e) => updateSession(index, { 
                              scheduled_date: e.target.value ? new Date(e.target.value) : null 
                            })}
                            className="w-[140px]"
                          />

                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeSession(index)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            {/* Session reminders (same as packages) */}
            <div className="space-y-2">
              <Label>Session reminders (WhatsApp)</Label>
              {([
                ['pre_session', 'Pre-session reminder'],
                ['post_session', 'Post-procedure care instructions'],
                ['daily_care', 'Daily care check-in'],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={reminders[key]}
                    onChange={(e) => setReminders((r) => ({ ...r, [key]: e.target.checked }))}
                  />
                </label>
              ))}
            </div>

            <Separator />

            {/* Notes */}
            <div className="space-y-2">
              <Label>Notes (Optional)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Additional notes about this treatment plan..."
                rows={3}
              />
            </div>
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="flex items-center justify-between mt-4 pt-4 border-t">
          <div className="text-sm text-muted-foreground">
            {sessions.length} session{sessions.length !== 1 ? 's' : ''} planned
            {selectedPackage && ` · ${selectedPackage.package_name}`}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={savePlan} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Plan'
              )}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
