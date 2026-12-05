import { HistoricalPdfBatchUpload } from './HistoricalPdfBatchUpload';
export function BulkHistoricalPDFImporter({clinicId,onSaved}:{clinicId:string|null;onSaved?:()=>void}) {
 return clinicId ? <HistoricalPdfBatchUpload key={clinicId} clinicId={clinicId} onSaved={onSaved}/> : <p className="text-sm text-muted-foreground">Select a clinic to import historical PDFs.</p>;
}
