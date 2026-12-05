import { useState, useCallback } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { ProcedureTypesManager } from '@/shared/components/clinical-masters/ProcedureTypesManager';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Upload } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';
import { supabase } from '@/integrations/supabase/client';

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Type Name', required: true, description: 'Name of the procedure type' },
  { templateColumn: 'Type Code', required: true, description: 'Unique code' },
  { templateColumn: 'Description', required: false },
  { templateColumn: 'Category', required: false, description: 'e.g. skin, hair, body' },
];

export default function MasterProcedureTypes() {
  const { clinic, loading } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const validateRow = useCallback((row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Type Name']?.trim()) return { row: rowIndex, status: 'error', message: 'Type Name is required', data: row };
    if (!row['Type Code']?.trim()) return { row: rowIndex, status: 'error', message: 'Type Code is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  }, []);

  const importData = useCallback(async (validRows: Record<string, any>[]) => {
    const records = validRows.map(r => ({
      type_name: r['Type Name']?.trim(),
      type_code: r['Type Code']?.trim().toUpperCase(),
      description: r['Description']?.trim() || null,
      analysis_category: r['Category']?.trim().toLowerCase() || null,
      clinic_id: clinic?.id,
    }));
    const { error } = await supabase.from('procedure_types' as any).insert(records as any);
    if (error) throw error;
    return { success: records.length, failed: 0 };
  }, [clinic?.id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!clinic) return null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Procedure Types</CardTitle>
            <CardDescription>Define the types/categories of procedures offered by the clinic</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <BranchSelect value={selectedBranchId} onChange={() => {}} />
            <Button variant="outline" onClick={() => setShowBulkUpload(true)} size="sm">
              <Upload className="h-4 w-4 mr-1" /> Bulk Upload
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-4">
          <AiGenerateButton
            masterType="procedure_type"
            placeholder="e.g. Chemical peel procedure type"
            buttonLabel="AI Auto-Fill Type"
            onGenerated={() => {
              // ProcedureTypesManager manages its own form; AI hint shown as guidance
              setRefreshKey(k => k + 1);
            }}
          />
        </div>
        <ProcedureTypesManager key={refreshKey} clinicId={clinic.id} branchId={selectedBranchId} />
      </CardContent>

      <BulkUploadDialog
        open={showBulkUpload}
        onClose={() => setShowBulkUpload(false)}
        entityType="procedure_type"
        clinicId={clinic.id}
        branchId={selectedBranchId || null}
        onComplete={() => setRefreshKey(k => k + 1)}
        templateColumns={BULK_COLUMNS}
        validateRow={validateRow}
        importData={importData}
      />
    </Card>
  );
}
