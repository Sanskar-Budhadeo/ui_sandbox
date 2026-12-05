import { DermatoscopeHairReport } from '../components/DermatoscopeHairReport';
import { DermatoscopeFacialReport } from '../components/DermatoscopeFacialReport';
import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useDoctorAuth } from '@/shared/hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { SimplifiedDermReport } from '@/components/reports/SimplifiedDermReport';
import { DesktopDermReport } from '../components/DermatoscopeDermReport';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Camera, Share2, Loader2, FileText, Bell, RefreshCw, Download } from 'lucide-react';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { useToast } from '@/hooks/use-toast';
import { DermatoscopeLayout } from '../components/DermatoscopeLayout';
import { useTargetedSkinAnalysis } from '@/hooks/useTargetedSkinAnalysis';
import { ManualReportShareModal } from '@/components/reports/ManualReportShareModal';
import { useClinicWatermarkSettings } from '@/hooks/useClinicWatermarkSettings';
import { WatermarkLayer, buildWatermarkHtml, isWatermarkActiveForScope } from '@/lib/print/watermark';


type ReportType = 'facial' | 'hair' | 'skin';

const tableForType = (reportType: ReportType) =>
  reportType === 'skin'
    ? 'targeted_skin_analysis'
    : reportType === 'facial'
    ? 'comprehensive_facial_analysis'
    : 'comprehensive_hair_analysis';

const analysisTypeAliases: Record<ReportType, string[]> = {
  skin: ['skin', 'targeted_skin', 'targeted'],
  facial: ['facial', 'face', 'comprehensive_facial'],
  hair: ['hair', 'comprehensive_hair'],
};

const matchesReportType = (value: any, reportType: ReportType) => {
  const normalized = String(value ?? '').toLowerCase();
  if (!normalized) return true;
  return analysisTypeAliases[reportType].some((alias) => normalized.includes(alias));
};

const addImage = (list: string[], value: any) => {
  if (typeof value === 'string' && value.trim() && !list.includes(value)) list.push(value);
};

const extractReportImages = (reportType: ReportType, data: any): string[] => {
  const imgs: string[] = [];
  addImage(imgs, data?.image_url);
  addImage(imgs, data?.primary_image_url);
  const imageUrls = data?.image_urls;
  if (Array.isArray(imageUrls)) imageUrls.forEach((src) => addImage(imgs, src));
  if (imageUrls && typeof imageUrls === 'object' && !Array.isArray(imageUrls)) {
    Object.values(imageUrls).forEach((src) => addImage(imgs, src));
  }
  const extra = data?.additional_image_urls || data?.analysis_data?.additional_image_urls;
  if (Array.isArray(extra)) extra.forEach((src) => addImage(imgs, src));

  if (reportType === 'facial') {
    ['forehead_image_url', 'right_cheek_image_url', 'left_cheek_image_url', 'nose_image_url', 'chin_image_url'].forEach((key) =>
      addImage(imgs, data?.[key]),
    );
  }
  if (reportType === 'hair') {
    ['frontal_image_url', 'crown_image_url', 'left_side_image_url', 'right_side_image_url', 'back_image_url', 'macro_image_url'].forEach((key) =>
      addImage(imgs, data?.[key]),
    );
  }
  return imgs;
};

const normalizeUnifiedAnalysisRow = (row: any, reportType: ReportType) => {
  const imgs = Array.isArray(row?.image_urls) ? row.image_urls : [];
  return {
    ...row,
    source_table: 'analysis_results',
    analysis_data: row?.analysis_data ?? {},
    image_url: imgs[0] ?? null,
    additional_image_urls: imgs.slice(1),
    primary_diagnosis: row?.analysis_data?.classification?.primary_prediction ?? row?.analysis_context ?? null,
    primary_diagnosis_confidence: row?.confidence_score ?? null,
    region: row?.analysis_context ?? reportType,
  };
};

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false,
  );
  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return isDesktop;
};

export const DermatoscopeReportPage: React.FC = () => {
  const { type, id } = useParams<{ type: ReportType; id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useDoctorAuth();
  const { toast } = useToast();
  const isDesktop = useIsDesktop();

  const [reportData, setReportData] = useState<any>(null);
  const [patientName, setPatientName] = useState('');
  const [patientInfo, setPatientInfo] = useState<{
    id?: string;
    age?: number | string;
    sex?: string;
    skinType?: string;
  }>({});
  const [doctor, setDoctor] = useState<{
    full_name?: string | null;
    specialization?: string | null;
    medical_license_number?: string | null;
    signature_image_url?: string | null;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [patientIdFinal, setPatientIdFinal] = useState<string | null>(null);
  const [clinicIdFinal, setClinicIdFinal] = useState<string | null>(null);
  const { watermarkSettings, clinicLogoUrl: clinicLogo, clinicName } = useClinicWatermarkSettings(clinicIdFinal);

  const patientId = searchParams.get('patientId');
  const sessionId = searchParams.get('sessionId');
  const appointmentId = searchParams.get('appointmentId');

  useEffect(() => {
    if (id && type) {
      loadReport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, id]);

  const loadReport = async () => {
    if (!id || !type) return;
    setIsLoading(true);
    setError(null);
    setReportData(null);
    setImages([]);
    setPatientName('');
    setPatientInfo({});
    setDoctor(null);
    try {
      const reportType = type as ReportType;
      const table = tableForType(reportType);

      const fetchByAnalysisId = async (analysisId: string) => {
        const { data } = await (supabase as any)
          .from(table)
          .select('*')
          .eq('id', analysisId)
          .maybeSingle();
        return data;
      };

      const fetchLatestForSession = async (sid: string | null) => {
        if (!sid) return null;
        let query = (supabase as any)
          .from(table)
          .select('*')
          .eq('session_id', sid)
          .order('created_at', { ascending: false })
          .limit(1);
        if (patientId) query = query.eq('patient_id', patientId);
        const { data } = await query.maybeSingle();
        return data;
      };

      const fetchUnified = async (filter: 'id' | 'session_id' | 'scan_id', value: string | null) => {
        if (!value) return null;
        const { data } = await (supabase as any)
          .from('analysis_results')
          .select('*')
          .eq(filter, value)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(5);
        const row = (data || []).find((item: any) => matchesReportType(item?.analysis_type, reportType));
        return row ? normalizeUnifiedAnalysisRow(row, reportType) : null;
      };

      let data = await fetchByAnalysisId(id);

      if (!data) {
        const { data: bridgeRows } = await (supabase as any)
          .from('analysis_scans')
          .select('analysis_id, analysis_type, created_at')
          .eq('scan_id', id)
          .in('analysis_type', analysisTypeAliases[reportType])
          .order('created_at', { ascending: false })
          .limit(3);
        const linkedId = bridgeRows?.[0]?.analysis_id;
        if (linkedId) data = await fetchByAnalysisId(linkedId);
      }

      if (!data && reportType === 'skin') {
        const { data: scanLinked } = await (supabase as any)
          .from(table)
          .select('*')
          .eq('scan_id', id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        data = scanLinked;
      }

      if (!data) data = await fetchLatestForSession(sessionId || id);

      if (!data) {
        const possibleAppointmentId = appointmentId || id;
        const { data: appt } = await supabase
          .from('appointments')
          .select('linked_analysis_id, ai_scan_session_id, scan_session_id, patient_id, doctor_id')
          .eq('id', possibleAppointmentId)
          .maybeSingle();

        if ((appt as any)?.linked_analysis_id) data = await fetchByAnalysisId((appt as any).linked_analysis_id);
        if (!data) data = await fetchLatestForSession((appt as any)?.ai_scan_session_id ?? (appt as any)?.scan_session_id ?? null);

        if (!data) {
          const { data: sessions } = await supabase
            .from('patient_scan_sessions')
            .select('id')
            .eq('appointment_id', possibleAppointmentId)
            .order('created_at', { ascending: false })
            .limit(10);
          for (const session of sessions || []) {
            data = await fetchLatestForSession((session as any).id);
            if (data) break;
          }
        }
      }

      if (!data) data = await fetchUnified('id', id) ?? await fetchUnified('scan_id', id) ?? await fetchUnified('session_id', sessionId || id);

      // Hair scans are also saved in the older hair table (patient = user_id).
      if (!data && reportType === 'hair') {
        for (const col of ['id', 'scan_id']) {
          const { data: h } = await (supabase as any).from('hair_analysis').select('*').eq(col, id).limit(1).maybeSingle();
          if (h) { data = { ...h, patient_id: h.patient_id ?? h.user_id }; break; }
        }
      }

      if (!data) throw new Error('Report not found for this scan, session, or appointment.');
      setReportData(data);
      setImages(extractReportImages(reportType, data));

      // Patient details
      const pid = patientId || (data as any)?.patient_id || (data as any)?.user_id;
      setPatientIdFinal(pid || null);
      if (pid) {
        const { data: p } = await supabase
          .from('profiles')
          .select('full_name, age, birth_date, gender, skin_type')
          .eq('id', pid)
          .maybeSingle();
        const prof = p as any;
        if (prof?.full_name) setPatientName(prof.full_name);
        let age: number | undefined = prof?.age ?? undefined;
        if (age == null && prof?.birth_date) {
          const dob = new Date(prof.birth_date);
          age = Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000));
        }
        setPatientInfo({
          id: (prof as any)?.clinic_patient_id || (prof as any)?.patient_code || '—',
          age,
          sex: prof?.gender,
          skinType: prof?.skin_type,
        });
      }

      // Doctor: prefer booked appointment doctor; fall back to analysis.doctor_id
      let doctorUserId: string | undefined = (data as any)?.doctor_id || undefined;
      if (appointmentId) {
        const { data: appt } = await supabase
          .from('appointments')
          .select('doctor_id')
          .eq('id', appointmentId)
          .maybeSingle();
        if ((appt as any)?.doctor_id) doctorUserId = (appt as any).doctor_id;
      }
      if (doctorUserId) {
        const [{ data: dp }, { data: dprof }] = await Promise.all([
          supabase
            .from('doctor_profiles')
            .select('specialization, medical_license_number, signature_image_url, user_id, clinic_id')
            .eq('user_id', doctorUserId)
            .maybeSingle(),
          supabase.from('profiles').select('full_name').eq('id', doctorUserId).maybeSingle(),
        ]);
        if ((dp as any)?.clinic_id) {
          setClinicIdFinal((dp as any).clinic_id);
        }
        setDoctor({
          full_name: (dprof as any)?.full_name ?? null,
          specialization: (dp as any)?.specialization ?? null,
          medical_license_number: (dp as any)?.medical_license_number ?? null,
          signature_image_url: (dp as any)?.signature_image_url ?? null,
        });
      }
    } catch (e) {
      console.error('Error loading report:', e);
      setError('Failed to load report');
      toast({ title: 'Error', description: 'Failed to load report data', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => navigate('/dermatoscope');
  const handleNewScan = () => navigate('/dermatoscope/live');

  const { analyzeTargetedSkin, isAnalyzing } = useTargetedSkinAnalysis();

  const handleRegenerate = async () => {
    if (!reportData || !id) return;
    if (type !== 'skin') {
      toast({
        title: 'Regenerate unavailable',
        description: 'Regeneration is currently supported for skin reports.',
      });
      return;
    }
    const imageUrl = images[0] || reportData.image_url;
    if (!imageUrl) {
      toast({ title: 'No source image', description: 'Cannot regenerate without the original image.', variant: 'destructive' });
      return;
    }
    const doctorId = reportData.doctor_id || user?.id;
    const patientIdFinal = patientId || reportData.patient_id;
    if (!doctorId || !patientIdFinal) {
      toast({ title: 'Missing context', description: 'Doctor or patient reference is missing.', variant: 'destructive' });
      return;
    }
    toast({ title: 'Regenerating report…', description: 'Re-running AI analysis on the same image.' });
    const result = await analyzeTargetedSkin({
      imageUrl,
      region: reportData.region || 'skin lesion',
      patientId: patientIdFinal,
      doctorId,
      sessionId: sessionId || undefined,
      scanId: reportData.scan_id || undefined,
      enhancedMode: true,
    });
    if (result.success && result.analysisId) {
      // Navigate to the newly created analysis so the user sees the fresh report.
      const params = new URLSearchParams();
      if (patientIdFinal) params.set('patientId', patientIdFinal);
      if (sessionId) params.set('sessionId', sessionId);
      if (appointmentId) params.set('appointmentId', appointmentId);
      navigate(`/dermatoscope/report/skin/${result.analysisId}?${params.toString()}`, { replace: true });
      // Force reload of the same route if id already matches
      if (result.analysisId === id) loadReport();
    }
  };

  const [isExporting, setIsExporting] = useState(false);

  const buildPdfHeaderHtml = (variant: 'doctor' | 'patient' = 'doctor') => {
    const clinic = (doctor as any)?.clinic_name || '';
    const doctorLine = doctor?.full_name
      ? `Dr. ${doctor.full_name}${doctor.specialization ? ' · ' + doctor.specialization : ''}${doctor.medical_license_number ? ' · Reg. ' + doctor.medical_license_number : ''}`
      : '';
    const dateStr = new Date(reportData?.created_at || Date.now()).toLocaleString();
    const meta = [
      patientInfo.id ? `ID: ${patientInfo.id}` : null,
      patientInfo.age != null ? `Age: ${patientInfo.age}` : null,
      patientInfo.sex ? `Sex: ${patientInfo.sex}` : null,
      patientInfo.skinType ? `Skin: ${patientInfo.skinType}` : null,
    ].filter(Boolean).join(' · ');
    return `
      <div style="font-family: Inter, system-ui, sans-serif; padding: 18px 20px; border-bottom: 2px solid #10b981; margin-bottom: 12px;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:16px;">
          <div>
            <div style="font-size:18px; font-weight:700; color:#0a0a0a;">Medikno · AI Dermatoscope Report${variant === 'patient' ? ' · Patient Copy' : ''}</div>
            <div style="font-size:12px; color:#555; margin-top:2px;">${type?.toUpperCase()} Analysis · ${dateStr}</div>
          </div>
          <div style="text-align:right; font-size:11px; color:#333;">
            ${clinic ? `<div style="font-weight:600;">${clinic}</div>` : ''}
            ${doctorLine ? `<div>${doctorLine}</div>` : ''}
          </div>
        </div>
        <div style="margin-top:10px; padding:8px 10px; background:#f5f5f5; border-radius:6px;">
          <div style="font-size:14px; font-weight:600; color:#0a0a0a;">${patientName || 'Patient'}</div>
          ${meta ? `<div style="font-size:11px; color:#555; margin-top:2px;">${meta}</div>` : ''}
        </div>
      </div>`;
  };

  const handleDownloadPdf = async (variant: 'doctor' | 'patient' = 'doctor') => {
    const node = (document.getElementById('derm-report-printable')
      || document.getElementById('derm-report-printable-outer')) as HTMLElement | null;

    if (!node) {
      toast({ title: 'Nothing to export', variant: 'destructive' });
      return;
    }
    setIsExporting(true);
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const wrap = document.createElement('div');
      wrap.style.position = 'absolute';
      wrap.style.left = '0';
      wrap.style.top = '0';
      wrap.style.width = '780px';
      wrap.style.background = '#ffffff';
      wrap.style.zIndex = '-1';
      wrap.style.opacity = '0';
      wrap.style.pointerEvents = 'none';
      wrap.innerHTML = buildPdfHeaderHtml(variant);
      const clone = node.cloneNode(true) as HTMLElement;
      clone.style.maxWidth = '100%';
      clone.style.width = '100%';
      clone.style.overflow = 'visible';
      // Patient copy: drop clinical reasoning, differentials and confidence.
      if (variant === 'patient') clone.querySelectorAll('[data-clinical-only]').forEach((el) => el.remove());
      // Remove overflow-hidden that can clip capture
      clone.querySelectorAll<HTMLElement>('*').forEach((el) => {
        const cs = getComputedStyle(el);
        if (cs.overflow === 'hidden' || cs.overflowX === 'hidden' || cs.overflowY === 'hidden') {
          el.style.overflow = 'visible';
        }
      });
      wrap.appendChild(clone);
      if (isWatermarkActiveForScope(watermarkSettings, 'dermatoscope_reports')) {
        const wmHtml = buildWatermarkHtml(watermarkSettings, 'dermatoscope_reports', {
          clinicLogoUrl: clinicLogo,
          clinicName: clinicName,
        });
        const wmDiv = document.createElement('div');
        wmDiv.innerHTML = wmHtml;
        if (wmDiv.firstElementChild) {
          wrap.style.position = 'relative';
          wrap.insertBefore(wmDiv.firstElementChild, wrap.firstChild);
        }
      }
      document.body.appendChild(wrap);

      // Wait for images inside the clone to load (or fail) before rasterizing
      const imgs = Array.from(wrap.querySelectorAll('img'));
      await Promise.all(
        imgs.map(
          (img) =>
            new Promise<void>((resolve) => {
              if (img.complete && img.naturalWidth > 0) return resolve();
              img.crossOrigin = 'anonymous';
              img.onload = () => resolve();
              img.onerror = () => resolve();
              // nudge reload for CORS attribute to take effect
              const src = img.src;
              img.src = '';
              img.src = src;
              // Safety timeout
              setTimeout(() => resolve(), 4000);
            }),
        ),
      );

      const safeName = (patientName || 'patient').replace(/[^\w\-]+/g, '_');
      await html2pdf()
        .set({
          margin: [8, 8, 10, 8],
          filename: `Medikno_${type}_${variant === 'patient' ? 'PatientCopy' : 'DoctorCopy'}_${safeName}.pdf`,
          image: { type: 'jpeg', quality: 0.92 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#ffffff',
            logging: false,
            windowWidth: 780,
          },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['css', 'legacy'] },
        } as any)
        .from(wrap)
        .save();

      document.body.removeChild(wrap);
      toast({ title: 'PDF ready', description: 'Report downloaded.' });
    } catch (e: any) {
      console.error('PDF export failed', e);
      toast({ title: 'PDF export failed', description: e?.message ?? 'Try again', variant: 'destructive' });
    } finally {
      setIsExporting(false);
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${type} report`,
          text: `View ${patientName || 'Patient'}'s ${type} analysis`,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast({ title: 'Link copied' });
      }
    } catch {}
  };


  const headerLeft = (
    <div className="flex items-center gap-2 min-w-0 flex-1">
      <Button aria-label="Go back" variant="ghost" size="icon" onClick={handleBack} className="h-8 w-8 -ml-1 shrink-0">
        <ArrowLeft className="w-4 h-4" />
      </Button>
      <div className="shrink-0">
        <MediKnoLogo size="sm" animated={false} />
      </div>
      {patientName && (
        <>
          <div className="h-5 w-px bg-border shrink-0" />
          <span className="text-sm font-semibold text-foreground truncate min-w-0">
            {patientName}
          </span>
        </>
      )}
    </div>
  );

  const headerRight = (
    <>
      {type === 'skin' && (
        <Button
          variant="ghost"
          size="icon"
          onClick={handleRegenerate}
          disabled={isAnalyzing}
          className="h-8 w-8"
          title="Regenerate report"
        >
          {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
        </Button>
      )}
    </>
  );


  // The A4 desktop report handles its own header/branding. Use the standard
  // dermatoscope layout only for the mobile view.
  const useDesktopLayout =
    isDesktop && type === 'skin' && reportData?.analysis_data?.classification;

  if (useDesktopLayout) {
    return (
      <div className="w-full bg-muted/20">
        <div className="mx-auto max-w-[1180px] px-4 pt-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={handleBack} className="gap-1">
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRegenerate}
              disabled={isAnalyzing}
              className="gap-1"
            >
              {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              Regenerate
            </Button>
            <Button variant="outline" size="sm" disabled={isExporting} onClick={() => handleDownloadPdf('doctor')} className="gap-1">
              <FileText className="w-4 h-4" /> Doctor copy
            </Button>
            <Button variant="outline" size="sm" disabled={isExporting} onClick={() => handleDownloadPdf('patient')} className="gap-1">
              <FileText className="w-4 h-4" /> Patient copy
            </Button>
            {reportData?.id && (
              <ManualReportShareModal
                analysisId={reportData.id}
                analysisType={(type || 'skin') as any}
                patientId={patientIdFinal}
                clinicId={clinicIdFinal}
                patientName={patientName}
                variant="outline"
                size="sm"
                triggerLabel="Send to Patient"
              />
            )}
            <Button size="sm" onClick={handleNewScan} className="gap-1">
              <Camera className="w-4 h-4" /> New Scan
            </Button>
          </div>
        </div>

        <div id="derm-report-printable" data-desktop-derm-report className="relative">
          <WatermarkLayer
            scope="dermatoscope_reports"
            settings={watermarkSettings}
            clinicLogoUrl={clinicLogo}
            clinicName={clinicName}
          />
          <DesktopDermReport
            regionKey={(reportData as any)?.region_key ?? null}
            data={{
              ...(reportData.analysis_data ?? {}),
              id: reportData.id,
              collage_url: reportData.collage_url ?? reportData.analysis_data?.collage_url ?? null,
            }}
            patientName={patientName}
            patientId={patientInfo.id}
            patientAge={patientInfo.age}
            patientSex={patientInfo.sex}
            patientSkinType={patientInfo.skinType}
            bodyLocation={reportData.region}
            deviceId={reportData.device_id || 'MK-DS-01'}
            createdAt={reportData.created_at}
            images={images}
            doctor={doctor}
          />
        </div>

      </div>
    );
  }

  return (
    <DermatoscopeLayout
      title={`${type ? type.charAt(0).toUpperCase() + type.slice(1) : ''} Report`}
      headerLeft={headerLeft}
      headerRight={headerRight}
    >
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : error || !reportData ? (
        <div className="flex-1 flex items-center justify-center p-6 text-center">
          <div>
            <FileText className="w-10 h-10 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground mb-3">{error || 'Report not found'}</p>
            <Button onClick={handleBack} size="sm">Back to Home</Button>
          </div>
        </div>
      ) : (
        <>
          <div id="derm-report-printable-outer">
            {type === 'facial' ? (
              <DermatoscopeFacialReport
                analysis={reportData}
                patientName={patientName}
                createdAt={reportData.created_at}
              />
            ) : type === 'hair' ? (
              <DermatoscopeHairReport
                analysis={reportData}
                patientName={patientName}
                createdAt={reportData.created_at}
                images={images}
              />
            ) : (
            <SimplifiedDermReport
              type={type as ReportType}
              analysis={reportData}
              patientName={patientName}
              createdAt={reportData.created_at}
              images={images}
            />
            )}
          </div>

          <div className="p-3 pb-6 max-w-lg mx-auto w-full space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-11" disabled={isExporting} onClick={() => handleDownloadPdf('doctor')}>
                <FileText className="w-4 h-4 mr-1.5" /> Doctor copy
              </Button>
              <Button variant="outline" className="h-11" disabled={isExporting} onClick={() => handleDownloadPdf('patient')}>
                <FileText className="w-4 h-4 mr-1.5" /> Patient copy
              </Button>
            </div>
            {reportData?.id && (
              <ManualReportShareModal
                analysisId={reportData.id}
                analysisType={(type || 'skin') as any}
                patientId={patientIdFinal}
                clinicId={clinicIdFinal}
                patientName={patientName}
                variant="outline"
                className="w-full h-11"
                triggerLabel="Send Report via WhatsApp"
              />
            )}
            <Button className="w-full h-12" onClick={handleNewScan}>
              <Camera className="w-4 h-4 mr-2" /> New Live Scan
            </Button>
          </div>
        </>
      )}
    </DermatoscopeLayout>
  );
};

export default DermatoscopeReportPage;
