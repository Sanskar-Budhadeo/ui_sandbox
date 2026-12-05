import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useGPAuth } from '../hooks/useGPAuth';
import { supabase } from '@/integrations/supabase/client';
import { TargetedSkinHtmlReport } from '@/components/reports/TargetedSkinHtmlReport';
import { UnifiedDoctorFacialReport } from '@/components/reports/facial';
import { UnifiedDoctorHairReport } from '@/components/reports/hair';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Camera, Share2, Loader2, Forward } from 'lucide-react';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { useToast } from '@/hooks/use-toast';

export const GPReportPage: React.FC = () => {
  const { type, id } = useParams<{ type: string; id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useGPAuth();
  const { toast } = useToast();
  
  const [reportData, setReportData] = useState<any>(null);
  const [patientName, setPatientName] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const patientId = searchParams.get('patientId');
  const sessionId = searchParams.get('sessionId');

  useEffect(() => {
    if (id && type) loadReport();
  }, [type, id]);

  const loadReport = async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    
    try {
      if (type === 'skin') {
        const { data, error: e } = await supabase.from('targeted_skin_analysis').select('*').eq('id', id).single();
        if (e) throw e;
        setReportData(data);
      } else if (type === 'facial') {
        const { data, error: e } = await supabase.from('comprehensive_facial_analysis').select('*').eq('id', id).single();
        if (e) throw e;
        setReportData(data);
      } else if (type === 'hair') {
        const { data, error: e } = await supabase.from('comprehensive_hair_analysis').select('*').eq('id', id).single();
        if (e) throw e;
        setReportData(data);
      }
      
      if (patientId) {
        const { data: p } = await supabase.from('profiles').select('full_name').eq('id', patientId).single();
        if (p?.full_name) setPatientName(p.full_name);
      }
    } catch (err) {
      console.error('Error loading report:', err);
      setError('Failed to load report');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => navigate('/gp');
  const handleNewScan = () => navigate('/gp');
  const handleRefer = () => {
    if (patientId) {
      navigate(`/gp/refer/${patientId}?reportType=${type}&reportId=${id}`);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[350px] bg-background flex items-center justify-center py-12">
        <div className="text-center">
          <Loader2 className="animate-spin h-12 w-12 text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading report...</p>
        </div>
      </div>
    );
  }

  if (error || !reportData) {
    return (
      <div className="min-h-[350px] bg-background flex items-center justify-center py-12 p-4">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">{error || 'Report not found'}</p>
          <Button onClick={handleBack}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-background flex flex-col pb-16">
      {/* Header */}
      <div className="sticky top-0 z-nav bg-card border-b border-border px-3 py-2 safe-area-top">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={handleBack} className="px-2">
            <ArrowLeft className="w-4 h-4 mr-1" />
            <span className="hidden sm:inline">Back</span>
          </Button>
          <MediKnoLogo size="xs" animated={false} />
          <Button variant="outline" size="sm" onClick={handleNewScan} className="px-2">
            <Camera className="w-4 h-4 mr-1" />
            <span className="hidden sm:inline">New</span>
          </Button>
        </div>
      </div>

      {/* Report Content */}
      <div className="flex-1 overflow-y-auto">
        {type === 'skin' && (
          <TargetedSkinHtmlReport
            htmlReport={reportData.html_report || ''}
            patientName={patientName}
            analysisData={reportData}
            doctorId={user?.id}
            patientId={patientId || undefined}
            sessionId={sessionId || undefined}
          />
        )}
        {type === 'facial' && reportData && (
          <UnifiedDoctorFacialReport
            analysis={reportData}
            patientName={patientName}
            mode="embedded"
            showClinicalActions={false}
          />
        )}
        {type === 'hair' && reportData && (
          <UnifiedDoctorHairReport
            analysis={reportData}
            patientName={patientName}
            mode="embedded"
            showClinicalActions={false}
          />
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="sticky bottom-0 bg-card border-t border-border p-3 safe-area-bottom">
        <div className="flex gap-3 max-w-lg mx-auto">
          <Button variant="outline" className="flex-1" onClick={handleNewScan}>
            <Camera className="w-4 h-4 mr-2" />
            New Scan
          </Button>
          <Button className="flex-1" onClick={handleRefer}>
            <Forward className="w-4 h-4 mr-2" />
            Refer Patient
          </Button>
        </div>
      </div>
    </div>
  );
};

export default GPReportPage;
