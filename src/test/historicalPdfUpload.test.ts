import { describe, expect, it } from 'vitest';
import { applyUploadOutcomes, historicalPdfPath, runUploadPool } from '@/lib/patients/historicalPdfUpload';
import { matchHistoricalPatient, parseHistoricalFilename } from '@/lib/patients/historicalPatientMatching';
describe('PDF-first imports',()=>{
 it('applies coalesced outcomes to a 9000-file queue without losing failures or retries',()=>{
  const files=Array.from({length:9000},(_,i)=>({id:String(i),uploaded:false,name:`${i}.pdf`}));
  const result=applyUploadOutcomes(files,new Map([
   ['0',{id:'0',uploaded:true}],['1',{id:'1',uploaded:false,error:'Retry'}],['8999',{id:'8999',uploaded:true}],
  ]));
  expect(result.filter(f=>f.uploaded)).toHaveLength(2);
  expect(result[1]).toMatchObject({uploaded:false,error:'Retry',name:'1.pdf'});
  expect(result[2]).toBe(files[2]);
  expect(files[0]?.uploaded).toBe(false);
 });
 it('processes all 9000 uploads exactly once with bounded concurrency',async()=>{
  const seen=new Set<number>();let active=0,max=0;
  await runUploadPool(Array.from({length:9000},(_,i)=>i),async i=>{active++;max=Math.max(max,active);await Promise.resolve();seen.add(i);active--;});
  expect(seen.size).toBe(9000);expect(max).toBeLessThanOrEqual(4);
 });
 it('retries use the identical clinic-scoped storage path',()=>{
  expect(historicalPdfPath('clinic-a','batch-a','file-a')).toBe('clinic-a/bulk-history/batch-a/file-a.pdf');
  expect(historicalPdfPath('clinic-b','batch-a','file-a')).not.toBe(historicalPdfPath('clinic-a','batch-a','file-a'));
 });
 it('never selects an ambiguous patient ID',()=>{
  const people=['p1','p2'].map(id=>({id,name:id,clinicPatientId:'CP1',patientCode:'CP1'}));
  expect(matchHistoricalPatient('CP1',people)).toBeNull();
 });
 it.each(['cp1001.pdf', 'CP-1001.pdf', 'CP_1001.pdf'])('matches %s to CP1001 without rewriting the stored ID', name => {
  const patient = { id: 'p1', name: 'Patient', clinicPatientId: 'CP1001', patientCode: 'CP1001' };
  expect(matchHistoricalPatient(parseHistoricalFilename(name).patientIdCode, [patient])?.id).toBe('p1');
  expect(patient.clinicPatientId).toBe('CP1001');
 });
 it('prefers a unique exact ID over a colliding normalized ID', () => {
  const patients = ['CP1001', 'CP-1001'].map((code, i) => ({ id: `p${i}`, name: 'Patient', clinicPatientId: code, patientCode: code }));
  expect(matchHistoricalPatient('CP1001', patients)?.id).toBe('p0');
  expect(matchHistoricalPatient('cp_1001', patients)).toBeNull();
 });
});