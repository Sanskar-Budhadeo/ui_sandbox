import { describe, it, expect } from 'vitest';
import { correctionInputs } from '@/clinic-admin/lib/importCorrections';
import type { ClassifiedPatientRow } from '@/clinic-admin/lib/patientImportDeduplicator';
const row:ClassifiedPatientRow={index:2,name:'Patient A',clinicPatientId:'CP1001',phone:'9876543210',birthDate:'1990-01-01',status:'duplicate',statusReason:'Exists',action:'skip'};
describe('explicit incomplete patient correction inputs',()=>{
 it('accepts a valid existing-ID row without converting it to a new import',()=>{expect(correctionInputs([row])).toHaveLength(1);expect(row.action).toBe('skip');});
 it('rejects invalid rows and missing DOB',()=>{expect(correctionInputs([{...row,status:'invalid'},{...row,index:3,clinicPatientId:'CP2',birthDate:null}])).toEqual([]);});
 it('rejects every repeated sheet ID',()=>{expect(correctionInputs([row,{...row,index:3,clinicPatientId:'cp1001'}])).toEqual([]);});
 it('never selects a target using phone without an exact ID',()=>{expect(correctionInputs([{...row,clinicPatientId:undefined}])).toEqual([]);});
});