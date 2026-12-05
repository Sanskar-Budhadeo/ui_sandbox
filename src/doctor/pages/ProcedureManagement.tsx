import React, { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, DollarSign, Clock, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useProcedures, ClinicProcedure } from '@/hooks/useProcedures';
import { useProcedureTypes } from '@/hooks/useProcedureTypes';
import { AddEditProcedureDialog } from '@/doctor/components/procedures/AddEditProcedureDialog';
import { useHeaderActionsSafe } from '@/hooks/useHeaderActionsSafe';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export default function ProcedureManagement() {
  const { procedures, isLoading, deleteProcedure, isDeleting, updateProcedure } = useProcedures();
  const { data: procedureTypes } = useProcedureTypes();
  const { setActions, clearActions } = useHeaderActionsSafe();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedProcedure, setSelectedProcedure] = useState<ClinicProcedure | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [procedureToDelete, setProcedureToDelete] = useState<string | null>(null);

  const handleEdit = (procedure: ClinicProcedure) => {
    setSelectedProcedure(procedure);
    setDialogOpen(true);
  };

  const handleAddNew = () => {
    setSelectedProcedure(null);
    setDialogOpen(true);
  };

  // Inject header actions
  useEffect(() => {
    setActions(
      <Button onClick={handleAddNew} className="gap-2">
        <Plus className="h-4 w-4" />
        Add Procedure
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  const handleDeleteClick = (id: string) => {
    setProcedureToDelete(id);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (procedureToDelete) {
      deleteProcedure(procedureToDelete);
      setDeleteDialogOpen(false);
      setProcedureToDelete(null);
    }
  };

  const handleToggleActive = (procedure: ClinicProcedure) => {
    updateProcedure({
      id: procedure.id,
      is_active: !procedure.is_active
    });
  };

  const getProcedureTypeInfo = (procedureTypeId: string | null) => {
    if (!procedureTypeId || !procedureTypes) return null;
    return procedureTypes.find(pt => pt.id === procedureTypeId);
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      'Skin': 'bg-category-skin-light text-category-skin',
      'Hair': 'bg-category-hair-light text-category-hair',
      'Cosmetic': 'bg-category-cosmetic-light text-category-cosmetic',
      'Medical': 'bg-category-medicine-light text-category-medicine'
    };
    return colors[category] || 'bg-muted text-muted-foreground';
  };

  return (
    <div className="space-y-6">
      {/* Procedures Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      ) : procedures.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-heading-5 font-medium text-foreground mb-2">No procedures yet</h3>
            <p className="text-body text-muted-foreground mb-6">
              Get started by creating your first clinic procedure
            </p>
            <Button onClick={handleAddNew}>
              <Plus className="h-4 w-4 mr-2" />
              Add Procedure
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {procedures.map((procedure) => {
            const procedureTypeInfo = getProcedureTypeInfo(procedure.procedure_type_id);
            
            return (
              <Card key={procedure.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <CardTitle className="text-heading-5 line-clamp-1">
                          {procedure.procedure_name}
                        </CardTitle>
                        {!procedure.is_active && (
                          <Badge variant="secondary" className="bg-muted text-muted-foreground text-xs">
                            Inactive
                          </Badge>
                        )}
                      </div>
                      <CardDescription className="line-clamp-2 mt-1">
                        {procedure.procedure_description || 'No description'}
                      </CardDescription>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <Badge 
                        variant="secondary" 
                        className={getCategoryColor(procedure.procedure_category)}
                      >
                        {procedure.procedure_category}
                      </Badge>
                      <div className="flex items-center gap-2">
                        <Label htmlFor={`active-${procedure.id}`} className="text-xs text-muted-foreground cursor-pointer">
                          {procedure.is_active ? 'Active' : 'Inactive'}
                        </Label>
                        <Switch
                          id={`active-${procedure.id}`}
                          checked={procedure.is_active}
                          onCheckedChange={() => handleToggleActive(procedure)}
                        />
                      </div>
                    </div>
                  </div>
                </CardHeader>
                
                <CardContent className="space-y-4">
                  {/* Procedure Type */}
                  {procedureTypeInfo && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Badge variant="outline" className="text-xs">
                        {procedureTypeInfo.type_name}
                      </Badge>
                    </div>
                  )}

                  {/* Duration */}
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    <span>{procedure.duration_minutes} minutes</span>
                  </div>

                  {/* Instructions Summary */}
                  <div className="space-y-2 text-sm">
                    {Array.isArray(procedure.precautions) && procedure.precautions.length > 0 && (
                      <div className="flex items-start gap-2">
                        <span className="text-muted-foreground">Precautions:</span>
                        <span className="font-medium text-foreground">
                          {procedure.precautions.length} items
                        </span>
                      </div>
                    )}
                    {Array.isArray(procedure.pre_procedure_instructions) && procedure.pre_procedure_instructions.length > 0 && (
                      <div className="flex items-start gap-2">
                        <span className="text-muted-foreground">Pre-procedure:</span>
                        <span className="font-medium text-foreground">
                          {procedure.pre_procedure_instructions.length} steps
                        </span>
                      </div>
                    )}
                    {Array.isArray(procedure.post_procedure_instructions) && procedure.post_procedure_instructions.length > 0 && (
                      <div className="flex items-start gap-2">
                        <span className="text-muted-foreground">Post-procedure:</span>
                        <span className="font-medium text-foreground">
                          {procedure.post_procedure_instructions.length} steps
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 pt-2 border-t">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleEdit(procedure)}
                    >
                      <Pencil className="h-3 w-3 mr-1" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10"
                      onClick={() => handleDeleteClick(procedure.id)}
                      disabled={isDeleting}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <AddEditProcedureDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        procedure={selectedProcedure}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Procedure</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this procedure? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
