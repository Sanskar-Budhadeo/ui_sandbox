import { useFamily } from '@/consumer/context/FamilyContext';
import { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Pill, Calendar, User, FileText, ChevronDown, ChevronUp, AlertCircle, Clock, RefreshCw, Syringe } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { MobileCard, MobileEmptyState, MobileSectionHeader } from '@/components/ui/mobile-card';
import { MobilePageTemplate } from '@/components/mobile/MobilePageTemplate';
import { AnimatedListItem } from '@/components/mobile/AnimatedListItem';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

interface Prescription {
  id: string;
  prescription_number: string;
  diagnosis: string | null;
  notes: string | null;
  created_at: string;
  doctor_name: string;
  clinic_name: string;
  items: PrescriptionItem[];
  procedures: PrescriptionProcedure[];
}

interface PrescriptionItem {
  id: string;
  medicine_name: string;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  instructions: string | null;
}

interface PrescriptionProcedure {
  name: string;
  type?: string;
  frequency?: string;
  sessions?: number;
  instructions?: string;
}

export const MyPrescriptions = () => {
  const { user: authUser } = useAuth();
  const { activePatientId } = useFamily();
  const user = authUser ? { ...authUser, id: activePatientId || authUser.id } : authUser;
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (user?.id) {
      fetchPrescriptions();
    }
  }, [user?.id]);

  const fetchPrescriptions = async () => {
    if (!user?.id) return;
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('prescriptions')
        .select(`
          id,
          prescription_number,
          created_at,
          doctor_id,
          clinic_id,
          procedures,
          medications,
          prescription_metadata
        `)
        .eq('patient_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const rows = (data as any[]) || [];

      // Resolve doctor + clinic names in one round-trip each.
      // doctor_id in prescriptions can point to either doctor_profiles.id OR
      // directly to a profiles.id (e.g. clinic-admin-authored prescriptions),
      // so we resolve both paths and merge.
      const doctorIds = Array.from(new Set(rows.map(r => r.doctor_id).filter(Boolean)));
      const clinicIds = Array.from(new Set(rows.map(r => r.clinic_id).filter(Boolean)));

      const [doctorsRes, clinicsRes] = await Promise.all([
        doctorIds.length
          ? supabase.from('doctor_profiles').select('id, user_id').in('id', doctorIds)
          : Promise.resolve({ data: [] as any[] }),
        clinicIds.length
          ? supabase.from('clinics').select('id, name').in('id', clinicIds)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const doctorRows = ((doctorsRes as any).data || []) as Array<{ id: string; user_id: string | null }>;
      const userIdsFromDoctors = doctorRows.map(d => d.user_id).filter(Boolean) as string[];
      // Also try resolving doctor_id directly as a profiles.id
      const allProfileIds = Array.from(new Set([...userIdsFromDoctors, ...doctorIds]));
      const profilesRes = allProfileIds.length
        ? await supabase.from('profiles').select('id, full_name').in('id', allProfileIds)
        : { data: [] as any[] };
      const nameByProfileId = new Map<string, string>(
        ((profilesRes as any).data || []).map((p: any) => [p.id, p.full_name])
      );
      const doctorMap = new Map<string, string>();
      for (const id of doctorIds) {
        const dp = doctorRows.find(d => d.id === id);
        const name = (dp?.user_id && nameByProfileId.get(dp.user_id)) || nameByProfileId.get(id) || '';
        doctorMap.set(id, name);
      }
      const clinicMap = new Map<string, string>(
        ((clinicsRes as any).data || []).map((c: any) => [c.id, c.name])
      );

      const normalizeMeds = (raw: unknown): PrescriptionItem[] => {
        if (!Array.isArray(raw)) return [];
        return raw.map((m: any, idx: number): PrescriptionItem => ({
          id: m?.id || `med-${idx}`,
          medicine_name:
            m?.name ||
            m?.medicine_name ||
            m?.drug_name ||
            m?.brand_name ||
            m?.generic_name ||
            'Medicine',
          dosage: m?.dosage || m?.dose || m?.strength || null,
          frequency: m?.frequency_label || m?.frequency || m?.timing || null,
          duration: m?.duration || null,
          instructions: m?.instructions || m?.notes || null,
        }));
      };

      const formatted: Prescription[] = rows.map(p => ({
        id: p.id,
        prescription_number: p.prescription_number || 'N/A',
        diagnosis: (p.prescription_metadata as any)?.diagnosis || null,
        notes: (p.prescription_metadata as any)?.special_instructions || null,
        created_at: p.created_at,
        doctor_name: doctorMap.get(p.doctor_id) || '',
        clinic_name: clinicMap.get(p.clinic_id) || 'Clinic',
        items: normalizeMeds(p.medications),
        procedures: Array.isArray(p.procedures) ? (p.procedures as PrescriptionProcedure[]) : [],
      }));

      setPrescriptions(formatted);
    } catch (error) {
      console.error('Error fetching prescriptions:', error);
    } finally {
      setLoading(false);
    }
  };

  const getFrequencyIcon = (frequency: string | null) => {
    if (!frequency) return null;
    const lower = frequency.toLowerCase();
    if (lower.includes('daily') || lower.includes('once')) {
      return <Clock className="h-3 w-3" />;
    }
    if (lower.includes('twice') || lower.includes('2')) {
      return <RefreshCw className="h-3 w-3" />;
    }
    return <Clock className="h-3 w-3" />;
  };

  return (
    <MobilePageTemplate loading={loading}>
      {prescriptions.length === 0 ? (
        <MobileEmptyState
          icon={<FileText />}
          title="No prescriptions found"
          description="Your prescriptions will appear here after your doctor creates one"
        />
      ) : (
        <motion.div 
          className="space-y-3"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: { opacity: 0 },
            visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
          }}
        >
          {prescriptions.map((prescription, index) => (
            <AnimatedListItem key={prescription.id} index={index}>
              <MobileCard noPadding className="overflow-hidden">
                {/* Header - Clickable */}
                <motion.div 
                  className="p-4 cursor-pointer active:bg-muted/30 transition-colors"
                  onClick={() => setExpandedId(expandedId === prescription.id ? null : prescription.id)}
                  whileTap={{ scale: 0.995 }}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center shrink-0">
                      <Pill className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-foreground text-sm">
                          {prescription.prescription_number}
                        </p>
                        <Badge 
                          variant="secondary" 
                          className="text-xs h-5 shrink-0 bg-primary/10 text-primary border-0"
                        >
                          {prescription.items.length} {prescription.items.length === 1 ? 'med' : 'meds'}
                          {prescription.procedures.length > 0 && (
                            <span className="ml-1">+ {prescription.procedures.length} proc</span>
                          )}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {prescription.doctor_name
                            ? (/^dr\.?\s/i.test(prescription.doctor_name)
                                ? prescription.doctor_name
                                : `Dr. ${prescription.doctor_name}`)
                            : (prescription.clinic_name || 'Clinic')}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDistanceToNow(new Date(prescription.created_at), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                    <motion.div
                      animate={{ rotate: expandedId === prescription.id ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Button aria-label="Expand" variant="ghost" size="icon" className="h-8 w-8 shrink-0 rounded-lg">
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </motion.div>
                  </div>
                </motion.div>

                {/* Expanded Content */}
                <AnimatePresence>
                  {expandedId === prescription.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 space-y-2 border-t border-border/30">
                        <div className="pt-3">
                          {prescription.items.map((item, itemIndex) => (
                            <motion.div 
                              key={item.id} 
                              className="p-3 bg-gradient-to-br from-muted/40 to-muted/20 rounded-xl mb-2 last:mb-0"
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: itemIndex * 0.05 }}
                            >
                              <div className="flex items-start gap-2">
                                <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                                  {itemIndex + 1}
                                </span>
                                <div className="flex-1">
                                  <p className="font-medium text-sm text-foreground">
                                    {item.medicine_name}
                                  </p>
                                  <div className="flex flex-wrap gap-1.5 mt-2">
                                    {item.dosage && (
                                      <Badge variant="outline" className="text-xs h-5 font-normal bg-card">
                                        {item.dosage}
                                      </Badge>
                                    )}
                                    {item.frequency && (
                                      <Badge variant="outline" className="text-xs h-5 font-normal bg-card gap-1">
                                        {getFrequencyIcon(item.frequency)}
                                        {item.frequency}
                                      </Badge>
                                    )}
                                    {item.duration && (
                                      <Badge variant="outline" className="text-xs h-5 font-normal bg-card">
                                        {item.duration}
                                      </Badge>
                                    )}
                                  </div>
                                  {item.instructions && (
                                    <p className="text-xs text-muted-foreground mt-2 flex items-start gap-1.5 bg-scoring-average/5 p-2 rounded-lg">
                                      <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-scoring-average" />
                                      <span>{item.instructions}</span>
                                    </p>
                                  )}
                                </div>
                              </div>
                            </motion.div>
                          ))}
                        </div>

                        {/* Recommended Procedures */}
                        {prescription.procedures.length > 0 && (
                          <div className="pt-3 border-t border-border/30">
                            <div className="flex items-center gap-2 mb-2 text-xs font-medium text-muted-foreground">
                              <Syringe className="h-3.5 w-3.5" />
                              Recommended Procedures
                            </div>
                            {prescription.procedures.map((proc, procIndex) => (
                              <motion.div 
                                key={procIndex} 
                                className="p-3 bg-gradient-to-br from-category-medicine/10 to-category-medicine/5 rounded-xl mb-2 last:mb-0 border border-category-medicine/20"
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: (prescription.items.length + procIndex) * 0.05 }}
                              >
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full bg-category-medicine/20 text-category-medicine text-xs font-semibold flex items-center justify-center shrink-0">
                                    {procIndex + 1}
                                  </span>
                                  <div className="flex-1">
                                    <p className="font-medium text-sm text-foreground">
                                      {proc.name}
                                    </p>
                                    <div className="flex flex-wrap gap-1.5 mt-1">
                                      {proc.type && (
                                        <Badge variant="outline" className="text-xs h-5 font-normal bg-card">
                                          {proc.type}
                                        </Badge>
                                      )}
                                      {proc.sessions && (
                                        <Badge variant="outline" className="text-xs h-5 font-normal bg-card">
                                          {proc.sessions} sessions
                                        </Badge>
                                      )}
                                      {proc.frequency && (
                                        <Badge variant="outline" className="text-xs h-5 font-normal bg-card">
                                          {proc.frequency}
                                        </Badge>
                                      )}
                                    </div>
                                    {proc.instructions && (
                                      <p className="text-xs text-muted-foreground mt-1.5">
                                        {proc.instructions}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </motion.div>
                            ))}
                          </div>
                        )}

                        {prescription.notes && (
                          <div className="p-3 bg-muted/20 rounded-xl border border-border/30">
                            <p className="text-xs text-muted-foreground">
                              <span className="font-medium text-foreground">Doctor's Note:</span> {prescription.notes}
                            </p>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </MobileCard>
            </AnimatedListItem>
          ))}
        </motion.div>
      )}
    </MobilePageTemplate>
  );
};
