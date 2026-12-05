import { BulkProgressDialog } from '@/components/shared/BulkProgressDialog';
import { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Upload, Download, FileSpreadsheet, CheckCircle2, XCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { importOutcome, type ImportResult } from '@/lib/bulkImportResult';

export type AdminEntityType = 'drug' | 'icd_code' | 'hsn_code' | 'procedure_type' | 'lab_category';

export interface ColumnMapping {
  templateColumn: string;
  dbColumn: string;
  required: boolean;
  description?: string;
  transform?: (value: any) => any;
}

export interface ValidationResult {
  row: number;
  status: 'valid' | 'warning' | 'error';
  message?: string;
  data: Record<string, any>;
}

interface AdminBulkUploadDialogProps {
  open: boolean;
  onClose: () => void;
  entityType: AdminEntityType;
  onComplete: () => void;
  templateColumns: ColumnMapping[];
  validateRow: (row: Record<string, any>, rowIndex: number) => ValidationResult;
  importData: (validRows: Record<string, any>[]) => Promise<ImportResult>;
  title?: string;
}

const ENTITY_LABELS: Record<AdminEntityType, string> = {
  drug: 'Drugs',
  icd_code: 'ICD-10 Codes',
  hsn_code: 'HSN Codes',
  procedure_type: 'Procedure Types',
  lab_category: 'Lab Categories',
};

export function AdminBulkUploadDialog({
  open,
  onClose,
  entityType,
  onComplete,
  templateColumns,
  validateRow,
  importData,
  title,
}: AdminBulkUploadDialogProps) {
  const [step, setStep] = useState<'upload' | 'preview' | 'importing' | 'complete'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<Record<string, any>[]>([]);
  const [validationResults, setValidationResults] = useState<ValidationResult[]>([]);
  const [importProgress, setImportProgress] = useState(0);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const resetState = () => {
    setStep('upload');
    setFile(null);
    setParsedData([]);
    setValidationResults([]);
    setImportProgress(0);
    setImportResult(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([templateColumns.map(col => col.templateColumn)]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, `${entityType}_upload_template.xlsx`);
    toast.success('Template downloaded');
  };

  const parseFile = async (uploadedFile: File) => {
    try {
      const data = await uploadedFile.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      if (jsonData.length === 0) {
        toast.error('No data found in file');
        return;
      }

      const dataToProcess = jsonData;

      setParsedData(dataToProcess);

      // Validate each row
      const results = dataToProcess.map((row, index) =>
        validateRow(row as Record<string, any>, index + 2) // +2 because Excel is 1-indexed and we skip header
      );
      setValidationResults(results);

      setStep('preview');
    } catch (error) {
      console.error('Error parsing file:', error);
      toast.error('Failed to parse file. Please check the format.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (uploadedFile) {
      setFile(uploadedFile);
      parseFile(uploadedFile);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && (droppedFile.name.endsWith('.xlsx') || droppedFile.name.endsWith('.csv'))) {
      setFile(droppedFile);
      parseFile(droppedFile);
    } else {
      toast.error('Please upload an Excel (.xlsx) or CSV file');
    }
  }, []);

  const handleImport = async () => {
    const validRows = validationResults
      .filter((r) => r.status !== 'error')
      .map((r) => ({ ...r.data, __source_row: r.row }));

    if (validRows.length === 0) {
      toast.error('No valid rows to import');
      return;
    }

    setStep('importing');

    const interval = setInterval(() => {
        setImportProgress((prev) => Math.min(prev + 10, 90));
      }, 200);
    try {
      const result = await importData(validRows);

      setImportProgress(100);
      setImportResult(result);
      setStep('complete');

      if (result.success > 0) {
        toast.success(`Successfully imported ${result.success} ${ENTITY_LABELS[entityType]}`);
        onComplete();
      } else if (result.failed > 0) {
        toast.error(`Import failed: ${result.failed} row(s) could not be saved. See errors below.`);
      }
    } catch (error) {
      console.error('Import error:', error);
      toast.error('Import interrupted. Check saved records before retrying.');
      setStep('preview');
    } finally { clearInterval(interval); }
  };

  const validCount = validationResults.filter((r) => r.status === 'valid').length;
  const warningCount = validationResults.filter((r) => r.status === 'warning').length;
  const errorCount = validationResults.filter((r) => r.status === 'error').length;

  return (
    <>
    <BulkProgressDialog open={open && step === 'importing'} title="Importing records…" progress={importProgress} />
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && step !== 'importing' && handleClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            {title || `Bulk Upload ${ENTITY_LABELS[entityType]}`}
          </DialogTitle>
        </DialogHeader>

        {step === 'upload' && (
          <div className="space-y-6 py-4">
            <div className="flex justify-end">
              <Button variant="outline" onClick={downloadTemplate}>
                <Download className="h-4 w-4 mr-2" />
                Download Template
              </Button>
            </div>

            <div
              className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
                isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-lg font-medium mb-2">Drag & drop your Excel file here</p>
              <p className="text-sm text-muted-foreground mb-4">or click to browse</p>
              <Label htmlFor="admin-file-upload" className="cursor-pointer">
                <Input
                  id="admin-file-upload"
                  type="file"
                  accept=".xlsx,.csv"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <Button variant="secondary" asChild>
                  <span>Select File</span>
                </Button>
              </Label>
            </div>

            <div className="text-sm text-muted-foreground">
              <p className="font-medium mb-2">Required Columns:</p>
              <div className="flex flex-wrap gap-2">
                {templateColumns
                  .filter((c) => c.required)
                  .map((col) => (
                    <Badge key={col.templateColumn} variant="outline">
                      {col.templateColumn}
                    </Badge>
                  ))}
              </div>
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4 flex-1 min-h-0 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between">
              <div className="flex gap-4">
                <Badge variant="default" className="bg-scoring-excellent">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  {validCount} Valid
                </Badge>
                {warningCount > 0 && (
                  <Badge variant="secondary" className="bg-scoring-average text-white">
                    <AlertTriangle className="h-3 w-3 mr-1" />
                    {warningCount} Warnings
                  </Badge>
                )}
                {errorCount > 0 && (
                  <Badge variant="destructive">
                    <XCircle className="h-3 w-3 mr-1" />
                    {errorCount} Errors
                  </Badge>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={resetState}>
                Upload Different File
              </Button>
            </div>

            {errorCount > 0 && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  {errorCount} row(s) have errors and will be skipped during import.
                </AlertDescription>
              </Alert>
            )}

            <ScrollArea className="flex-1 border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Row</TableHead>
                    <TableHead className="w-24">Status</TableHead>
                    <TableHead>Message</TableHead>
                    {templateColumns.slice(0, 4).map((col) => (
                      <TableHead key={col.templateColumn}>{col.templateColumn}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {validationResults.map((result, idx) => (
                    <TableRow
                      key={idx}
                      className={
                        result.status === 'error'
                          ? 'bg-destructive/10'
                          : result.status === 'warning'
                          ? 'bg-scoring-average/10'
                          : ''
                      }
                    >
                      <TableCell>{result.row}</TableCell>
                      <TableCell>
                        {result.status === 'valid' && (
                          <CheckCircle2 className="h-4 w-4 text-scoring-excellent" />
                        )}
                        {result.status === 'warning' && (
                          <AlertTriangle className="h-4 w-4 text-scoring-average" />
                        )}
                        {result.status === 'error' && (
                          <XCircle className="h-4 w-4 text-destructive" />
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {result.message || '-'}
                      </TableCell>
                      {templateColumns.slice(0, 4).map((col) => (
                        <TableCell key={col.templateColumn} className="max-w-[150px] truncate">
                          {String(result.data[col.templateColumn] || '-')}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </div>
        )}

        {step === 'importing' && (
          <div className="py-12 text-center">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary mb-4" />
            <p className="text-lg font-medium mb-4">Importing {ENTITY_LABELS[entityType]}...</p>
            <Progress value={importProgress} className="w-64 mx-auto" />
            <p className="text-sm text-muted-foreground mt-2">{importProgress}% complete</p>
          </div>
        )}

        {step === 'complete' && importResult && (
          <div className="py-12 text-center">
            {importOutcome(importResult) === 'complete' ? <CheckCircle2 className="h-16 w-16 mx-auto text-scoring-excellent mb-4" /> : <AlertTriangle className="h-16 w-16 mx-auto text-destructive mb-4" />}
            <p className="text-xl font-medium mb-2">{importOutcome(importResult) === 'failed' ? 'Import Failed' : importOutcome(importResult) === 'partial' ? 'Import Partially Complete' : 'Import Complete'}</p>
            <div className="flex justify-center gap-6 text-sm">
              <span className="text-scoring-excellent">✓ {importResult.success} imported successfully</span>
              {importResult.failed > 0 && (
                <span className="text-destructive">✗ {importResult.failed} failed</span>
              )}
            </div>
            {!!importResult.errors?.length && <div className="mt-4 text-left space-y-2 max-h-48 overflow-auto" role="alert">
              {importResult.errors.map((error, index) => <p key={index} className="text-sm text-destructive">Row {error.row}: {error.message}</p>)}
            </div>}
            {!!importResult.errors?.length && <Button className="mt-4" variant="outline" onClick={() => {
              const book = XLSX.utils.book_new();
              XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(importResult.errors ?? []), 'Errors');
              XLSX.writeFile(book, `${entityType}_import_errors.xlsx`);
            }}><Download className="mr-2 h-4 w-4" />Download error report</Button>}
          </div>
        )}

        <DialogFooter>
          {step === 'upload' && (
            <Button variant="outline" onClick={handleClose}>
              Cancel
            </Button>
          )}
          {step === 'preview' && (
            <>
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button onClick={handleImport} disabled={validCount === 0}>
                Import {validCount} {ENTITY_LABELS[entityType]}
              </Button>
            </>
          )}
          {step === 'complete' && <Button onClick={handleClose}>Done</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
