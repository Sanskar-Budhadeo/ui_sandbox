import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { 
  useComplications, 
  COMPLICATION_TYPES, 
  SEVERITY_LEVELS,
  CreateComplication,
  getComplicationLabel,
  getSeverityColor,
} from '@/hooks/useComplications';
import { 
  AlertTriangle, 
  Camera, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Plus,
  X
} from 'lucide-react';
import { format } from 'date-fns';

interface ComplicationReporterProps {
  sessionId?: string;
  patientId: string;
  doctorId?: string;
  clinicId?: string;
  procedureId?: string;
  readOnly?: boolean;
  onComplicationReported?: () => void;
}

export const ComplicationReporter = ({
  sessionId,
  patientId,
  doctorId,
  clinicId,
  procedureId,
  readOnly = false,
  onComplicationReported,
}: ComplicationReporterProps) => {
  const { 
    complications, 
    stats, 
    createComplication, 
    resolveComplication,
    isLoading 
  } = useComplications({ sessionId, patientId });

  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState({
    complication_type: '',
    severity: '' as 'mild' | 'moderate' | 'severe' | '',
    onset_date: '',
    treatment_provided: '',
    requires_followup: false,
  });

  const handleSubmit = async () => {
    if (!formData.complication_type || !formData.severity) return;

    const newComplication: CreateComplication = {
      session_id: sessionId,
      patient_id: patientId,
      doctor_id: doctorId,
      clinic_id: clinicId,
      procedure_id: procedureId,
      complication_type: formData.complication_type,
      severity: formData.severity as 'mild' | 'moderate' | 'severe',
      onset_date: formData.onset_date || undefined,
      treatment_provided: formData.treatment_provided || undefined,
      requires_followup: formData.requires_followup,
      reported_by: doctorId,
    };

    await createComplication.mutateAsync(newComplication);
    setFormData({
      complication_type: '',
      severity: '',
      onset_date: '',
      treatment_provided: '',
      requires_followup: false,
    });
    setIsAdding(false);
    onComplicationReported?.();
  };

  const handleResolve = async (id: string) => {
    await resolveComplication.mutateAsync({ id });
  };

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-scoring-average" />
              Complication Tracker
            </CardTitle>
            <CardDescription>
              Document and track any adverse events
            </CardDescription>
          </div>
          {!isAdding && (
            <Button 
              size="sm" 
              onClick={() => setIsAdding(true)}
              variant="outline"
            >
              <Plus className="h-4 w-4 mr-1" />
              Report
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Stats Summary */}
        <div className="grid grid-cols-4 gap-2">
          <div className="text-center p-2 rounded-lg bg-muted/50">
            <p className="text-lg font-bold">{stats.total}</p>
            <p className="text-xs text-muted-foreground">Total</p>
          </div>
          <div className="text-center p-2 rounded-lg bg-scoring-average/10">
            <p className="text-lg font-bold text-scoring-average">{stats.unresolved}</p>
            <p className="text-xs text-muted-foreground">Active</p>
          </div>
          <div className="text-center p-2 rounded-lg bg-scoring-critical/10">
            <p className="text-lg font-bold text-scoring-critical">{stats.severe}</p>
            <p className="text-xs text-muted-foreground">Severe</p>
          </div>
          <div className="text-center p-2 rounded-lg bg-category-cosmetic/10">
            <p className="text-lg font-bold text-category-cosmetic">{stats.needingFollowup}</p>
            <p className="text-xs text-muted-foreground">Follow-up</p>
          </div>
        </div>

        {/* Add New Complication Form */}
        <AnimatePresence>
          {isAdding && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="border rounded-lg p-4 space-y-4 bg-card"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-medium">Report Complication</h4>
                <Button 
                  size="icon" 
                  variant="ghost" 
                  onClick={() => setIsAdding(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Complication Type *</Label>
                  <Select
                    value={formData.complication_type}
                    onValueChange={(v) => setFormData({ ...formData, complication_type: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type..." />
                    </SelectTrigger>
                    <SelectContent>
                      {COMPLICATION_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Severity *</Label>
                  <div className="flex gap-2">
                    {SEVERITY_LEVELS.map((level) => (
                      <Button
                        key={level.value}
                        type="button"
                        variant={formData.severity === level.value ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setFormData({ ...formData, severity: level.value })}
                        className={cn(
                          formData.severity === level.value && level.color.replace('text-', 'bg-').replace('/10', '')
                        )}
                      >
                        {level.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Onset Date</Label>
                  <Input
                    type="datetime-local"
                    value={formData.onset_date}
                    onChange={(e) => setFormData({ ...formData, onset_date: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Initial Treatment</Label>
                  <Input
                    value={formData.treatment_provided}
                    onChange={(e) => setFormData({ ...formData, treatment_provided: e.target.value })}
                    placeholder="Treatment provided..."
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Checkbox
                  id="requires_followup"
                  checked={formData.requires_followup}
                  onCheckedChange={(checked) => 
                    setFormData({ ...formData, requires_followup: !!checked })
                  }
                />
                <Label htmlFor="requires_followup" className="text-sm font-normal">
                  Requires follow-up appointment
                </Label>
              </div>

              <div className="flex gap-2">
                <Button 
                  onClick={handleSubmit}
                  disabled={!formData.complication_type || !formData.severity || createComplication.isPending}
                  className="flex-1"
                >
                  {createComplication.isPending ? 'Saving...' : 'Report Complication'}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setIsAdding(false)}
                >
                  Cancel
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Existing Complications List */}
        <div className="space-y-2">
          {complications?.length === 0 && !isAdding && (
            <div className="text-center py-8 text-muted-foreground">
              <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-scoring-excellent" />
              <p>No complications reported</p>
            </div>
          )}

          {complications?.map((complication) => (
            <motion.div
              key={complication.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className={cn(
                'p-3 rounded-lg border',
                complication.is_resolved 
                  ? 'bg-muted/30 border-muted' 
                  : 'bg-card border-border'
              )}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">
                      {getComplicationLabel(complication.complication_type)}
                    </span>
                    <Badge 
                      variant="outline" 
                      className={getSeverityColor(complication.severity)}
                    >
                      {complication.severity}
                    </Badge>
                    {complication.is_resolved && (
                      <Badge variant="secondary">Resolved</Badge>
                    )}
                    {complication.requires_followup && !complication.is_resolved && (
                      <Badge variant="outline" className="text-category-cosmetic">
                        <Clock className="h-3 w-3 mr-1" />
                        Follow-up
                      </Badge>
                    )}
                  </div>
                  
                  <div className="text-xs text-muted-foreground space-x-3">
                    <span>Reported: {format(new Date(complication.reported_at), 'MMM d, yyyy')}</span>
                    {complication.onset_date && (
                      <span>Onset: {format(new Date(complication.onset_date), 'MMM d')}</span>
                    )}
                    {complication.resolution_date && (
                      <span>Resolved: {format(new Date(complication.resolution_date), 'MMM d')}</span>
                    )}
                  </div>

                  {complication.treatment_provided && (
                    <p className="text-sm text-muted-foreground mt-1">
                      Treatment: {complication.treatment_provided}
                    </p>
                  )}
                </div>

                {!complication.is_resolved && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleResolve(complication.id)}
                    disabled={resolveComplication.isPending}
                  >
                    <CheckCircle2 className="h-4 w-4 mr-1" />
                    Resolve
                  </Button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default ComplicationReporter;
