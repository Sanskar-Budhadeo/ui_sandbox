import { useClinic } from '@/hooks/useClinic';
import { useState, useEffect, useRef as ReactScopeRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { 
  ArrowLeft, 
  History, 
  Calendar, 
  Pill, 
  FileText, 
  Activity,
  Loader2,
  TrendingUp
} from 'lucide-react';
import { format } from 'date-fns';

interface Treatment {
  id: string;
  created_at: string;
  treatment_name: string;
  status: string;
  notes?: string;
}

interface CaseSheet {
  id: string;
  created_at: string;
  chief_complaint: string;
  primary_diagnosis: string;
  status: string;
}

interface Prescription {
  id: string;
  created_at: string;
  prescription_number: string;
  status: string;
  medications: unknown[];
}

export const TreatmentHistory = () => {
  const { patientId } = useParams();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const scopeRef = ReactScopeRef(`${clinicId}:${patientId}`);
  scopeRef.current = `${clinicId}:${patientId}`;
  const navigate = useNavigate();
  const [patient, setPatient] = useState<{ full_name: string } | null>(null);
  const [caseSheets, setCaseSheets] = useState<CaseSheet[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [treatmentPlans, setTreatmentPlans] = useState<Treatment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchPatientData();
  }, [patientId, clinicId]);

  const fetchPatientData = async () => {
    setPatient(null); setCaseSheets([]); setPrescriptions([]);
    if (!clinicId || !patientId) { setIsLoading(false); return; }
    const scope = scopeRef.current;
    setIsLoading(true);
    try {
      const { data: membership, error } = await supabase.from('clinic_patient_relationships').select('id')
        .eq('patient_id', patientId).eq('clinic_id', clinicId).is('deleted_at', null).maybeSingle();
      if (error || !membership || scope !== scopeRef.current) return;
      // Fetch patient info
      const { data: patientData } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', patientId)
        .single();
      
      if (scope !== scopeRef.current) return;
      setPatient(patientData);

      // Fetch case sheets
      const { data: sheets } = await supabase
        .from('derma_case_sheets')
        .select('id, created_at, chief_complaint, primary_diagnosis, status')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });

      if (scope !== scopeRef.current) return;
      setCaseSheets((sheets || []) as CaseSheet[]);

      // Fetch prescriptions
      const { data: rxData } = await supabase
        .from('prescriptions')
        .select('id, created_at, prescription_number')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });

      if (scope !== scopeRef.current) return;
      setPrescriptions((rxData || []).map(rx => ({
        id: rx.id,
        created_at: rx.created_at,
        prescription_number: rx.prescription_number || '',
        status: 'completed',
        medications: []
      })));

      // Treatment plans - simplified query
      setTreatmentPlans([]);
    } catch (error) {
      console.error('Error fetching patient data:', error);
    } finally {
      if (scope === scopeRef.current) setIsLoading(false);
    }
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
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="sr-only">
            <History className="h-6 w-6" />
            Treatment History
          </h1>
          <p className="text-muted-foreground">{patient?.full_name || 'Patient'}</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{caseSheets.length}</p>
                <p className="text-sm text-muted-foreground">Case Sheets</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-scoring-excellent/10 rounded-lg">
                <Pill className="h-5 w-5 text-scoring-excellent" />
              </div>
              <div>
                <p className="text-2xl font-bold">{prescriptions.length}</p>
                <p className="text-sm text-muted-foreground">Prescriptions</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-category-medicine/10 rounded-lg">
                <Activity className="h-5 w-5 text-category-medicine" />
              </div>
              <div>
                <p className="text-2xl font-bold">{treatmentPlans.length}</p>
                <p className="text-sm text-muted-foreground">Treatment Plans</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-category-skin/10 rounded-lg">
                <TrendingUp className="h-5 w-5 text-category-skin" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {caseSheets.length > 0 ? format(new Date(caseSheets[0].created_at), 'MMM d') : '-'}
                </p>
                <p className="text-sm text-muted-foreground">Last Visit</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="visits">
        <TabsList>
          <TabsTrigger value="visits">Visit History</TabsTrigger>
          <TabsTrigger value="prescriptions">Prescriptions</TabsTrigger>
          <TabsTrigger value="treatments">Treatment Plans</TabsTrigger>
        </TabsList>

        <TabsContent value="visits" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Case Sheet History</CardTitle>
            </CardHeader>
            <CardContent>
              {caseSheets.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No case sheets found</p>
              ) : (
                <div className="space-y-4">
                  {caseSheets.map((sheet) => (
                    <div
                      key={sheet.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 cursor-pointer"
                      onClick={() => navigate(`/doctor/case-sheet/${patientId}`)}
                    >
                      <div className="flex items-center gap-4">
                        <div className="p-2 bg-muted rounded-lg">
                          <Calendar className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-medium">
                            {format(new Date(sheet.created_at), 'MMMM d, yyyy')}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {sheet.chief_complaint || 'General Consultation'}
                          </p>
                          {sheet.primary_diagnosis && (
                            <p className="text-sm mt-1">
                              Diagnosis: {sheet.primary_diagnosis}
                            </p>
                          )}
                        </div>
                      </div>
                      <Badge>{sheet.status || 'Completed'}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="prescriptions" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Prescription History</CardTitle>
            </CardHeader>
            <CardContent>
              {prescriptions.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No prescriptions found</p>
              ) : (
                <div className="space-y-4">
                  {prescriptions.map((rx) => (
                    <div
                      key={rx.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex items-center gap-4">
                        <div className="p-2 bg-scoring-excellent/10 rounded-lg">
                          <Pill className="h-5 w-5 text-scoring-excellent" />
                        </div>
                        <div>
                          <p className="font-medium">{rx.prescription_number}</p>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(rx.created_at), 'MMMM d, yyyy')}
                          </p>
                          <p className="text-sm">
                            {Array.isArray(rx.medications) ? rx.medications.length : 0} medications
                          </p>
                        </div>
                      </div>
                      <Badge variant={rx.status === 'dispensed' ? 'default' : 'secondary'}>
                        {rx.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="treatments" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Treatment Plan History</CardTitle>
            </CardHeader>
            <CardContent>
              {treatmentPlans.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No treatment plans found</p>
              ) : (
                <div className="space-y-4">
                  {treatmentPlans.map((plan) => (
                    <div
                      key={plan.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex items-center gap-4">
                        <div className="p-2 bg-category-medicine/10 rounded-lg">
                          <Activity className="h-5 w-5 text-category-medicine" />
                        </div>
                        <div>
                          <p className="font-medium">{plan.treatment_name}</p>
                          <p className="text-sm text-muted-foreground">
                            Started: {format(new Date(plan.created_at), 'MMMM d, yyyy')}
                          </p>
                          {plan.notes && (
                            <p className="text-sm mt-1 line-clamp-1">{plan.notes}</p>
                          )}
                        </div>
                      </div>
                      <Badge
                        variant={
                          plan.status === 'completed' ? 'default' :
                          plan.status === 'active' ? 'secondary' :
                          'outline'
                        }
                      >
                        {plan.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
