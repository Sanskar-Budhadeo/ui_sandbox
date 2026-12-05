import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle, AlertTriangle, XCircle, Loader2 } from 'lucide-react';
import { useProcedureChecklists, ChecklistItem } from '@/hooks/useProcedureChecklists';

interface ProcedureChecklistProps {
  doctorId: string;
  clinicId?: string;
  procedureId?: string;
  procedureSessionId?: string;
  appointmentId?: string;
  patientId: string;
  onComplete: (allCompleted: boolean) => void;
  onSkip?: (reason: string) => void;
}

export const ProcedureChecklist: React.FC<ProcedureChecklistProps> = ({
  doctorId,
  clinicId,
  procedureId,
  procedureSessionId,
  appointmentId,
  patientId,
  onComplete,
  onSkip,
}) => {
  const { checklists, isLoading, completeChecklist, isCompleting } = useProcedureChecklists(doctorId, procedureId, clinicId);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [overrideReason, setOverrideReason] = useState('');
  const [showOverride, setShowOverride] = useState(false);

  const activeChecklist = checklists[0];
  const items: ChecklistItem[] = activeChecklist?.checklist_items || [];
  
  const allRequiredCompleted = items
    .filter(item => item.required)
    .every(item => checkedItems[item.id]);
  
  const allCompleted = items.every(item => checkedItems[item.id]);
  const completedCount = Object.values(checkedItems).filter(Boolean).length;

  const handleToggle = (itemId: string) => {
    setCheckedItems(prev => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const handleComplete = async () => {
    if (!activeChecklist) return;

    try {
      await completeChecklist({
        checklist_id: activeChecklist.id,
        procedure_session_id: procedureSessionId,
        appointment_id: appointmentId,
        patient_id: patientId,
        completed_by: doctorId,
        completed_items: items.map(item => ({
          item_id: item.id,
          checked: !!checkedItems[item.id],
          notes: notes[item.id],
        })),
        notes: overrideReason || undefined,
        override_reason: !allCompleted ? overrideReason : undefined,
      });
      onComplete(allCompleted);
    } catch (error) {
      console.error('Failed to complete checklist:', error);
    }
  };

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    );
  }

  if (!activeChecklist) {
    return (
      <Card className="p-6">
        <Alert>
          <CheckCircle className="h-4 w-4" />
          <AlertDescription>
            No pre-procedure checklist required for this procedure.
          </AlertDescription>
        </Alert>
        <Button onClick={() => onComplete(true)} className="w-full mt-4">
          Continue
        </Button>
      </Card>
    );
  }

  return (
    <Card className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-lg">{activeChecklist.checklist_name}</h3>
          {activeChecklist.checklist_description && (
            <p className="text-sm text-muted-foreground">{activeChecklist.checklist_description}</p>
          )}
        </div>
        <Badge variant={allCompleted ? "default" : "secondary"}>
          {completedCount}/{items.length}
        </Badge>
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <div
            key={item.id}
            className={`p-3 border rounded-lg transition-colors ${
              checkedItems[item.id] ? 'bg-green-50 border-green-200' : 'bg-background'
            }`}
          >
            <div className="flex items-start gap-3">
              <Checkbox
                id={item.id}
                checked={!!checkedItems[item.id]}
                onCheckedChange={() => handleToggle(item.id)}
              />
              <div className="flex-1">
                <label htmlFor={item.id} className="font-medium cursor-pointer">
                  {item.label}
                  {item.required && <span className="text-destructive ml-1">*</span>}
                </label>
                {item.description && (
                  <p className="text-sm text-muted-foreground mt-1">{item.description}</p>
                )}
              </div>
              {checkedItems[item.id] ? (
                <CheckCircle className="h-5 w-5 text-green-600" />
              ) : item.required ? (
                <XCircle className="h-5 w-5 text-muted-foreground" />
              ) : null}
            </div>
          </div>
        ))}
      </div>

      {!allRequiredCompleted && activeChecklist.is_mandatory && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            All required items must be completed before proceeding.
          </AlertDescription>
        </Alert>
      )}

      {showOverride && (
        <div className="space-y-2">
          <label className="text-sm font-medium">Override Reason</label>
          <Textarea
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
            placeholder="Explain why you're proceeding without completing all items..."
          />
        </div>
      )}

      <div className="flex gap-3">
        {!allCompleted && onSkip && (
          <Button
            variant="outline"
            onClick={() => setShowOverride(!showOverride)}
            className="flex-1"
          >
            Override
          </Button>
        )}
        <Button
          onClick={handleComplete}
          disabled={
            isCompleting ||
            (activeChecklist.is_mandatory && !allRequiredCompleted && !overrideReason)
          }
          className="flex-1"
        >
          {isCompleting ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : allCompleted ? (
            'Complete Checklist'
          ) : (
            'Proceed with Override'
          )}
        </Button>
      </div>
    </Card>
  );
};
