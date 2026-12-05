import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { MultiAngleComparisonGrid } from '@/doctor/components/photography/MultiAngleComparisonGrid';
import { PhotoAnnotationTool } from '@/doctor/components/photography/PhotoAnnotationTool';
import { useToast } from '@/hooks/use-toast';
import { 
  ArrowLeft, 
  Camera, 
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Download,
  ZoomIn,
  Pencil
} from 'lucide-react';
import { format } from 'date-fns';

interface PhotoSession {
  id: string;
  created_at: string;
  session_type: string;
  images: Record<string, string | undefined>;
}

export const ProgressPhotos = () => {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [patient, setPatient] = useState<{ full_name: string } | null>(null);
  const [sessions, setSessions] = useState<PhotoSession[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [compareIndex, setCompareIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'single' | 'compare'>('single');
  const [annotatingPhoto, setAnnotatingPhoto] = useState<{ url: string; key: string } | null>(null);

  useEffect(() => {
    if (patientId) {
      fetchPhotoData();
    }
  }, [patientId]);

  const fetchPhotoData = async () => {
    setIsLoading(true);
    try {
      const { data: patientData } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', patientId)
        .single();
      
      setPatient(patientData);

      const { data: facialData } = await supabase
        .from('comprehensive_facial_analysis')
        .select('id, created_at, primary_image_url, forehead_image_url, left_cheek_image_url, right_cheek_image_url, chin_image_url')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });

      const { data: hairData } = await supabase
        .from('comprehensive_hair_analysis')
        .select('id, created_at, frontal_image_url, crown_image_url, left_side_image_url, right_side_image_url')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });

      const allSessions: PhotoSession[] = [];

      (facialData || []).forEach(f => {
        allSessions.push({
          id: f.id,
          created_at: f.created_at || '',
          session_type: 'facial',
          images: {
            primary: f.primary_image_url || undefined,
            forehead: f.forehead_image_url || undefined,
            left_cheek: f.left_cheek_image_url || undefined,
            right_cheek: f.right_cheek_image_url || undefined,
            chin: f.chin_image_url || undefined,
          }
        });
      });

      (hairData || []).forEach(h => {
        allSessions.push({
          id: h.id,
          created_at: h.created_at || '',
          session_type: 'hair',
          images: {
            frontal: h.frontal_image_url || undefined,
            crown: h.crown_image_url || undefined,
            left_cheek: h.left_side_image_url || undefined,
            right_cheek: h.right_side_image_url || undefined,
          }
        });
      });

      allSessions.sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setSessions(allSessions);
    } catch (error) {
      console.error('Error fetching photo data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const currentSession = sessions[selectedIndex];
  const compareSession = compareIndex !== null ? sessions[compareIndex] : null;

  const getSessionImages = (session: PhotoSession | null) => {
    if (!session) return [];
    return Object.entries(session.images)
      .filter(([_, url]) => url)
      .map(([key, url]) => ({ key, url: url as string }));
  };

  const handleAnnotationSave = async (blob: Blob) => {
    if (!annotatingPhoto || !patientId) return;
    try {
      const fileName = `annotated_${patientId}_${annotatingPhoto.key}_${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from('patient-photos')
        .upload(fileName, blob);
      
      if (uploadError) throw uploadError;

      const { data: urlData } = await supabase.storage
        .from('patient-photos')
        .createSignedUrl(fileName, 60 * 60 * 24 * 365);

      toast({
        title: "Annotation Saved",
        description: `Annotated image saved: ${(urlData?.signedUrl ?? fileName).split('?')[0].split('/').pop()}`,
      });
    } catch (err) {
      console.error('Error saving annotation:', err);
      toast({ title: "Save Failed", description: "Could not save annotated image.", variant: "destructive" });
    }
    setAnnotatingPhoto(null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="sr-only">
              <Camera className="h-6 w-6" />
              Progress Photos
            </h1>
            <p className="text-muted-foreground">{patient?.full_name || 'Patient'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={viewMode === 'single' ? 'default' : 'outline'}
            size="sm"
            onClick={() => { setViewMode('single'); setCompareIndex(null); }}
          >
            Single View
          </Button>
          <Button
            variant={viewMode === 'compare' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('compare')}
            disabled={sessions.length < 2}
          >
            Compare
          </Button>
        </div>
      </div>

      {sessions.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Camera className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-lg font-medium">No Photos Yet</p>
            <p className="text-muted-foreground">Photos from analysis sessions will appear here</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Session Navigator */}
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <Button
                  variant="outline"
                  size="icon"
                  disabled={selectedIndex >= sessions.length - 1}
                  onClick={() => setSelectedIndex(prev => prev + 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="text-center">
                  <p className="font-medium">
                    {currentSession && format(new Date(currentSession.created_at), 'MMMM d, yyyy')}
                  </p>
                  <Badge variant="secondary" className="mt-1 capitalize">
                    {currentSession?.session_type} Analysis
                  </Badge>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  disabled={selectedIndex <= 0}
                  onClick={() => setSelectedIndex(prev => prev - 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {viewMode === 'compare' && (
            <Card>
              <CardContent className="py-4">
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium">Compare with:</span>
                  <Select
                    value={compareIndex?.toString() || ''}
                    onValueChange={(val) => setCompareIndex(parseInt(val))}
                  >
                    <SelectTrigger className="w-[200px]">
                      <SelectValue placeholder="Select session" />
                    </SelectTrigger>
                    <SelectContent>
                      {sessions.map((session, idx) => (
                        idx !== selectedIndex && (
                          <SelectItem key={session.id} value={idx.toString()}>
                            {format(new Date(session.created_at), 'MMM d, yyyy')} - {session.session_type}
                          </SelectItem>
                        )
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Multi-angle comparison grid when in compare mode with a selected session */}
          {viewMode === 'compare' && compareSession ? (
            <MultiAngleComparisonGrid
              baselineSession={currentSession}
              followUpSession={compareSession}
            />
          ) : (
            /* Single session photo grid */
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  {currentSession && format(new Date(currentSession.created_at), 'MMM d, yyyy')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {getSessionImages(currentSession).map(({ key, url }) => (
                    <div key={key} className="relative group">
                      <img
                        src={url}
                        alt={key}
                        className="w-full aspect-square object-cover rounded-lg border border-border"
                      />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
                        <Button size="icon" variant="secondary" onClick={() => setAnnotatingPhoto({ url, key })}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="secondary">
                          <ZoomIn className="h-4 w-4" />
                        </Button>
                        <Button aria-label="Download" size="icon" variant="secondary" asChild>
                          <a href={url} download target="_blank" rel="noopener noreferrer">
                            <Download className="h-4 w-4" />
                          </a>
                        </Button>
                      </div>
                      <p className="text-center text-sm text-muted-foreground mt-2 capitalize">
                        {key.replace('_', ' ')}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Timeline */}
          <Card>
            <CardHeader>
              <CardTitle>Photo Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {sessions.map((session, idx) => (
                  <button
                    key={session.id}
                    onClick={() => setSelectedIndex(idx)}
                    className={`flex-shrink-0 p-3 rounded-lg border transition-colors ${
                      idx === selectedIndex 
                        ? 'border-primary bg-primary/10' 
                        : idx === compareIndex
                        ? 'border-scoring-average bg-scoring-average/10'
                        : 'hover:bg-muted'
                    }`}
                  >
                    <p className="text-sm font-medium">
                      {format(new Date(session.created_at), 'MMM d')}
                    </p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {session.session_type}
                    </p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Annotation Dialog */}
      <Dialog open={!!annotatingPhoto} onOpenChange={() => setAnnotatingPhoto(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Annotate Photo</DialogTitle>
          </DialogHeader>
          {annotatingPhoto && (
            <PhotoAnnotationTool
              imageUrl={annotatingPhoto.url}
              onSave={handleAnnotationSave}
              onCancel={() => setAnnotatingPhoto(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
