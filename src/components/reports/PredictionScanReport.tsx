import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Download, Loader2, Sparkles, AlertCircle, RefreshCcw } from 'lucide-react';
import { PrintLetterhead } from '@/components/reports/print/PrintLetterhead';
import { generatePredictionReportPdf } from '@/lib/reports/generatePredictionReportPdf';
import { toast } from 'sonner';

interface Scan {
  id: string;
  patient_id: string;
  status: string;
  original_image_url: string | null;
  collage_url: string | null;
  notes: string | null;
  error_message: string | null;
  created_at: string;
  prediction_procedures: {
    name: string;
    description: string;
    body_area: string | null;
    category: string;
    week_timeline: number[];
  };
}

interface WeekImage {
  id: string;
  week_number: number;
  image_url: string;
}

export const PredictionScanReport: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [scan, setScan] = useState<Scan | null>(null);
  const [images, setImages] = useState<WeekImage[]>([]);
  const [patient, setPatient] = useState<any>(null);
  const [clinic, setClinic] = useState<any>(null);
  const [downloading, setDownloading] = useState(false);

  const load = async () => {
    if (!id) return;
    const { data: s } = await supabase
      .from('prediction_scans')
      .select('*, prediction_procedures(name, description, body_area, category, week_timeline)')
      .eq('id', id)
      .single();
    if (s) {
      setScan(s as unknown as Scan);
      const { data: p } = await supabase.from('profiles').select('full_name, phone, birth_date, gender').eq('id', (s as any).patient_id).maybeSingle();
      setPatient(p);
      if ((s as any).clinic_id) {
        const { data: c } = await supabase.from('clinics').select('name:clinic_name, logo_url:clinic_logo_url').eq('id', (s as any).clinic_id).maybeSingle();
        setClinic(c);
      }
    }
    const { data: imgs } = await supabase
      .from('prediction_scan_images')
      .select('id, week_number, image_url')
      .eq('scan_id', id)
      .order('week_number');
    setImages((imgs || []) as WeekImage[]);
  };

  useEffect(() => { load(); }, [id]);

  // Poll while processing
  useEffect(() => {
    if (!scan || scan.status === 'completed' || scan.status === 'failed') return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [scan?.status]);

  const retry = async () => {
    if (!scan) return;
    await supabase.from('prediction_scans').update({ status: 'processing', error_message: null }).eq('id', scan.id);
    supabase.functions.invoke('generate-prediction-collage', { body: { scan_id: scan.id } }).catch(console.error);
    toast.info('Retrying prediction…');
    load();
  };

  const downloadPdf = async () => {
    if (!scan) return;
    setDownloading(true);
    try {
      const msg = await generatePredictionReportPdf({ scan, images, patient, clinic });
      if (msg) toast.success(msg.title, { description: msg.description });
    } catch (e: any) {
      toast.error(e.message || 'PDF failed');
    } finally {
      setDownloading(false);
    }
  };

  if (!scan) {
    return <div className="p-8 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></div>;
  }

  const isProcessing = scan.status === 'pending' || scan.status === 'processing';
  const isFailed = scan.status === 'failed';

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto p-4 space-y-4 print:p-0 print:max-w-none">
        {/* Toolbar (hidden in print) */}
        <div className="flex items-center justify-between print:hidden">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
          <div className="flex gap-2">
            {isFailed && (
              <Button variant="outline" size="sm" onClick={retry}>
                <RefreshCcw className="w-4 h-4 mr-2" /> Retry
              </Button>
            )}
            <Button size="sm" onClick={downloadPdf} disabled={downloading || isProcessing}>
              {downloading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
              Download PDF
            </Button>
          </div>
        </div>

        <div id="prediction-report" className="bg-white text-black print:bg-white">
          <PrintLetterhead
            clinicName={clinic?.name}
            clinicLogoUrl={clinic?.logo_url}
            patientName={patient?.full_name}
            reportDate={new Date(scan.created_at).toLocaleDateString()}
            reportType="Prediction Scan Report"
          />

          {/* Patient */}
          <div className="grid grid-cols-2 gap-4 mb-4 text-xs">
            <div>
              <p><span className="font-semibold">Patient:</span> {patient?.full_name || '—'}</p>
              {patient?.phone && <p><span className="font-semibold">Phone:</span> {patient.phone}</p>}
              {patient?.gender && <p><span className="font-semibold">Gender:</span> {patient.gender}</p>}
            </div>
            <div className="text-right">
              <p><span className="font-semibold">Report Date:</span> {new Date(scan.created_at).toLocaleDateString()}</p>
            </div>
          </div>

          {/* Procedure */}
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-primary" />
              <h2 className="text-lg font-bold">{scan.prediction_procedures.name}</h2>
              <Badge variant="outline" className="text-[10px]">
                {scan.prediction_procedures.category.replace('_', ' & ')}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">{scan.prediction_procedures.description}</p>
            {scan.notes && (
              <p className="text-xs mt-2"><span className="font-semibold">Notes:</span> {scan.notes}</p>
            )}
          </div>

          {/* Status / Content */}
          {isProcessing && (
            <Card className="mb-4">
              <CardContent className="p-8 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-primary" />
                <p className="font-medium">Generating AI predictions…</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Rendering {scan.prediction_procedures.week_timeline.length} week-wise images. This can take up to a minute.
                </p>
              </CardContent>
            </Card>
          )}

          {isFailed && (
            <Card className="mb-4 border-scoring-critical">
              <CardContent className="p-6 text-center">
                <AlertCircle className="w-8 h-8 mx-auto mb-2 text-scoring-critical" />
                <p className="font-medium text-scoring-critical">Prediction failed</p>
                <p className="text-xs text-muted-foreground mt-1">{scan.error_message}</p>
              </CardContent>
            </Card>
          )}

          {/* Original + Week images grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 print:grid-cols-3">
            {scan.original_image_url && (
              <div>
                <div className="aspect-square bg-muted rounded-lg overflow-hidden border border-border">
                  <img src={scan.original_image_url} alt="Original" className="w-full h-full object-cover" crossOrigin="anonymous" />
                </div>
                <p className="text-xs font-semibold text-center mt-1">Baseline (Today)</p>
              </div>
            )}
            {images.map((img) => (
              <div key={img.id}>
                <div className="aspect-square bg-muted rounded-lg overflow-hidden border border-border">
                  <img src={img.image_url} alt={`Week ${img.week_number}`} className="w-full h-full object-cover" crossOrigin="anonymous" />
                </div>
                <p className="text-xs font-semibold text-center mt-1">Week {img.week_number}</p>
              </div>
            ))}
          </div>

          {/* Disclaimer */}
          <div className="mt-6 border-t border-border pt-3">
            <p className="text-[10px] text-muted-foreground italic text-center">
              AI-generated visualization for illustrative purposes only. Actual clinical outcomes may vary based on individual response, adherence to
              aftercare, and other medical factors. Not a substitute for professional medical advice.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PredictionScanReport;
