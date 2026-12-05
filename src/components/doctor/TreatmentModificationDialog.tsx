import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Edit, Loader2, Plus, X, CheckCircle } from 'lucide-react';

interface TreatmentModificationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onModify: (modifiedTreatments: any, notes: string) => Promise<void>;
  treatmentSuggestion: any;
}

export const TreatmentModificationDialog: React.FC<TreatmentModificationDialogProps> = ({
  open,
  onOpenChange,
  onModify,
  treatmentSuggestion
}) => {
  const [notes, setNotes] = useState('');
  const [isModifying, setIsModifying] = useState(false);
  const [modifiedPlan, setModifiedPlan] = useState<any>(null);

  useEffect(() => {
    if (open && treatmentSuggestion) {
      console.log('Treatment suggestion data:', treatmentSuggestion);
      
      // Check for refined data first, then fallback to aiRecommendations
      const refinedData = treatmentSuggestion.suggested_treatments?.originalRefinedData;
      const recommendations = refinedData || treatmentSuggestion.suggested_treatments?.aiRecommendations;
      
      console.log('Refined data:', refinedData);
      console.log('Recommendations:', recommendations);
      
      if (refinedData) {
        // Handle refined data structure
        setModifiedPlan({
          originalRefinedData: {
            ...refinedData,
            medications: refinedData.medications || [],
            procedures: refinedData.procedures || [],
            safety_considerations: {
              ...refinedData.safety_considerations,
              immediate_risks: refinedData.safety_considerations?.immediate_risks || []
            },
            treatment_goals: refinedData.treatment_goals || { short_term: [], long_term: [] }
          }
        });
      } else if (recommendations) {
        // Handle legacy aiRecommendations structure
        setModifiedPlan({
          aiRecommendations: {
            ...recommendations,
            treatmentPlan: {
              ...recommendations?.treatmentPlan,
              medications: recommendations?.treatmentPlan?.medications || [],
              procedures: recommendations?.treatmentPlan?.procedures || [],
              immediateActions: recommendations?.treatmentPlan?.immediateActions || []
            },
            treatmentGoals: recommendations?.treatmentGoals || { shortTerm: [], longTerm: [] }
          }
        });
      }
    }
  }, [open, treatmentSuggestion]);

  const handleModify = async () => {
    setIsModifying(true);
    try {
      await onModify(modifiedPlan, notes);
      onOpenChange(false);
      setNotes('');
    } catch (error) {
      console.error('Error modifying treatment:', error);
    } finally {
      setIsModifying(false);
    }
  };

  const addMedication = () => {
    if (!modifiedPlan) return;
    
    if (modifiedPlan.originalRefinedData) {
      // Handle refined data structure
      const newMeds = [
        ...modifiedPlan.originalRefinedData.medications,
        { generic_name: '', dose: '', frequency: '', duration: '', instructions: '' }
      ];
      setModifiedPlan({
        ...modifiedPlan,
        originalRefinedData: {
          ...modifiedPlan.originalRefinedData,
          medications: newMeds
        }
      });
    } else {
      // Handle legacy aiRecommendations structure
      const newMeds = [
        ...modifiedPlan.aiRecommendations.treatmentPlan.medications,
        { name: '', dosage: '', frequency: '', duration: '' }
      ];
      setModifiedPlan({
        ...modifiedPlan,
        aiRecommendations: {
          ...modifiedPlan.aiRecommendations,
          treatmentPlan: {
            ...modifiedPlan.aiRecommendations.treatmentPlan,
            medications: newMeds
          }
        }
      });
    }
  };

  const removeMedication = (index: number) => {
    if (!modifiedPlan) return;
    
    if (modifiedPlan.originalRefinedData) {
      const newMeds = modifiedPlan.originalRefinedData.medications.filter((_: any, i: number) => i !== index);
      setModifiedPlan({
        ...modifiedPlan,
        originalRefinedData: {
          ...modifiedPlan.originalRefinedData,
          medications: newMeds
        }
      });
    } else {
      const newMeds = modifiedPlan.aiRecommendations.treatmentPlan.medications.filter((_: any, i: number) => i !== index);
      setModifiedPlan({
        ...modifiedPlan,
        aiRecommendations: {
          ...modifiedPlan.aiRecommendations,
          treatmentPlan: {
            ...modifiedPlan.aiRecommendations.treatmentPlan,
            medications: newMeds
          }
        }
      });
    }
  };

  const updateMedication = (index: number, field: string, value: string) => {
    if (!modifiedPlan) return;
    
    if (modifiedPlan.originalRefinedData) {
      const newMeds = [...modifiedPlan.originalRefinedData.medications];
      // Map field names for refined data structure
      const fieldMap: any = {
        'name': 'generic_name',
        'dosage': 'dose'
      };
      const actualField = fieldMap[field] || field;
      newMeds[index] = { ...newMeds[index], [actualField]: value };
      setModifiedPlan({
        ...modifiedPlan,
        originalRefinedData: {
          ...modifiedPlan.originalRefinedData,
          medications: newMeds
        }
      });
    } else {
      const newMeds = [...modifiedPlan.aiRecommendations.treatmentPlan.medications];
      newMeds[index] = { ...newMeds[index], [field]: value };
      setModifiedPlan({
        ...modifiedPlan,
        aiRecommendations: {
          ...modifiedPlan.aiRecommendations,
          treatmentPlan: {
            ...modifiedPlan.aiRecommendations.treatmentPlan,
            medications: newMeds
          }
        }
      });
    }
  };

  const addProcedure = () => {
    if (!modifiedPlan) return;
    
    if (modifiedPlan.originalRefinedData) {
      const newProcs = [
        ...modifiedPlan.originalRefinedData.procedures,
        { procedure_name: '', frequency: '', duration: '', indication: '' }
      ];
      setModifiedPlan({
        ...modifiedPlan,
        originalRefinedData: {
          ...modifiedPlan.originalRefinedData,
          procedures: newProcs
        }
      });
    } else {
      const newProcs = [
        ...modifiedPlan.aiRecommendations.treatmentPlan.procedures,
        { name: '', frequency: '', duration: '' }
      ];
      setModifiedPlan({
        ...modifiedPlan,
        aiRecommendations: {
          ...modifiedPlan.aiRecommendations,
          treatmentPlan: {
            ...modifiedPlan.aiRecommendations.treatmentPlan,
            procedures: newProcs
          }
        }
      });
    }
  };

  const removeProcedure = (index: number) => {
    if (!modifiedPlan) return;
    
    if (modifiedPlan.originalRefinedData) {
      const newProcs = modifiedPlan.originalRefinedData.procedures.filter((_: any, i: number) => i !== index);
      setModifiedPlan({
        ...modifiedPlan,
        originalRefinedData: {
          ...modifiedPlan.originalRefinedData,
          procedures: newProcs
        }
      });
    } else {
      const newProcs = modifiedPlan.aiRecommendations.treatmentPlan.procedures.filter((_: any, i: number) => i !== index);
      setModifiedPlan({
        ...modifiedPlan,
        aiRecommendations: {
          ...modifiedPlan.aiRecommendations,
          treatmentPlan: {
            ...modifiedPlan.aiRecommendations.treatmentPlan,
            procedures: newProcs
          }
        }
      });
    }
  };

  const updateProcedure = (index: number, field: string, value: string) => {
    if (!modifiedPlan) return;
    
    if (modifiedPlan.originalRefinedData) {
      const newProcs = [...modifiedPlan.originalRefinedData.procedures];
      const fieldMap: any = {
        'name': 'procedure_name'
      };
      const actualField = fieldMap[field] || field;
      newProcs[index] = { ...newProcs[index], [actualField]: value };
      setModifiedPlan({
        ...modifiedPlan,
        originalRefinedData: {
          ...modifiedPlan.originalRefinedData,
          procedures: newProcs
        }
      });
    } else {
      const newProcs = [...modifiedPlan.aiRecommendations.treatmentPlan.procedures];
      newProcs[index] = { ...newProcs[index], [field]: value };
      setModifiedPlan({
        ...modifiedPlan,
        aiRecommendations: {
          ...modifiedPlan.aiRecommendations,
          treatmentPlan: {
            ...modifiedPlan.aiRecommendations.treatmentPlan,
            procedures: newProcs
          }
        }
      });
    }
  };

  const addImmediateAction = () => {
    if (!modifiedPlan) return;
    
    if (modifiedPlan.originalRefinedData) {
      const newActions = [...modifiedPlan.originalRefinedData.safety_considerations.immediate_risks, ''];
      setModifiedPlan({
        ...modifiedPlan,
        originalRefinedData: {
          ...modifiedPlan.originalRefinedData,
          safety_considerations: {
            ...modifiedPlan.originalRefinedData.safety_considerations,
            immediate_risks: newActions
          }
        }
      });
    } else {
      const newActions = [...modifiedPlan.aiRecommendations.treatmentPlan.immediateActions, ''];
      setModifiedPlan({
        ...modifiedPlan,
        aiRecommendations: {
          ...modifiedPlan.aiRecommendations,
          treatmentPlan: {
            ...modifiedPlan.aiRecommendations.treatmentPlan,
            immediateActions: newActions
          }
        }
      });
    }
  };

  const removeImmediateAction = (index: number) => {
    if (!modifiedPlan) return;
    
    if (modifiedPlan.originalRefinedData) {
      const newActions = modifiedPlan.originalRefinedData.safety_considerations.immediate_risks.filter((_: any, i: number) => i !== index);
      setModifiedPlan({
        ...modifiedPlan,
        originalRefinedData: {
          ...modifiedPlan.originalRefinedData,
          safety_considerations: {
            ...modifiedPlan.originalRefinedData.safety_considerations,
            immediate_risks: newActions
          }
        }
      });
    } else {
      const newActions = modifiedPlan.aiRecommendations.treatmentPlan.immediateActions.filter((_: any, i: number) => i !== index);
      setModifiedPlan({
        ...modifiedPlan,
        aiRecommendations: {
          ...modifiedPlan.aiRecommendations,
          treatmentPlan: {
            ...modifiedPlan.aiRecommendations.treatmentPlan,
            immediateActions: newActions
          }
        }
      });
    }
  };

  const updateImmediateAction = (index: number, value: string) => {
    if (!modifiedPlan) return;
    
    if (modifiedPlan.originalRefinedData) {
      const newActions = [...modifiedPlan.originalRefinedData.safety_considerations.immediate_risks];
      newActions[index] = value;
      setModifiedPlan({
        ...modifiedPlan,
        originalRefinedData: {
          ...modifiedPlan.originalRefinedData,
          safety_considerations: {
            ...modifiedPlan.originalRefinedData.safety_considerations,
            immediate_risks: newActions
          }
        }
      });
    } else {
      const newActions = [...modifiedPlan.aiRecommendations.treatmentPlan.immediateActions];
      newActions[index] = value;
      setModifiedPlan({
        ...modifiedPlan,
        aiRecommendations: {
          ...modifiedPlan.aiRecommendations,
          treatmentPlan: {
            ...modifiedPlan.aiRecommendations.treatmentPlan,
            immediateActions: newActions
          }
        }
      });
    }
  };

  if (!modifiedPlan) return null;

  const medications = modifiedPlan.originalRefinedData?.medications || modifiedPlan.aiRecommendations?.treatmentPlan?.medications || [];
  const procedures = modifiedPlan.originalRefinedData?.procedures || modifiedPlan.aiRecommendations?.treatmentPlan?.procedures || [];
  const immediateActions = modifiedPlan.originalRefinedData?.safety_considerations?.immediate_risks || modifiedPlan.aiRecommendations?.treatmentPlan?.immediateActions || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit className="w-5 h-5 text-blue-600" />
            Modify Treatment Plan
          </DialogTitle>
          <DialogDescription>
            Make changes to the AI-generated treatment plan before approval.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="medications" className="w-full">
          <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
            <TabsTrigger value="medications">Medications</TabsTrigger>
            <TabsTrigger value="procedures">Procedures</TabsTrigger>
            <TabsTrigger value="actions">Immediate Actions</TabsTrigger>
          </TabsList>

          <TabsContent value="medications" className="space-y-4">
            <div className="space-y-4">
              <h3 className="font-medium">Medications</h3>
              {medications.map((med: any, index: number) => (
                <div key={index} className="border rounded-lg p-4 space-y-3 relative">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => removeMedication(index)}
                    className="absolute top-2 right-2"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Medication Name</Label>
                      <Input
                        value={med.generic_name || med.name || ''}
                        onChange={(e) => updateMedication(index, 'name', e.target.value)}
                        placeholder="Medication name"
                      />
                    </div>
                    <div>
                      <Label>Dosage</Label>
                      <Input
                        value={med.dose || med.dosage || ''}
                        onChange={(e) => updateMedication(index, 'dosage', e.target.value)}
                        placeholder="e.g., 500mg"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Frequency</Label>
                      <Input
                        value={med.frequency || ''}
                        onChange={(e) => updateMedication(index, 'frequency', e.target.value)}
                        placeholder="e.g., twice daily"
                      />
                    </div>
                    <div>
                      <Label>Duration</Label>
                      <Input
                        value={med.duration || ''}
                        onChange={(e) => updateMedication(index, 'duration', e.target.value)}
                        placeholder="e.g., 14 days"
                      />
                    </div>
                  </div>
                </div>
              ))}
              <Button variant="outline" onClick={addMedication} className="w-full">
                <Plus className="w-4 h-4 mr-2" />
                Add Medication
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="procedures" className="space-y-4">
            <div className="space-y-4">
              <h3 className="font-medium">Procedures</h3>
              {procedures.map((proc: any, index: number) => (
                <div key={index} className="border rounded-lg p-4 space-y-3 relative">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => removeProcedure(index)}
                    className="absolute top-2 right-2"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                  <div>
                    <Label>Procedure Name</Label>
                    <Input
                      value={proc.procedure_name || proc.name || ''}
                      onChange={(e) => updateProcedure(index, 'name', e.target.value)}
                      placeholder="Procedure name"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Frequency</Label>
                      <Input
                        value={proc.frequency || ''}
                        onChange={(e) => updateProcedure(index, 'frequency', e.target.value)}
                        placeholder="e.g., weekly"
                      />
                    </div>
                    <div>
                      <Label>Duration</Label>
                      <Input
                        value={proc.duration || ''}
                        onChange={(e) => updateProcedure(index, 'duration', e.target.value)}
                        placeholder="e.g., 4 weeks"
                      />
                    </div>
                  </div>
                </div>
              ))}
              <Button variant="outline" onClick={addProcedure} className="w-full">
                <Plus className="w-4 h-4 mr-2" />
                Add Procedure
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="actions" className="space-y-4">
            <div className="space-y-4">
              <h3 className="font-medium">Immediate Actions</h3>
              {immediateActions.map((action: string, index: number) => (
                <div key={index} className="flex gap-2">
                  <Input
                    value={action}
                    onChange={(e) => updateImmediateAction(index, e.target.value)}
                    placeholder="Immediate action required"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => removeImmediateAction(index)}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
              <Button variant="outline" onClick={addImmediateAction} className="w-full">
                <Plus className="w-4 h-4 mr-2" />
                Add Immediate Action
              </Button>
            </div>
          </TabsContent>
        </Tabs>

        {/* Doctor Notes */}
        <div className="space-y-2 border-t pt-4">
          <Label htmlFor="modification-notes">Modification Notes</Label>
          <Textarea
            id="modification-notes"
            placeholder="Explain the modifications made and reasoning behind the changes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="resize-none"
          />
        </div>

        <DialogFooter className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isModifying}
          >
            Cancel
          </Button>
          <Button
            onClick={handleModify}
            disabled={isModifying}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {isModifying ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Save & Approve Modifications
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};