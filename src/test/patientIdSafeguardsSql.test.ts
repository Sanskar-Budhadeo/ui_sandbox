// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, afterAll, describe, expect, it } from 'vitest';
let db: PGlite;
const clinic = '00000000-0000-4000-8000-000000000001';
const branch = '00000000-0000-4000-8000-000000000002';
const other = '00000000-0000-4000-8000-000000000003';
const actor = '00000000-0000-4000-8000-000000000004';
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION can_manage_clinic_patient_rel(c uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT auth.uid()='${actor}'::uuid AND c='${clinic}'::uuid $$;
    CREATE FUNCTION doctor_in_clinic(u uuid,c uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE TABLE branch_staff(user_id uuid,clinic_id uuid,is_active boolean);
    CREATE TABLE clinics(id uuid,clinic_code text);
    CREATE TABLE clinic_branches(id uuid,clinic_id uuid,branch_code text,is_active boolean);
    CREATE TABLE profiles(id uuid,language_code text);
    CREATE TABLE clinic_patient_id_rules(id uuid DEFAULT gen_random_uuid(),clinic_id uuid,branch_id uuid,pattern text,reset_scope text,sequence_length int,start_number int,sequence_per_branch boolean,is_active boolean);
    CREATE TABLE clinic_patient_id_sequences(clinic_id uuid,branch_id uuid,scope_key text,last_number int,updated_at timestamptz DEFAULT now());
    CREATE UNIQUE INDEX seq_unique ON clinic_patient_id_sequences(clinic_id,coalesce(branch_id,'00000000-0000-0000-0000-000000000000'::uuid),scope_key);
    CREATE TABLE clinic_patient_relationships(id uuid DEFAULT gen_random_uuid(),clinic_id uuid,branch_id uuid,patient_id uuid,clinic_patient_id text,patient_code text,deleted_at timestamptz,updated_at timestamptz DEFAULT now());
    CREATE TABLE appointments(id uuid DEFAULT gen_random_uuid(),clinic_id uuid,patient_id uuid);
    CREATE TABLE audit_logs(clinic_id uuid,user_id uuid,action_type text,entity_type text,entity_id uuid,old_values jsonb,new_values jsonb);`);
  await db.exec(readFileSync('supabase/migrations/20261030115710_856ed5b9-4acb-4443-b06b-e8c6b1e42b10.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/20261030120548_0cbdc6f6-9e0d-4168-9ee0-b7043925cf63.sql','utf8'));
}, 30000);
beforeEach(async () => {
  await db.exec(`TRUNCATE clinics,clinic_branches,clinic_patient_id_rules,clinic_patient_id_sequences,clinic_patient_relationships,appointments,audit_logs;
    SELECT set_config('request.jwt.claim.sub','${actor}',false);
    INSERT INTO clinics VALUES('${clinic}','CL');
    INSERT INTO clinic_branches VALUES('${branch}','${clinic}','PUN',true),('${other}','${clinic}','BAN',true);`);
});
afterAll(async () => { await db?.close(); });
async function rule(perBranch = false) {
  await db.query(`INSERT INTO clinic_patient_id_rules(clinic_id,pattern,reset_scope,sequence_length,start_number,sequence_per_branch,is_active) VALUES($1,$2,'never',4,1,$3,true)`,[clinic,perBranch ? '{BRANCH_CODE}-2610{SEQ:4}' : '2610{SEQ:4}',perBranch]);
}
async function next(b: string) {
  return (await db.query<{code:string}>('SELECT next_clinic_patient_code($1,$2) code',[clinic,b])).rows[0].code;
}
describe('database patient ID safeguards', () => {
  it('uses one unified sequence across branches', async () => {
    await rule(); expect(await next(branch)).toBe('26100001'); expect(await next(other)).toBe('26100002');
  });
  it('uses distinct branch prefixes with independent counters', async () => {
    await rule(true); expect(await next(branch)).toBe('PUN-26100001'); expect(await next(other)).toBe('BAN-26100001');
  });
  it('advances beyond a supplied imported number', async () => {
    await rule(); await db.query('INSERT INTO clinic_patient_relationships(clinic_id,patient_id,clinic_patient_id) VALUES($1,$2,$3)',[clinic,actor,'26100350']);
    expect(await next(branch)).toBe('26100351');
  });
  it('rejects independent counters without branch prefixes', async () => {
    await expect(db.query(`INSERT INTO clinic_patient_id_rules(clinic_id,pattern,sequence_per_branch,is_active) VALUES($1,'{SEQ:4}',true,true)`,[clinic])).rejects.toThrow('requires {BRANCH_CODE}');
  });
  it('rejects case-insensitive duplicate IDs', async () => {
    await db.query('INSERT INTO clinic_patient_relationships(clinic_id,patient_id,clinic_patient_id) VALUES($1,$2,$3)',[clinic,actor,'PUN-42']);
    await expect(db.query('INSERT INTO clinic_patient_relationships(clinic_id,patient_id,clinic_patient_id) VALUES($1,$2,$3)',[clinic,other,'pun-42'])).rejects.toThrow('already assigned');
  });
  it('allows exactly one audited temporary-ID correction', async () => {
    const r = (await db.query<{id:string}>('INSERT INTO clinic_patient_relationships(clinic_id,patient_id,clinic_patient_id,patient_id_is_temporary) VALUES($1,$2,$3,true) RETURNING id',[clinic,actor,'26100042A'])).rows[0];
    await db.query('SELECT revise_temporary_patient_id($1,$2,$3)',[clinic,r.id,'26100043']);
    expect((await db.query('SELECT patient_id_revision_count,patient_id_is_temporary FROM clinic_patient_relationships')).rows).toEqual([{patient_id_revision_count:1,patient_id_is_temporary:false}]);
    expect((await db.query('SELECT * FROM audit_logs')).rows).toHaveLength(1);
    await expect(db.query('SELECT revise_temporary_patient_id($1,$2,$3)',[clinic,r.id,'26100044'])).rejects.toThrow('editable temporary');
    await expect(db.query('UPDATE clinic_patient_relationships SET clinic_patient_id=$1 WHERE id=$2',['26100044',r.id])).rejects.toThrow('already been used');
  });
  it('rejects temporary-ID correction once an appointment exists', async () => {
    const r = (await db.query<{id:string}>('INSERT INTO clinic_patient_relationships(clinic_id,patient_id,clinic_patient_id,patient_id_is_temporary) VALUES($1,$2,$3,true) RETURNING id',[clinic,actor,'26100042A'])).rows[0];
    await db.query('INSERT INTO appointments(clinic_id,patient_id) VALUES($1,$2)',[clinic,actor]);
    await expect(db.query('SELECT revise_temporary_patient_id($1,$2,$3)',[clinic,r.id,'26100043'])).rejects.toThrow('before appointments');
  });
  it('rejects unauthorized correction', async () => {
    await db.exec(`SELECT set_config('request.jwt.claim.sub','${other}',false)`);
    await expect(db.query('SELECT revise_temporary_patient_id($1,$2,$3)',[clinic,other,'42'])).rejects.toThrow('Not authorized');
  });
  it('prevents clearing temporary metadata to bypass appointment locking', async () => {
    const r = (await db.query<{id:string}>('INSERT INTO clinic_patient_relationships(clinic_id,patient_id,clinic_patient_id,patient_id_is_temporary) VALUES($1,$2,$3,true) RETURNING id',[clinic,actor,'26100042A'])).rows[0];
    await db.query('UPDATE clinic_patient_relationships SET patient_id_is_temporary=false,patient_id_revision_count=0 WHERE id=$1',[r.id]);
    expect((await db.query('SELECT patient_id_is_temporary FROM clinic_patient_relationships')).rows).toEqual([{patient_id_is_temporary:true}]);
  });
  it('prevents duplicate branch codes after enabling independent numbering', async () => {
    await rule(true);
    await expect(db.query('UPDATE clinic_branches SET branch_code=$1 WHERE id=$2',['PUN',other])).rejects.toThrow('unique non-empty branch code');
  });
});