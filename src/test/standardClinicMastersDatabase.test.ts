// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, afterAll, expect, it } from 'vitest';
let db: PGlite;
const clinic='00000000-0000-4000-8000-000000000001', doctor='00000000-0000-4000-8000-000000000002', stranger='00000000-0000-4000-8000-000000000003';
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('app.actor',true),'')::uuid$$;
 CREATE TABLE clinics(id uuid PRIMARY KEY); INSERT INTO clinics VALUES('${clinic}');
 CREATE TABLE clinic_admins(user_id uuid,clinic_id uuid); INSERT INTO clinic_admins VALUES('${doctor}','${clinic}');
 CREATE TABLE doctor_profiles(user_id uuid,clinic_id uuid,is_clinic_owner bool); INSERT INTO doctor_profiles VALUES('${doctor}','${clinic}',true);
 CREATE FUNCTION is_super_admin(uuid) RETURNS bool LANGUAGE sql AS $$SELECT false$$;
 CREATE FUNCTION is_clinic_admin(uuid,uuid) RETURNS bool LANGUAGE sql AS $$SELECT $1='${doctor}'::uuid AND $2='${clinic}'::uuid$$;
 CREATE FUNCTION is_clinic_owner(uuid,uuid) RETURNS bool LANGUAGE sql AS $$SELECT false$$;
 CREATE FUNCTION can_manage_clinic_row(uuid) RETURNS bool LANGUAGE sql AS $$SELECT auth.uid()='${doctor}'::uuid AND $1='${clinic}'::uuid$$;
 CREATE FUNCTION update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN NEW.updated_at:=now();RETURN NEW;END$$;
 CREATE TABLE clinic_procedures(id uuid DEFAULT gen_random_uuid(),clinic_id uuid,doctor_id uuid,procedure_name text,procedure_category text,procedure_description text,duration_minutes int,is_active bool,base_price numeric,deleted_at timestamptz,consent_template_id uuid);
 CREATE TABLE medications(id uuid DEFAULT gen_random_uuid(),clinic_id uuid,doctor_id uuid,name text,generic_name text,category text,instructions text,is_active bool,approval_status text,submitted_by uuid,deleted_at timestamptz);
 CREATE TABLE lab_test_catalog(id uuid DEFAULT gen_random_uuid(),clinic_id uuid,test_name text,category text,description text,sample_type text,instructions text,is_active bool,price numeric);
 CREATE TABLE procedure_care_messages(id uuid DEFAULT gen_random_uuid(),clinic_id uuid,procedure_id uuid,phase text,offset_days int,message text,sort_order int,source text,created_by uuid);
 CREATE TABLE consent_templates(id uuid DEFAULT gen_random_uuid(),clinic_id uuid,procedure_id uuid,template_name text,template_content jsonb,signature_requirements jsonb,is_active bool);
 CREATE TABLE intake_form_templates(id uuid DEFAULT gen_random_uuid(),clinic_id uuid,procedure_id uuid,form_name text,form_type text,sections jsonb,is_active bool,created_by uuid);
 CREATE TABLE audit_logs(clinic_id uuid,user_id uuid,action_type text,entity_type text,new_values jsonb);`);
 for(const f of readdirSync('supabase/migrations').filter(f=>/^20261118144(329|415|\d+)/.test(f)).sort()) await db.exec(readFileSync(`supabase/migrations/${f}`,'utf8'));
 await db.exec(`SELECT set_config('app.actor','${doctor}',false);`);
},30000);
afterAll(async()=>{await db.close();});
const run=(ids:string[],actor=doctor)=>db.query('SELECT seed_clinic_standard_masters($1,$2::uuid[],$3)',[clinic,ids,actor]);
it('creates inactive clinic copies and never overwrites a clinic edit on reload',async()=>{
 const {rows}=await db.query<{id:string}>("SELECT id FROM standard_clinic_masters WHERE name='Glycolic Facial Peel'");
 const id=rows[0]?.id; if(!id) throw Error('Missing starter');
 await run([id]);
 expect((await db.query('SELECT is_active,base_price FROM clinic_procedures')).rows).toEqual([{is_active:false,base_price:'0'}]);
 await db.exec("UPDATE clinic_procedures SET procedure_name='My clinic peel',base_price=2500");
 await run([id]);
 expect((await db.query('SELECT procedure_name,base_price FROM clinic_procedures')).rows).toEqual([{procedure_name:'My clinic peel',base_price:'2500'}]);
});
it('loads multiple timed care messages without modifying existing messages',async()=>{
 const {rows}=await db.query<{id:string}>("SELECT id FROM standard_clinic_masters WHERE kind='procedure' AND name='Microneedling'");
 const pid=rows[0]?.id; if(!pid) throw Error('Missing starter');
 await db.query("UPDATE standard_clinic_masters SET is_published=true WHERE procedure_id=$1 AND kind='pre'",[pid]);
 await db.query("INSERT INTO standard_clinic_masters(kind,name,procedure_id,content,is_published) VALUES('pre','Microneedling day 3',$1,'{\"offset_days\":3,\"message\":\"Contact your clinic\"}',true)",[pid]);
 await run([pid]);
 expect((await db.query('SELECT offset_days FROM procedure_care_messages ORDER BY offset_days')).rows).toEqual([{offset_days:1},{offset_days:3}]);
});
it('rejects unauthorized clinic loading and wrong-clinic doctors',async()=>{
 const {rows}=await db.query<{id:string}>("SELECT id FROM standard_clinic_masters WHERE kind='procedure' LIMIT 1");
 const id=rows[0]?.id; if(!id) throw Error('Missing starter');
 await expect(run([id],stranger)).rejects.toThrow('doctor belonging');
 await db.exec(`SELECT set_config('app.actor','${stranger}',false)`);
 await expect(run([id])).rejects.toThrow('No access');
 await db.exec(`SELECT set_config('app.actor','${doctor}',false)`);
});
it('protects draft masters and prevents anonymous catalog access',async()=>{
 expect((await db.query("SELECT count(*)::int count FROM standard_clinic_masters WHERE kind='consent' AND is_published")).rows).toEqual([{count:0}]);
 expect((await db.query("SELECT has_table_privilege('anon','standard_clinic_masters','SELECT') allowed")).rows).toEqual([{allowed:false}]);
});
