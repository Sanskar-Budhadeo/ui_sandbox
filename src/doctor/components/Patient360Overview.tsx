import { useClinic } from '@/hooks/useClinic';
import { loadClinicAnalysis } from '@/lib/patients/clinicAnalysis';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { motion } from 'framer-motion';
import {
  User, Phone, Mail, Calendar, MapPin,
  CreditCard, AlertTriangle, DollarSign, Clock,
  CalendarCheck, CalendarX, Package, FileText,
  Receipt, Activity, Heart, ClipboardList,
  ChevronRight, Wallet, Ban
} from 'lucide-react';
import { format, differenceInYears, formatDistanceToNow } from 'date-fns';
import { PatientConsentStatus, PatientRecentPrescriptions } from '@/components/doctor/patient-overview';

interface Patient360OverviewProps {
  patientId: string;
  doctorId: string;
  patientInfo: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    gender?: string;
    birth_date?: string;
    medical_conditions?: string[];
    allergies?: string[];
    created_at: string;
  };
}

interface OverviewData {
  totalAppointments: number;
  noShowCount: number;
  completedAppointments: number;
  upcomingAppointments: number;
  totalVisits: number;
  lastVisitDate: string | null;
  totalRevenue: number;
  unpaidAmount: number;
  walletBalance: number;
  prescriptionCount: number;
  invoiceCount: number;
  scanReportCount: number;
  treatmentPlanCount: number;
  dermaCaseSheetCount: number;
  packageCount: number;
  nextAppointmentDate: string | null;
  recentAppointments: Array<{ id: string; status: string; appointment_date: string; appointment_type: string }>;
}

export const Patient360Overview: React.FC<Patient360OverviewProps> = ({
  patientId,
  doctorId,
  patientInfo
}) => {
  const navigate = useNavigate();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const activeScope = React.useRef('');
  activeScope.current = `${clinicId}:${patientId}:${doctorId}`;
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOverviewData();
  }, [patientId, doctorId, clinicId]);

  const loadOverviewData = async () => {
    setData(null);
    if (!clinicId) { setLoading(false); return; }
    const scope = activeScope.current;
    try {
      const [
        appointmentsRes,
        prescriptionsRes,
        invoicesRes,
        analysisRes,
        treatmentPlansRes,
        caseSheetsRes,
        packagesRes,
        walletRes,
        scanSessionsRes
      ] = await Promise.all([
        supabase
          .from('appointments')
          .select('id, status, appointment_date, payment_status, appointment_type')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .eq('doctor_id', doctorId)
          .is('deleted_at', null),
        supabase
          .from('prescriptions')
          .select('id', { count: 'exact', head: true })
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .eq('doctor_id', doctorId),
        supabase
          .from('invoices')
          .select('id, total_amount, paid_amount, payment_status')
          .eq('patient_id', patientId).eq('clinic_id', clinicId),
        loadClinicAnalysis(patientId, clinicId).then(data => ({ data, count: data.length })),
        supabase
          .from('patient_treatment_plans')
          .select('id', { count: 'exact', head: true })
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .eq('doctor_id', doctorId),
        supabase
          .from('derma_case_sheets')
          .select('id', { count: 'exact', head: true })
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .eq('doctor_id', doctorId),
        supabase
          .from('procedure_bookings')
          .select('id, clinic_procedures!inner(clinic_id)', { count: 'exact', head: true })
          .eq('patient_id', patientId).eq('clinic_procedures.clinic_id', clinicId)
          .eq('doctor_id', doctorId),
        supabase
          .from('patient_wallets')
          .select('balance')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .maybeSingle(),
        supabase
          .from('patient_scan_sessions')
          .select('id, session_date')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .eq('doctor_id', doctorId)
      ]);

      if (scope !== activeScope.current) return;
      const appointments = appointmentsRes.data || [];
      const invoices = invoicesRes.data || [];
      const scanSessions = scanSessionsRes.data || [];
      
      const completedAppts = appointments.filter(a => a.status === 'completed');
      const noShows = appointments.filter(a => a.status === 'no_show');
      const upcoming = appointments.filter(a => 
        new Date(a.appointment_date) > new Date() && 
        !['cancelled', 'completed', 'no_show'].includes(a.status)
      );
      
      const sortedCompleted = [...completedAppts].sort(
        (a, b) => new Date(b.appointment_date).getTime() - new Date(a.appointment_date).getTime()
      );
      
      const sortedUpcoming = [...upcoming].sort(
        (a, b) => new Date(a.appointment_date).getTime() - new Date(b.appointment_date).getTime()
      );

      // Compute totalVisits from scan sessions (each scan = a visit)
      const totalVisits = scanSessions.length > 0 ? scanSessions.length : completedAppts.length;
      
      // Determine last visit from scan sessions or completed appointments
      const latestSessionDate = scanSessions.length > 0
        ? [...scanSessions].sort((a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime())[0]?.session_date
        : null;
      const lastVisitDate = latestSessionDate || sortedCompleted[0]?.appointment_date || null;

      // Get recent appointments for activity feed
      const recentSorted = [...appointments].sort(
        (a, b) => new Date(b.appointment_date).getTime() - new Date(a.appointment_date).getTime()
      ).slice(0, 3);

      const totalRevenue = invoices
        .filter(i => i.payment_status === 'paid')
        .reduce((sum, i) => sum + (Number(i.paid_amount) || 0), 0);
      
      const unpaidAmount = invoices
        .filter(i => i.payment_status !== 'paid')
        .reduce((sum, i) => sum + ((Number(i.total_amount) || 0) - (Number(i.paid_amount) || 0)), 0);

      setData({
        totalAppointments: appointments.length,
        noShowCount: noShows.length,
        completedAppointments: completedAppts.length,
        upcomingAppointments: upcoming.length,
        totalVisits,
        lastVisitDate,
        totalRevenue,
        unpaidAmount,
        walletBalance: Number(walletRes.data?.balance) || 0,
        prescriptionCount: prescriptionsRes.count || 0,
        invoiceCount: invoices.length,
        scanReportCount: scanSessions.length,
        treatmentPlanCount: treatmentPlansRes.count || 0,
        dermaCaseSheetCount: caseSheetsRes.count || 0,
        packageCount: packagesRes.count || 0,
        nextAppointmentDate: sortedUpcoming[0]?.appointment_date || null,
        recentAppointments: recentSorted,
      });
    } catch (error) {
      console.error('Error loading overview data:', error);
    } finally {
      if (scope === activeScope.current) setLoading(false);
    }
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getAge = () => {
    if (!patientInfo.birth_date) return null;
    return differenceInYears(new Date(), new Date(patientInfo.birth_date));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
      </div>
    );
  }

  if (!data) return null;

  const metricCards = [
    { label: 'Total Visits', value: data.totalVisits, icon: CalendarCheck, color: 'text-primary', bg: 'bg-gradient-to-br from-primary/15 to-primary/5', border: 'border-l-primary/40' },
    { label: 'Upcoming', value: data.upcomingAppointments, icon: Clock, color: 'text-category-cosmetic', bg: 'bg-gradient-to-br from-category-cosmetic/15 to-category-cosmetic/5', border: 'border-l-category-cosmetic/40' },
    { label: 'No Shows', value: data.noShowCount, icon: Ban, color: 'text-scoring-average', bg: 'bg-gradient-to-br from-scoring-average/15 to-scoring-average/5', border: 'border-l-scoring-average/40' },
    { label: 'Wallet Balance', value: `₹${data.walletBalance.toLocaleString()}`, icon: Wallet, color: 'text-scoring-excellent', bg: 'bg-gradient-to-br from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-l-scoring-excellent/40' },
    { label: 'Unpaid', value: `₹${data.unpaidAmount.toLocaleString()}`, icon: AlertTriangle, color: 'text-scoring-poor', bg: 'bg-gradient-to-br from-scoring-poor/15 to-scoring-poor/5', border: 'border-l-scoring-poor/40' },
    { label: 'Total Revenue', value: `₹${data.totalRevenue.toLocaleString()}`, icon: DollarSign, color: 'text-scoring-good', bg: 'bg-gradient-to-br from-scoring-good/15 to-scoring-good/5', border: 'border-l-scoring-good/40' },
  ];

  const quickAccessTiles = [
    { label: 'Prescriptions', count: data.prescriptionCount, icon: FileText, path: `/doctor/prescriptions?patientId=${patientId}`, color: 'text-category-medicine', accentBg: 'bg-category-medicine/10' },
    { label: 'Invoices', count: data.invoiceCount, icon: Receipt, path: `/doctor/invoices?patientId=${patientId}`, color: 'text-category-cosmetic', accentBg: 'bg-category-cosmetic/10' },
    { label: 'Scan Reports', count: data.scanReportCount, icon: Activity, path: null, color: 'text-scoring-excellent', accentBg: 'bg-scoring-excellent/10' },
    { label: 'Treatment Plans', count: data.treatmentPlanCount, icon: Heart, path: null, color: 'text-scoring-average', accentBg: 'bg-scoring-average/10' },
    { label: 'Derma Sheets', count: data.dermaCaseSheetCount, icon: ClipboardList, path: `/doctor/case-sheet/${patientId}`, color: 'text-primary', accentBg: 'bg-primary/10' },
    { label: 'Packages', count: data.packageCount, icon: Package, path: null, color: 'text-category-hair', accentBg: 'bg-category-hair/10' },
  ];

  const getStatusDotColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-scoring-excellent';
      case 'confirmed': return 'bg-category-cosmetic';
      case 'no_show': return 'bg-scoring-poor';
      case 'cancelled': return 'bg-muted-foreground';
      default: return 'bg-scoring-average';
    }
  };

  return (
    <div className="space-y-5">
      {/* Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {metricCards.map((metric, idx) => (
          <motion.div
            key={metric.label}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
          >
            <Card className={`border-border border-l-4 ${metric.border} hover:shadow-md transition-all duration-200 rounded-xl`}>
              <CardContent className="p-3">
                <div className={`w-9 h-9 rounded-lg ${metric.bg} flex items-center justify-center mb-2`}>
                  <metric.icon className={`w-4 h-4 ${metric.color}`} />
                </div>
                <div className="text-xl font-bold text-foreground">{metric.value}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{metric.label}</div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Quick Access + Medical Info — 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Quick Access Tiles — left 2/3 */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Quick Access</h3>
            <Button
              size="sm"
              onClick={() => navigate(`/doctor/case-sheet/${patientId}`)}
              className="gap-1.5"
            >
              <ClipboardList className="w-4 h-4" />
              Open DermaSheet
            </Button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {quickAccessTiles.map((tile, idx) => (
              <motion.div
                key={tile.label}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + idx * 0.05 }}
              >
                <Card
                  className={`border-border transition-all duration-200 rounded-xl group ${tile.path ? 'cursor-pointer hover:shadow-md hover:border-primary/30 hover:-translate-y-0.5' : ''}`}
                  onClick={() => tile.path && navigate(tile.path)}
                >
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className={`w-8 h-8 rounded-lg ${tile.accentBg} flex items-center justify-center`}>
                        <tile.icon className={`w-4 h-4 ${tile.color}`} />
                      </div>
                      {tile.path && <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary transition-colors" />}
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-bold text-foreground">{tile.count}</span>
                      {tile.count > 0 && (
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${tile.accentBg} ${tile.color}`}>
                          active
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">{tile.label}</div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Medical Info Card — right 1/3 */}
        <div className="lg:col-span-1">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Medical Info</h3>
          <Card className="border-border h-fit rounded-xl overflow-hidden">
            {/* Gradient header strip */}
            <div className="h-1 bg-gradient-to-r from-primary via-category-cosmetic to-scoring-excellent" />
            <CardContent className="p-4 space-y-4">
              {/* Visit Dates */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Last Visit
                  </span>
                  <span className="font-medium text-foreground">
                    {data.lastVisitDate ? format(new Date(data.lastVisitDate), 'dd MMM yyyy') : 'N/A'}
                  </span>
                </div>
                {data.nextAppointmentDate && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <CalendarCheck className="w-3.5 h-3.5" />
                      Next Appt
                    </span>
                    <span className="font-medium text-primary">
                      {format(new Date(data.nextAppointmentDate), 'dd MMM yyyy')}
                    </span>
                  </div>
                )}
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent" />

              {/* Conditions */}
              {patientInfo.medical_conditions && patientInfo.medical_conditions.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1">
                    <Heart className="w-3 h-3 text-scoring-average" />
                    Conditions
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {patientInfo.medical_conditions.map((c, i) => (
                      <Badge key={`mc-${i}`} variant="outline" className="text-xs bg-scoring-average/10 text-scoring-average border-scoring-average/20">
                        {c}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Allergies */}
              {patientInfo.allergies && patientInfo.allergies.length > 0 && (
                <>
                  <div className="h-px bg-gradient-to-r from-transparent via-scoring-poor/20 to-transparent" />
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-scoring-poor" />
                      Allergies
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {patientInfo.allergies.map((a, i) => (
                        <Badge key={`al-${i}`} variant="outline" className="text-xs bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20">
                          <AlertTriangle className="w-3 h-3 mr-1" />
                          {a}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Empty state */}
              {(!patientInfo.medical_conditions || patientInfo.medical_conditions.length === 0) &&
               (!patientInfo.allergies || patientInfo.allergies.length === 0) && (
                <div className="text-center py-3">
                  <Heart className="w-6 h-6 text-muted-foreground/30 mx-auto mb-1.5" />
                  <p className="text-xs text-muted-foreground">No conditions or allergies recorded.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Clinical Templates Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <PatientConsentStatus patientId={patientId} />
        <PatientRecentPrescriptions patientId={patientId} doctorId={doctorId} />
      </div>

      {/* Recent Activity Mini-Timeline */}
      {(data.recentAppointments?.length ?? 0) > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Recent Activity</h3>
          <Card className="border-border rounded-xl">
            <CardContent className="p-4">
              <div className="space-y-3">
                {data.recentAppointments.map((appt, idx) => (
                  <div key={appt.id} className="flex items-center gap-3">
                    <div className={`w-2.5 h-2.5 rounded-full ${getStatusDotColor(appt.status)} flex-shrink-0`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground capitalize truncate">
                        {appt.appointment_type?.replace(/_/g, ' ') || 'Appointment'}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {appt.status?.replace(/_/g, ' ')}
                    </Badge>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDistanceToNow(new Date(appt.appointment_date), { addSuffix: true })}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
};
