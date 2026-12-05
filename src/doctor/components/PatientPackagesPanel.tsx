import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { format, differenceInDays } from 'date-fns';
import { Package, Calendar, CheckCircle, Clock, AlertTriangle, Loader2, Plus } from 'lucide-react';
import { SellPackageDialog } from '@/doctor/components/packages/SellPackageDialog';

interface PatientPackage {
  id: string;
  package_id: string;
  purchase_date: string;
  purchase_price: number;
  total_sessions: number;
  sessions_used: number;
  sessions_remaining: number;
  valid_from: string;
  valid_until: string;
  status: string;
  notes: string | null;
  treatment_packages: {
    package_name: string;
    package_category: string;
  };
}

interface SessionUsage {
  id: string;
  session_date: string;
  session_number: number;
  procedure_name: string | null;
  session_notes: string | null;
  status: string;
}

interface Props {
  patientId: string;
  clinicId: string;
  doctorId: string;
  onPurchasePackage?: () => void;
}

export function PatientPackagesPanel({ patientId, clinicId, doctorId, onPurchasePackage }: Props) {
  const [loading, setLoading] = useState(true);
  const [packages, setPackages] = useState<PatientPackage[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<PatientPackage | null>(null);
  const [usageHistory, setUsageHistory] = useState<SessionUsage[]>([]);
  const [showUsageDialog, setShowUsageDialog] = useState(false);
  const [recordingSession, setRecordingSession] = useState(false);
  const [sessionNotes, setSessionNotes] = useState('');
  const [showSellDialog, setShowSellDialog] = useState(false);

  useEffect(() => {
    fetchPatientPackages();
  }, [patientId]);

  const fetchPatientPackages = async () => {
    try {
      const { data, error } = await supabase
        .from('patient_packages' as any)
        .select(`
          *,
          treatment_packages(package_name, package_category)
        `)
        .eq('patient_id', patientId)
        .order('purchase_date', { ascending: false });

      if (error) throw error;
      setPackages((data as unknown as PatientPackage[]) || []);
    } catch (error) {
      console.error('Error fetching patient packages:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsageHistory = async (packageId: string) => {
    const { data } = await supabase
      .from('package_session_usage' as any)
      .select('*')
      .eq('patient_package_id', packageId)
      .order('session_number', { ascending: true });

    setUsageHistory((data as unknown as SessionUsage[]) || []);
  };

  const handleViewPackage = async (pkg: PatientPackage) => {
    setSelectedPackage(pkg);
    await fetchUsageHistory(pkg.id);
    setShowUsageDialog(true);
  };

  const handleRecordSession = async () => {
    if (!selectedPackage) return;

    setRecordingSession(true);
    try {
      const { data, error } = await supabase.rpc('record_package_session', {
        p_patient_package_id: selectedPackage.id,
        p_procedure_id: null,
        p_procedure_name: selectedPackage.treatment_packages?.package_name || 'Package Session',
        p_performed_by: doctorId,
        p_session_notes: sessionNotes || null,
        p_appointment_id: null,
      });

      if (error) throw error;

      toast.success('Session recorded');
      setSessionNotes('');
      await fetchPatientPackages();
      await fetchUsageHistory(selectedPackage.id);
      
      // Update selected package locally
      setSelectedPackage(prev => prev ? {
        ...prev,
        sessions_used: prev.sessions_used + 1,
        sessions_remaining: prev.sessions_remaining - 1,
      } : null);
    } catch (error: any) {
      console.error('Error recording session:', error);
      toast.error(error.message || 'Failed to record session');
    } finally {
      setRecordingSession(false);
    }
  };

  const getStatusBadge = (pkg: PatientPackage) => {
    const daysLeft = differenceInDays(new Date(pkg.valid_until), new Date());

    if (pkg.status === 'completed') {
      return <Badge variant="outline" className="text-scoring-excellent">Completed</Badge>;
    }
    if (pkg.status === 'expired') {
      return <Badge variant="destructive">Expired</Badge>;
    }
    if (pkg.status === 'cancelled') {
      return <Badge variant="secondary">Cancelled</Badge>;
    }
    if (daysLeft < 30 && daysLeft > 0) {
      return <Badge variant="outline" className="text-scoring-average">Expiring Soon</Badge>;
    }
    return <Badge variant="default">Active</Badge>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2">
          <Package className="h-4 w-4" />
          Treatment Packages
        </h3>
        {onPurchasePackage && (
          <Button size="sm" variant="outline" onClick={() => setShowSellDialog(true)}>
            <Plus className="mr-1 h-3 w-3" />
            Add Package
          </Button>
        )}
      </div>

      {packages.length === 0 ? (
        <Card>
          <CardContent className="py-6 text-center text-muted-foreground">
            <Package className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No packages purchased</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {packages.map((pkg) => (
            <Card key={pkg.id} className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => handleViewPackage(pkg)}>
              <CardContent className="py-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="font-medium">{pkg.treatment_packages.package_name}</h4>
                    <p className="text-sm text-muted-foreground">
                      Purchased {format(new Date(pkg.purchase_date), 'dd MMM yyyy')}
                    </p>
                  </div>
                  {getStatusBadge(pkg)}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Sessions Used</span>
                    <span className="font-medium">{pkg.sessions_used} / {pkg.total_sessions}</span>
                  </div>
                  <Progress value={(pkg.sessions_used / pkg.total_sessions) * 100} className="h-2" />
                </div>

                <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    Valid until {format(new Date(pkg.valid_until), 'dd MMM yyyy')}
                  </div>
                  {pkg.sessions_remaining > 0 && pkg.status === 'active' && (
                    <div className="flex items-center gap-1 text-scoring-excellent">
                      <CheckCircle className="h-3 w-3" />
                      {pkg.sessions_remaining} remaining
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Usage Dialog */}
      <Dialog open={showUsageDialog} onOpenChange={setShowUsageDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {selectedPackage?.treatment_packages.package_name}
            </DialogTitle>
          </DialogHeader>

          {selectedPackage && (
            <div className="space-y-4">
              {/* Progress */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Progress</span>
                  <span>{selectedPackage.sessions_used} / {selectedPackage.total_sessions} sessions</span>
                </div>
                <Progress value={(selectedPackage.sessions_used / selectedPackage.total_sessions) * 100} />
              </div>

              {/* Session History */}
              <div className="space-y-2">
                <h4 className="text-sm font-medium">Session History</h4>
                {usageHistory.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No sessions recorded yet</p>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {usageHistory.map((session) => (
                      <div key={session.id} className="flex items-center justify-between p-2 bg-muted rounded text-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-scoring-excellent/10 flex items-center justify-center">
                            <span className="text-xs font-medium text-scoring-excellent">{session.session_number}</span>
                          </div>
                          <span>{format(new Date(session.session_date), 'dd MMM yyyy')}</span>
                        </div>
                        <Badge variant="outline" className="text-xs">{session.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Record New Session */}
              {selectedPackage.status === 'active' && selectedPackage.sessions_remaining > 0 && (
                <div className="space-y-2 pt-2 border-t">
                  <Label>Record New Session</Label>
                  <Textarea
                    value={sessionNotes}
                    onChange={(e) => setSessionNotes(e.target.value)}
                    placeholder="Session notes (optional)..."
                    rows={2}
                  />
                  <Button 
                    onClick={handleRecordSession} 
                    disabled={recordingSession}
                    className="w-full"
                  >
                    {recordingSession ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle className="mr-2 h-4 w-4" />
                    )}
                    Record Session #{selectedPackage.sessions_used + 1}
                  </Button>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUsageDialog(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SellPackageDialog
        open={showSellDialog}
        onOpenChange={setShowSellDialog}
        clinicId={clinicId}
        doctorId={doctorId}
        preselectedPatientId={patientId}
        onSuccess={() => {
          fetchPatientPackages();
          onPurchasePackage?.();
        }}
      />
    </div>
  );
}
