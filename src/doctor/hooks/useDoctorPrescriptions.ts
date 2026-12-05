import { useState, useCallback, useRef, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';

export interface PrescriptionWithPatient {
  id: string;
  treatment_plan_id: string;
  doctor_id: string;
  patient_id: string;
  session_id?: string;
  prescription_html: string;
  prescription_metadata: any;
  prescription_number: string;
  validity_date: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  patient?: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
  };
}

export interface PrescriptionFilters {
  patientSearch?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: 'active' | 'inactive' | 'all';
  prescriptionNumber?: string;
  treatmentType?: string;
}

export const useDoctorPrescriptions = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [prescriptions, setPrescriptions] = useState<PrescriptionWithPatient[]>([]);
  const { toast } = useToast();
  const { user } = useDoctorAuth();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const scope = `${user?.id || ''}:${clinicId || ''}`;
  const currentScope = useRef(scope);
  currentScope.current = scope;
  useEffect(() => {
    latestReq.current += 1;
    setPrescriptions([]);
    setIsLoading(false);
  }, [scope]);

  // Debug authentication state
  const ensureAuthentication = useCallback(async () => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      console.log('Current session:', session?.user?.id);
      
      if (!session || error) {
        console.error('Authentication error:', error);
        await supabase.auth.refreshSession();
      }
      
      return session?.user?.id;
    } catch (error) {
      console.error('Session check failed:', error);
      return null;
    }
  }, []);

  const latestReq = useRef(0);
  const fetchDoctorPrescriptions = useCallback(async (filters: PrescriptionFilters = {}) => {
    const reqId = ++latestReq.current;
    if (!user?.id || !clinicId) {
      setPrescriptions([]);
      setIsLoading(false);
      return [];
    }

    try {
      setIsLoading(true);
      
      // Ensure authentication before querying
      const authUserId = await ensureAuthentication();
      console.log('Auth user ID:', authUserId, 'Hook user ID:', user.id);
      
      if (!authUserId) {
        throw new Error('Authentication required');
      }
      
      let query = supabase
        .from('prescriptions')
        .select('*')
        .eq('doctor_id', user.id).eq('clinic_id', clinicId);

      // Apply filters
      if (filters.status && filters.status !== 'all') {
        query = query.eq('is_active', filters.status === 'active');
      }

      if (filters.prescriptionNumber) {
        query = query.ilike('prescription_number', `%${filters.prescriptionNumber}%`);
      }

      if (filters.dateFrom) {
        query = query.gte('created_at', filters.dateFrom);
      }

      if (filters.dateTo) {
        query = query.lte('created_at', filters.dateTo);
      }

      if (filters.treatmentType) {
        query = query.contains('prescription_metadata', { treatment_type: filters.treatmentType });
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;

      const prescriptionsWithPatients = data || [];

      // Fetch patient details for each prescription
      const enrichedPrescriptions: PrescriptionWithPatient[] = [];
      
      if (prescriptionsWithPatients.length > 0) {
        const patientIds = [...new Set(prescriptionsWithPatients.map(p => p.patient_id))];
        const { data: patients, error: patientsError } = await supabase
          .from('profiles')
          .select('id, full_name, email, phone')
          .in('id', patientIds);

        if (!patientsError && patients) {
          prescriptionsWithPatients.forEach(prescription => {
            const patient = patients.find(p => p.id === prescription.patient_id);
            enrichedPrescriptions.push({
              ...prescription,
              patient: patient || undefined
            });
          });
        } else {
          // If patient fetch fails, add prescriptions without patient data
          prescriptionsWithPatients.forEach(prescription => {
            enrichedPrescriptions.push({
              ...prescription,
              patient: undefined
            });
          });
        }
      }

      let filteredData = enrichedPrescriptions;

      // Apply patient search filter
      if (filters.patientSearch) {
        const searchTerm = filters.patientSearch.trim().toLowerCase();
        const digits = searchTerm.replace(/\D/g, '');
        filteredData = filteredData.filter(prescription => {
          const p = prescription.patient;
          if (!p) return false;
          return (p.full_name || '').toLowerCase().includes(searchTerm) ||
            (p.email || '').toLowerCase().includes(searchTerm) ||
            (digits.length >= 3 && (p.phone || '').replace(/\D/g, '').includes(digits));
        });
      }

      if (reqId !== latestReq.current || currentScope.current !== scope) return [];
      setPrescriptions(filteredData);
      return filteredData;
    } catch (error) {
      if (reqId !== latestReq.current || currentScope.current !== scope) return [];
      console.error('Error fetching doctor prescriptions:', error);
      toast({
        title: "Error",
        description: "Failed to fetch prescriptions.",
        variant: "destructive",
      });
      return [];
    } finally {
      if (reqId === latestReq.current && currentScope.current === scope) setIsLoading(false);
    }
  }, [user?.id, clinicId, scope, toast, ensureAuthentication]);

  const getPrescriptionStats = useCallback(async () => {
    if (!user?.id || !clinicId) return { total: 0, thisMonth: 0, active: 0 };

    try {
      // Ensure authentication before querying
      const authUserId = await ensureAuthentication();
      console.log('Stats - Auth user ID:', authUserId, 'Hook user ID:', user.id);
      
      if (!authUserId) {
        console.error('Stats query - Authentication required');
        return { total: 0, thisMonth: 0, active: 0 };
      }

      const { data, error } = await supabase
        .from('prescriptions')
        .select('id, created_at, is_active')
        .eq('doctor_id', user.id).eq('clinic_id', clinicId);

      if (error) throw error;

      const now = new Date();
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      const stats = {
        total: data?.length || 0,
        thisMonth: data?.filter(p => new Date(p.created_at) >= thisMonth).length || 0,
        active: data?.filter(p => p.is_active).length || 0
      };

      return currentScope.current === scope ? stats : { total: 0, thisMonth: 0, active: 0 };
    } catch (error) {
      console.error('Error fetching prescription stats:', error);
      return { total: 0, thisMonth: 0, active: 0 };
    }
  }, [user?.id, clinicId, scope, ensureAuthentication]);

  const exportPrescriptions = useCallback(async (filters: PrescriptionFilters = {}) => {
    const prescriptionsToExport = await fetchDoctorPrescriptions(filters);
    
    // Convert to CSV format
    const headers = ['Prescription Number', 'Patient Name', 'Patient Email', 'Created Date', 'Status', 'Validity Date'];
    const csvData = prescriptionsToExport.map(p => [
      p.prescription_number,
      p.patient?.full_name || 'N/A',
      p.patient?.email || 'N/A',
      new Date(p.created_at).toLocaleDateString(),
      p.is_active ? 'Active' : 'Inactive',
      new Date(p.validity_date).toLocaleDateString()
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(field => `"${field}"`).join(','))
      .join('\n');

    // Download CSV
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `prescriptions_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Success",
      description: "Prescriptions exported successfully.",
    });
  }, [fetchDoctorPrescriptions, toast]);

  return {
    isLoading,
    prescriptions,
    fetchDoctorPrescriptions,
    getPrescriptionStats,
    exportPrescriptions
  };
};