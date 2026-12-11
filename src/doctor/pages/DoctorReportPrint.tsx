import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { safePrint } from '@/lib/print-utils';
import { UnifiedDoctorFacialReport } from '@/components/reports/facial/UnifiedDoctorFacialReport';
import { UnifiedDoctorHairReport } from '@/components/reports/hair/UnifiedDoctorHairReport';
import { TargetedSkinHtmlReport } from '@/components/reports/TargetedSkinHtmlReport';
import { FacialReportPrint } from '@/components/reports/facial/FacialReportPrint';
import { HairReportPrint } from '@/components/reports/hair/HairReportPrint';
import { TargetedSkinReportPrint } from '@/components/reports/skin/TargetedSkinReportPrint';
import { Loader2 } from 'lucide-react';
import '@/components/reports/print-styles.css';
import { getDummyDoctorReportDetail, isDummyDoctorReportId } from '@/doctor/data/dummyDoctorReports';

export default function DoctorReportPrint() {
  const { type, id } = useParams<{ type: string; id: string }>();
  const [searchParams] = useSearchParams();
  const [reportData, setReportData] = useState<any>(null);
  const [patientName, setPatientName] = useState<string>('');
  const [clinicName, setClinicName] = useState<string>('');
  const [clinicLogoUrl, setClinicLogoUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const patientId = searchParams.get('patientId');
  const sessionId = searchParams.get('sessionId');

  useEffect(() => {
    loadReport();
  }, [type, id]);

  useEffect(() => {
    // Auto-trigger print when report is ready with robust print utility
    if (reportData && !isLoading) {
      const run = async () => {
        try {
          document.body.classList.add('printing');
          
          // Wait for fonts/layout
          // @ts-ignore
          if (document.fonts?.ready) await (document as any).fonts.ready;
          
          // Force layout
          window.dispatchEvent(new Event('resize'));
          
          // Scroll through to trigger any in-view renders
          window.scrollTo(0, document.body.scrollHeight);
          await new Promise((r) => setTimeout(r, 250));
          window.scrollTo(0, 0);
          await new Promise((r) => setTimeout(r, 350));
          
          // Set document title for PDF filename
          const reportTypeName = type === 'facial' ? 'Facial' : type === 'hair' ? 'Hair' : 'Targeted Skin';
          const reportTitle = `${reportTypeName} Report - ${patientName || 'Patient'} - ${new Date().toLocaleDateString()}`;
          
          // Trigger print dialog with robust utility (guarantees preview)
          await safePrint({
            documentTitle: reportTitle,
            onAfterPrint: () => {
              setTimeout(() => window.close(), 500);
            },
            onError: (error) => {
              console.error('[PrintWindow] Print error:', error);
              // Still try to close window on error
              setTimeout(() => window.close(), 500);
            }
          });
        } catch (e) {
          console.warn('[PrintWindow] pre-print failed, trying print anyway', e);
          // Fallback to direct print
          await safePrint({
            onAfterPrint: () => {
              setTimeout(() => window.close(), 500);
            }
          });
        }
      };
      run();
    }
  }, [reportData, isLoading, type, patientName]);

  useEffect(() => {
    const handleAfterPrint = () => {
      window.close();
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  // Add printing class on mount for print styles; clean up on unmount
  useEffect(() => {
    document.body.classList.add('printing');
    return () => document.body.classList.remove('printing');
  }, []);

  // Handshake to receive payload from opener via postMessage
  useEffect(() => {
    const targetOrigin = window.location.origin;
    try {
      if ((window as any).opener) {
        console.log('[PrintWindow] Notifying opener that print window is ready');
        (window as any).opener.postMessage({ type: 'PRINT_WINDOW_READY', id, reportType: type }, targetOrigin);
      } else {
        console.log('[PrintWindow] No window.opener present');
      }
    } catch (e) {
      console.warn('[PrintWindow] postMessage to opener failed', e);
    }

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== targetOrigin) return;
      const data: any = (event as any).data;
      if (data?.type === 'PRINT_REPORT_PAYLOAD' && data?.payload) {
        console.log('[PrintWindow] Received payload via postMessage');
        const p = data.payload;
        let normalizedReportData = p.reportData;

        if (type === 'facial') {
          if (normalizedReportData?.unified_analysis_data) {
            const unified = normalizedReportData.unified_analysis_data as any;
            normalizedReportData = {
              ...unified,
              created_at: normalizedReportData.created_at,
              patient_id: normalizedReportData.patient_id,
              id: normalizedReportData.id,
            };
          } else if (normalizedReportData?.clinical_report) {
            const clinical = normalizedReportData.clinical_report as any;
            normalizedReportData = {
              ...clinical,
              created_at: normalizedReportData.created_at,
              patient_id: normalizedReportData.patient_id,
              id: normalizedReportData.id,
            };
          }
        }

        setReportData(normalizedReportData);
        setPatientName(p.patientName || 'Unknown Patient');
        setClinicName(p.clinicName || '');
        setClinicLogoUrl(p.clinicLogoUrl || null);
        setIsLoading(false);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [id, type]);

  const loadReport = async () => {
    if (!type || !id) {
      console.error('[PrintWindow] Missing type or id:', { type, id });
      setIsLoading(false);
      return;
    }

    console.log('[PrintWindow] Loading report:', { type, id });
    console.log('[PrintWindow] Full URL:', window.location.href);
    console.log('[PrintWindow] Search params:', window.location.search);

    if (type && id && isDummyDoctorReportId(id)) {
      const dummy = getDummyDoctorReportDetail(type, id);
      if (dummy) {
        let normalized: any = dummy.record;
        if (type === 'facial' && normalized?.unified_analysis_data) {
          normalized = {
            ...normalized.unified_analysis_data,
            ...normalized,
            created_at: normalized.created_at,
            patient_id: normalized.patient_id,
            id: normalized.id,
          };
        }
        setReportData(normalized);
        setPatientName(dummy.patientName);
        setIsLoading(false);
        return;
      }
    }

    try {
      // First, try to get data from sessionStorage
      const storageKey = searchParams.get('key') || `print-report-${id}`;
      console.log('[PrintWindow] Looking for storage key:', storageKey);
      console.log('[PrintWindow] Key from URL params:', searchParams.get('key'));
      
      const cachedData = sessionStorage.getItem(storageKey);
      console.log('[PrintWindow] SessionStorage check:', !!cachedData);
      
      let parsed = null;
      if (cachedData) {
        console.log('[PrintWindow] Found report data in sessionStorage');
        parsed = JSON.parse(cachedData);
      } else {
        // Try localStorage with TTL check
        const ttlRaw = localStorage.getItem(`${storageKey}:ttl`);
        console.log('[PrintWindow] LocalStorage TTL:', ttlRaw);
        
        const ttl = ttlRaw ? parseInt(ttlRaw, 10) : undefined;
        console.log('[PrintWindow] Parsed TTL:', ttl, 'Current time:', Date.now(), 'Valid:', ttl && Date.now() <= ttl);
        
        if (ttl && Date.now() <= ttl) {
          const localCached = localStorage.getItem(storageKey);
          console.log('[PrintWindow] LocalStorage data exists:', !!localCached);
          
          if (localCached) {
            console.log('[PrintWindow] Found report data in localStorage, size:', localCached.length, 'bytes');
            parsed = JSON.parse(localCached);
          }
        } else if (ttl) {
          console.log('[PrintWindow] LocalStorage payload TTL expired, ignoring');
          localStorage.removeItem(storageKey);
          localStorage.removeItem(`${storageKey}:ttl`);
        } else {
          console.log('[PrintWindow] No TTL found, checking if data exists anyway');
          const localCached = localStorage.getItem(storageKey);
          console.log('[PrintWindow] LocalStorage key check:', storageKey, 'exists:', !!localCached);
          
          // List all localStorage keys for debugging
          console.log('[PrintWindow] All localStorage keys:', Object.keys(localStorage));
        }
      }
      
      if (parsed) {
        let normalizedReportData = parsed.reportData;

        if (type === 'facial') {
          if (normalizedReportData?.unified_analysis_data) {
            const unified = normalizedReportData.unified_analysis_data as any;
            normalizedReportData = {
              ...unified,
              created_at: normalizedReportData.created_at,
              patient_id: normalizedReportData.patient_id,
              id: normalizedReportData.id,
            };
          } else if (normalizedReportData?.clinical_report) {
            const clinical = normalizedReportData.clinical_report as any;
            normalizedReportData = {
              ...clinical,
              created_at: normalizedReportData.created_at,
              patient_id: normalizedReportData.patient_id,
              id: normalizedReportData.id,
            };
          }
        }

        setReportData(normalizedReportData);
        setPatientName(parsed.patientName || 'Unknown Patient');
        setClinicName(parsed.clinicName || '');
        setClinicLogoUrl(parsed.clinicLogoUrl || null);
        
        // Cleanup both storages
        sessionStorage.removeItem(storageKey);
        localStorage.removeItem(storageKey);
        localStorage.removeItem(`${storageKey}:ttl`);
        
        setIsLoading(false);
        return;
      }
      
      // Fallback: If no sessionStorage data, query database
      console.log('No sessionStorage data, querying database...');
      
      let data = null;

      if (type === 'facial') {
        console.log('Fetching facial analysis...');
        const { data: facialData, error } = await supabase
          .from('comprehensive_facial_analysis')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        
        console.log('Facial query result:', { facialData, error });
        if (error) throw error;
        
        // Prefer unified_analysis_data when present (V3 and future variants)
        if (facialData?.unified_analysis_data) {
          console.log('Using unified_analysis_data for facial report');
          const unifiedData = facialData.unified_analysis_data as any;
          data = {
            ...unifiedData,
            created_at: facialData.created_at,
            patient_id: facialData.patient_id,
            id: facialData.id,
          };
        } else {
          data = facialData;
        }
      } else if (type === 'hair') {
        console.log('Fetching hair analysis...');
        const { data: hairData, error } = await supabase
          .from('comprehensive_hair_analysis')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        
        console.log('Hair query result:', { hairData, error });
        if (error) throw error;
        data = hairData;
      } else if (type === 'skin') {
        console.log('Fetching skin analysis...');
        const { data: skinData, error } = await supabase
          .from('targeted_skin_analysis')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        
        console.log('Skin query result:', { skinData, error });
        if (error) throw error;
        data = skinData;
      }

      if (!data) {
        console.error('No data returned from query');
        throw new Error('Report not found');
      }

      console.log('Report loaded successfully from database:', data);
      setReportData(data);

      // Load patient name and doctor clinic branding
      if (patientId || data.patient_id) {
        const pid = patientId || data.patient_id;
        console.log('Fetching patient name for:', pid);
        const { data: patientData, error: patientError } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', pid)
          .maybeSingle();
        
        console.log('Patient query result:', { patientData, patientError });
        if (patientError) console.error('Error loading patient:', patientError);
        
        setPatientName(patientData?.full_name || 'Unknown Patient');

        // Determine doctor id from session/analysis instead of current auth user
        let doctorId: string | null = null;

        if ((data as any).session_id) {
          const sessionId = (data as any).session_id as string;
          console.log('[PrintWindow] Fetching doctor from patient_scan_sessions for session:', sessionId);
          const { data: sessionRow, error: sessionError } = await supabase
            .from('patient_scan_sessions')
            .select('doctor_id')
            .eq('id', sessionId)
            .maybeSingle();

          if (sessionError) {
            console.error('[PrintWindow] Error fetching patient_scan_sessions:', sessionError);
          } else {
            doctorId = sessionRow?.doctor_id ?? null;
            console.log('[PrintWindow] Session doctor_id:', doctorId);
          }
        }

        // Fallback: use doctor_id column on analysis data when available
        if (!doctorId && (data as any).doctor_id) {
          doctorId = (data as any).doctor_id as string;
          console.log('[PrintWindow] Using doctor_id from analysis row:', doctorId);
        }

        // Last fallback: current authenticated user (for legacy flows)
        if (!doctorId) {
          const { data: { user } } = await supabase.auth.getUser();
          doctorId = user?.id ?? null;
          console.log('[PrintWindow] Falling back to auth user as doctor_id:', doctorId);
        }
        
        if (doctorId) {
          console.log('[PrintWindow] Fetching clinic info for doctor:', doctorId);
          const { data: doctorData, error: doctorError } = await supabase
            .from('doctor_profiles')
            .select('clinic_name, clinic_logo_url')
            .eq('user_id', doctorId)
            .maybeSingle();
          
          if (doctorError) {
            console.error('[PrintWindow] Error fetching clinic info:', doctorError);
          } else if (doctorData) {
            console.log('[PrintWindow] Clinic branding loaded:', {
              clinicName: doctorData.clinic_name,
              clinicLogoUrl: doctorData.clinic_logo_url,
              hasLogo: !!doctorData.clinic_logo_url
            });
            const fetchedClinicName = doctorData.clinic_name || '';
            const fetchedClinicLogoUrl = doctorData.clinic_logo_url || null;
            
            setClinicName(fetchedClinicName);
            setClinicLogoUrl(fetchedClinicLogoUrl);
            
            console.log('[PrintWindow] State updated with clinic info:', {
              clinicName: fetchedClinicName,
              clinicLogoUrl: fetchedClinicLogoUrl
            });
          } else {
            console.log('[PrintWindow] No doctor profile found for doctor_id:', doctorId);
          }
        }
      }

      setIsLoading(false);
    } catch (error) {
      console.error('Error loading report:', error);
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[350px] py-12 bg-white">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading report for printing...</p>
        </div>
      </div>
    );
  }

  if (!reportData) {
    return (
      <div className="flex items-center justify-center min-h-[350px] py-12 bg-white">
        <div className="text-center space-y-4">
          <p className="text-destructive font-semibold">Report not found</p>
          <p className="text-sm text-muted-foreground">
            Please try printing again from the main report view.
          </p>
        </div>
      </div>
    );
  }

  // Default to print mode unless explicitly set to 'false'
  const isPrintModeParam = searchParams.get('print');
  const isPrintMode = isPrintModeParam !== 'false';

  return (
    <div className="report-content w-full bg-white">
      {isPrintMode ? (
        // Print-optimized versions
        <>
          {type === 'facial' && (
            <FacialReportPrint
              data={reportData}
              patientName={patientName}
              clinicName={clinicName}
              clinicLogoUrl={clinicLogoUrl}
              created_at={reportData.created_at}
            />
          )}
          {type === 'hair' && (() => {
            console.log('[HairReportPrint] Props being passed:', {
              patientName,
              clinicName,
              clinicLogoUrl,
              hasAnalysis: !!reportData
            });
            return (
              <HairReportPrint
                analysis={reportData}
                patientName={patientName}
                clinicName={clinicName}
                clinicLogoUrl={clinicLogoUrl}
              />
            );
          })()}
          {type === 'skin' && (
            <TargetedSkinReportPrint
              analysisData={reportData}
              patientName={patientName}
              clinicName={clinicName}
              clinicLogoUrl={clinicLogoUrl}
            />
          )}
        </>
      ) : (
        // Full report versions
        <div className="p-8">
          {type === 'facial' && (
            <UnifiedDoctorFacialReport
              analysis={reportData}
              patientName={patientName}
              mode="full"
              showClinicalActions={false}
            />
          )}
          {type === 'hair' && (
            <UnifiedDoctorHairReport
              analysis={reportData}
              patientName={patientName}
              clinicName={clinicName}
              clinicLogoUrl={clinicLogoUrl}
              mode="full"
              showClinicalActions={false}
            />
          )}
          {type === 'skin' && reportData.html_report && (
            <TargetedSkinHtmlReport
              htmlReport={reportData.html_report}
              patientName={patientName}
              analysisData={reportData}
              clinicLogoUrl={clinicLogoUrl}
              clinicName={clinicName}
            />
          )}
        </div>
      )}
    </div>
  );
}
