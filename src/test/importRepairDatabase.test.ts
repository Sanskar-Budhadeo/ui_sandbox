// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
let db: PGlite;
const clinic='00000000-0000-4000-8000-000000000001', actor='00000000-0000-4000-8000-000000000002', patient='00000000-0000-4000-8000-000000000003', batch='00000000-0000-4000-8000-000000000004', file='00000000-0000-4000-8000-000000000005';
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth; CREATE SCHEMA cron; CREATE SCHEMA net;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 CREATE FUNCTION is_clinic_admin(uuid,uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT $1='${actor}'::uuid AND $2='${clinic}'::uuid $$;
 CREATE FUNCTION normalize_phone(text) RETURNS text LANGUAGE sql AS $$ SELECT nullif($1,'') $$;
 CREATE TABLE profiles(id uuid PRIMARY KEY,full_name text,birth_date date,phone text,email text,updated_at timestamptz);
 CREATE TABLE clinic_patient_relationships(clinic_id uuid,patient_id uuid,clinic_patient_id text,patient_code text,deleted_at timestamptz);
 CREATE TABLE historical_pdf_batches(id uuid PRIMARY KEY,clinic_id uuid,doctor_id uuid,submitted_by uuid,status text,processor_url text,processor_key text,created_at timestamptz);
 CREATE TABLE historical_pdf_files(id uuid PRIMARY KEY,batch_id uuid,patient_id uuid,job_id uuid,status text,storage_path text,file_name text);
 CREATE TABLE historical_import_jobs(id uuid,status text);
 CREATE TABLE historical_pdf_processor(paused_reason text);
 CREATE TABLE patient_documents(id uuid PRIMARY KEY,patient_id uuid,clinic_id uuid,doctor_id uuid,document_name text,document_type text,document_category text,file_url text,mime_type text,source text,is_active boolean);
 CREATE TABLE audit_logs(clinic_id uuid,user_id uuid,action_type text,entity_type text,entity_id uuid,old_values jsonb,new_values jsonb,metadata jsonb);
 CREATE TABLE cron.job(jobid bigint,jobname text);
 CREATE TABLE dispatched(url text);
 CREATE FUNCTION cron.unschedule(bigint) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
 CREATE FUNCTION net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer) RETURNS bigint LANGUAGE plpgsql AS $$ BEGIN INSERT INTO dispatched VALUES(url); RETURN 1; END $$;
 CREATE FUNCTION historical_pdf_command(text,uuid,uuid,uuid,jsonb,uuid,uuid) RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$;
 CREATE TABLE preparations(batch_id uuid);
 CREATE FUNCTION prepare_historical_pdf_jobs(uuid) RETURNS jsonb LANGUAGE plpgsql AS $$ BEGIN INSERT INTO preparations VALUES($1); RETURN '{"prepared":50}'::jsonb; END $$;`);
 await db.exec(readFileSync('supabase/migrations/20261104084520_37a4402f-e611-4454-8f9f-dad4521bf75a.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/20261104084642_ad9c928a-f618-43ee-845f-c30b26e7ee9b.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/20261105030156_0f233fe0-480d-47e2-9ca1-2df81aaec8e6.sql','utf8'));
},30000);
afterAll(async()=>{await db.close();});
beforeEach(async()=>{
 await db.exec(`TRUNCATE profiles,clinic_patient_relationships,historical_pdf_batches,historical_pdf_files,patient_documents,audit_logs,dispatched,preparations;
 SELECT set_config('request.jwt.claim.sub','${actor}',false);
 INSERT INTO profiles VALUES('${patient}','Patient A',NULL,NULL,'patient_abc@example.com',now());
 INSERT INTO clinic_patient_relationships VALUES('${clinic}','${patient}','CP1001','CP1001',NULL);
 INSERT INTO historical_pdf_batches VALUES('${batch}','${clinic}','${actor}','${actor}','ready','https://example.invalid/worker','public-key',now());`);
});
const input={clinic_patient_id:'CP1001',full_name:'Patient A',birth_date:'1990-01-01',phone:'9876543210',email:'real@example.com'};
async function correct(row:object,apply=false){return (await db.query<{r: {status:string;before:object;changes:object;error?:string}[]}>('SELECT correct_incomplete_import_patients($1,$2::jsonb,$3) r',[clinic,JSON.stringify([row]),apply])).rows[0].r[0];}
it('fixes the ambiguous tick alias and dispatches queued uploaded work',async()=>{
 await db.exec(`INSERT INTO historical_pdf_files VALUES('${file}','${batch}',NULL,NULL,'uploaded','${clinic}/bulk-history/${batch}/${file}.pdf','CP1001.pdf'); SELECT historical_pdf_tick();`);
 expect((await db.query('SELECT * FROM dispatched')).rows).toHaveLength(1);
});
it('prepares 50 jobs synchronously on start',async()=>{
 const r=await db.query<{r:{prepared:number}}>('SELECT historical_pdf_server_command($1,$2,$3,$4) r',[actor,'start',clinic,batch]);
 expect(r.rows[0].r.prepared).toBe(50); expect((await db.query('SELECT * FROM preparations')).rows).toHaveLength(1);
});
it('registers the original PDF before OCR and does not duplicate it on retry',async()=>{
 await db.exec(`INSERT INTO historical_pdf_files VALUES('${file}','${batch}','${patient}',NULL,'uploaded','${clinic}/bulk-history/${batch}/${file}.pdf','CP1001.pdf'); UPDATE historical_pdf_files SET patient_id=patient_id WHERE id='${file}';`);
 const docs=await db.query<{file_url:string;patient_id:string}>('SELECT file_url,patient_id FROM patient_documents');
 expect(docs.rows).toEqual([{file_url:`historical-records/${clinic}/bulk-history/${batch}/${file}.pdf`,patient_id:patient}]);
});
it('rejects a PDF linked to a different clinic',async()=>{
 await expect(db.exec(`INSERT INTO historical_pdf_files VALUES('${file}','${batch}','${actor}',NULL,'uploaded','${clinic}/bulk-history/${batch}/${file}.pdf','CP1001.pdf')`)).rejects.toThrow('Patient not linked');
});
it('requires preview and audits corrections atomically',async()=>{
 const preview=await correct(input); expect(preview.status).toBe('review');
 expect((await db.query('SELECT * FROM audit_logs')).rows).toHaveLength(0);
 const result=await correct({...input,expected:preview.before},true); expect(result.status).toBe('updated');
 expect((await db.query('SELECT birth_date,phone,email FROM profiles')).rows).toEqual([{birth_date:new Date('1990-01-01'),phone:'9876543210',email:'real@example.com'}]);
 expect((await db.query('SELECT action_type FROM audit_logs')).rows).toEqual([{action_type:'import_incomplete_profile_corrected'}]);
});
it('keeps valid demographics unchanged',async()=>{
 await db.exec(`UPDATE profiles SET birth_date='1980-01-01',phone='9123456789',email='original@example.com'`);
 expect((await correct(input)).status).toBe('unchanged');
});
it('previews and applies explicitly reviewed replacement of an incorrect valid DOB and email',async()=>{
 await db.exec(`UPDATE profiles SET birth_date='1980-01-01',phone='9123456789',email='original@example.com'`);
 const row={...input,overwrite_reviewed:true}; const preview=await correct(row);
 expect(preview.changes).toEqual({birth_date:'1990-01-01',phone:'9876543210',email:'real@example.com'});
 expect((await correct({...row,expected:preview.before},true)).status).toBe('updated');
 expect((await db.query('SELECT email FROM profiles')).rows).toEqual([{email:'real@example.com'}]);
});
it('accepts salutations and repeated whitespace but not different names',async()=>{
 expect((await correct({...input,full_name:'Dr. Patient   A'})).status).toBe('review');
 expect((await correct({...input,full_name:'Dr. Patient B'})).status).toBe('error');
});
it('rejects changed data after preview',async()=>{
 const preview=await correct(input); await db.exec(`UPDATE profiles SET phone='9123456789'`);
 expect((await correct({...input,expected:preview.before},true)).error).toContain('changed since preview');
 expect((await db.query('SELECT * FROM audit_logs')).rows).toHaveLength(0);
});
it('does not target patients by name or phone when the clinic ID differs',async()=>{expect((await correct({...input,clinic_patient_id:'UNKNOWN'})).status).toBe('error');});
it('rejects name mismatch and malformed DOB before writes',async()=>{
 expect((await correct({...input,full_name:'Another person'})).status).toBe('error');
 expect((await correct({...input,birth_date:'1990-02-31'})).status).toBe('error');
 expect((await db.query('SELECT * FROM audit_logs')).rows).toHaveLength(0);
});
it('fails closed for profiles shared with another clinic',async()=>{
 await db.exec(`INSERT INTO clinic_patient_relationships VALUES('${actor}','${patient}','OTHER','OTHER',NULL)`);
 expect((await correct(input)).error).toContain('another clinic');
});
it('fails closed without an administrator session',async()=>{
 await db.exec(`SELECT set_config('request.jwt.claim.sub','',false)`);
 await expect(correct(input)).rejects.toThrow('administrator access');
});