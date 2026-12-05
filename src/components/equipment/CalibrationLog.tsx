import { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MasterBulkImportButton } from '@/components/bulk-upload';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { 
  useEquipmentMaintenance, 
  CreateCalibration,
} from '@/hooks/useEquipmentMaintenance';
import { 
  Ruler, 
  Plus, 
  CheckCircle2, 
  XCircle,
  AlertTriangle,
  Calendar,
  FileText
} from 'lucide-react';
import { format, isPast, addDays, isWithinInterval } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';

interface CalibrationLogProps {
  clinicId: string;
  branchId?: string;
}

export const CalibrationLog = ({ clinicId, branchId }: CalibrationLogProps) => {
  const queryClient = useQueryClient();
  const { 
    calibrationRecords, 
    stats,
    createCalibration,
    isLoading 
  } = useEquipmentMaintenance(clinicId);

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    resource_id: '',
    calibration_date: new Date().toISOString().slice(0, 16),
    certified_by: '',
    certification_expires: '',
    passed: true,
    failure_reason: '',
    notes: '',
  });

  // Fetch clinic resources (equipment)
  const { data: resources } = useQuery({
    queryKey: ['clinic-resources', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_resources')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('resource_type', 'equipment')
        .order('resource_name');
      
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  const handleSubmit = async () => {
    if (!formData.resource_id) return;

    const newCalibration: CreateCalibration = {
      resource_id: formData.resource_id,
      clinic_id: clinicId,
      calibration_date: formData.calibration_date,
      certified_by: formData.certified_by || undefined,
      certification_expires: formData.certification_expires || undefined,
      passed: formData.passed,
      failure_reason: !formData.passed ? formData.failure_reason : undefined,
      notes: formData.notes || undefined,
    };

    await createCalibration.mutateAsync(newCalibration);
    setIsAddDialogOpen(false);
    setFormData({
      resource_id: '',
      calibration_date: new Date().toISOString().slice(0, 16),
      certified_by: '',
      certification_expires: '',
      passed: true,
      failure_reason: '',
      notes: '',
    });
  };

  // Get expiring soon calibrations
  const expiringSoon = calibrationRecords?.filter(c => 
    c.certification_expires && 
    isWithinInterval(new Date(c.certification_expires), {
      start: new Date(),
      end: addDays(new Date(), 30)
    })
  ) || [];

  const expired = calibrationRecords?.filter(c => 
    c.certification_expires && isPast(new Date(c.certification_expires))
  ) || [];

  return (
    <div className="space-y-6">
      {/* Expiring Soon Alert */}
      {expiringSoon.length > 0 && (
        <Card className="border-scoring-average/50 bg-scoring-average/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-scoring-average" />
              Calibrations Expiring Soon (30 days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {expiringSoon.map((c) => {
                const resource = resources?.find(r => r.id === c.resource_id);
                return (
                  <div key={c.id} className="flex items-center justify-between text-sm">
                    <span>{resource?.resource_name || 'Unknown Equipment'}</span>
                    <span className="text-scoring-average">
                      Expires: {c.certification_expires && format(new Date(c.certification_expires), 'MMM d, yyyy')}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Expired Alert */}
      {expired.length > 0 && (
        <Card className="border-scoring-critical/50 bg-scoring-critical/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <XCircle className="h-4 w-4 text-scoring-critical" />
              Expired Calibrations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {expired.map((c) => {
                const resource = resources?.find(r => r.id === c.resource_id);
                return (
                  <div key={c.id} className="flex items-center justify-between text-sm">
                    <span>{resource?.resource_name || 'Unknown Equipment'}</span>
                    <span className="text-scoring-critical">
                      Expired: {c.certification_expires && format(new Date(c.certification_expires), 'MMM d, yyyy')}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Calibration Log */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Ruler className="h-5 w-5 text-primary" />
                Calibration Log
              </CardTitle>
              <CardDescription>Equipment calibration records and certifications</CardDescription>
            </div>
            <div className="flex items-center gap-2">
            <MasterBulkImportButton
              entity="equipment_calibration"
              clinicId={clinicId}
              branchId={branchId ?? null}
              onComplete={() => queryClient.invalidateQueries({ queryKey: ['equipment-calibration'] })}
              label="Import Calibrations"
            />
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Log Calibration
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Log Calibration</DialogTitle>
                  <DialogDescription>
                    Record a new calibration for equipment
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <AiGenerateButton
                    masterType="equipment_calibration"
                    placeholder="e.g., Fractional CO2 Laser calibration"
                    onGenerated={(data) => setFormData(prev => ({
                      ...prev,
                      certified_by: data.certified_by || prev.certified_by,
                      notes: data.notes || prev.notes,
                    }))}
                  />
                  <div className="space-y-2">
                    <Label>Equipment *</Label>
                    <Select 
                      value={formData.resource_id} 
                      onValueChange={(v) => setFormData({ ...formData, resource_id: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select equipment..." />
                      </SelectTrigger>
                      <SelectContent>
                        {resources?.map((resource) => (
                          <SelectItem key={resource.id} value={resource.id}>
                            {resource.resource_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Calibration Date *</Label>
                      <Input
                        type="datetime-local"
                        value={formData.calibration_date}
                        onChange={(e) => setFormData({ ...formData, calibration_date: e.target.value })}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Certification Expires</Label>
                      <Input
                        type="date"
                        value={formData.certification_expires}
                        onChange={(e) => setFormData({ ...formData, certification_expires: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Certified By</Label>
                    <Input
                      value={formData.certified_by}
                      onChange={(e) => setFormData({ ...formData, certified_by: e.target.value })}
                      placeholder="Technician or company name..."
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <Label className="text-base">Calibration Passed</Label>
                      <p className="text-sm text-muted-foreground">Did the equipment pass calibration?</p>
                    </div>
                    <Switch
                      checked={formData.passed}
                      onCheckedChange={(checked) => setFormData({ ...formData, passed: checked })}
                    />
                  </div>

                  {!formData.passed && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="space-y-2"
                    >
                      <Label>Failure Reason</Label>
                      <Textarea
                        value={formData.failure_reason}
                        onChange={(e) => setFormData({ ...formData, failure_reason: e.target.value })}
                        placeholder="Describe why calibration failed..."
                        rows={2}
                      />
                    </motion.div>
                  )}

                  <div className="space-y-2">
                    <Label>Notes</Label>
                    <Textarea
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Additional notes..."
                      rows={2}
                    />
                  </div>

                  <div className="flex gap-2 pt-4">
                    <Button 
                      onClick={handleSubmit}
                      disabled={!formData.resource_id || createCalibration.isPending}
                      className="flex-1"
                    >
                      {createCalibration.isPending ? 'Saving...' : 'Log Calibration'}
                    </Button>
                    <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {calibrationRecords?.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <Ruler className="h-8 w-8 mx-auto mb-2" />
                <p>No calibration records yet</p>
              </div>
            )}

            {calibrationRecords?.map((record) => {
              const resource = resources?.find(r => r.id === record.resource_id);
              const isExpired = record.certification_expires && isPast(new Date(record.certification_expires));
              const isExpiringSoon = record.certification_expires && 
                isWithinInterval(new Date(record.certification_expires), {
                  start: new Date(),
                  end: addDays(new Date(), 30)
                });
              
              return (
                <motion.div
                  key={record.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    'p-4 rounded-lg border',
                    isExpired 
                      ? 'border-scoring-critical/50 bg-scoring-critical/5' 
                      : isExpiringSoon
                        ? 'border-scoring-average/50 bg-scoring-average/5'
                        : 'border-border bg-card'
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">{resource?.resource_name || 'Unknown Equipment'}</span>
                        <Badge variant={record.passed ? 'default' : 'destructive'}>
                          {record.passed ? (
                            <>
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Passed
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3 w-3 mr-1" />
                              Failed
                            </>
                          )}
                        </Badge>
                        {isExpired && (
                          <Badge variant="destructive">Expired</Badge>
                        )}
                        {isExpiringSoon && !isExpired && (
                          <Badge variant="outline" className="text-scoring-average">
                            Expiring Soon
                          </Badge>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-4 text-xs text-muted-foreground mt-2">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          Calibrated: {format(new Date(record.calibration_date), 'MMM d, yyyy')}
                        </span>
                        {record.certification_expires && (
                          <span className={cn(
                            'flex items-center gap-1',
                            isExpired && 'text-scoring-critical',
                            isExpiringSoon && !isExpired && 'text-scoring-average'
                          )}>
                            Expires: {format(new Date(record.certification_expires), 'MMM d, yyyy')}
                          </span>
                        )}
                        {record.certified_by && (
                          <span>By: {record.certified_by}</span>
                        )}
                      </div>

                      {!record.passed && record.failure_reason && (
                        <p className="text-sm text-scoring-critical mt-2">
                          Failure: {record.failure_reason}
                        </p>
                      )}

                      {record.notes && (
                        <p className="text-sm text-muted-foreground mt-2">{record.notes}</p>
                      )}
                    </div>

                    {record.calibration_report_url && (
                      <Button size="sm" variant="ghost" asChild>
                        <a href={record.calibration_report_url} target="_blank" rel="noopener noreferrer">
                          <FileText className="h-4 w-4 mr-1" />
                          Report
                        </a>
                      </Button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default CalibrationLog;
