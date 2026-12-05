// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
let db: PGlite;
const clinic = '00000000-0000-4000-8000-000000000001';
const actor = '00000000-0000-4000-8000-000000000002';
const patient = '00000000-0000-4000-8000-000000000003';
const rel = '00000000-0000-4000-8000-000000000004';
const otp = '00000000-0000-4000-8000-000000000005';
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE SCHEMA cron;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION can_manage_clinic_patient_rel(c uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT auth.uid()='${actor}'::uuid AND c='${clinic}'::uuid $$;
    CREATE TABLE cron.job(jobid bigint,jobname text);
    CREATE FUNCTION cron.schedule(text,text,text) RETURNS bigint LANGUAGE plpgsql AS $$ BEGIN INSERT INTO cron.job VALUES (1,$1); RETURN 1; END $$;
    CREATE FUNCTION cron.unschedule(bigint) RETURNS boolean LANGUAGE plpgsql AS $$ BEGIN DELETE FROM cron.job WHERE jobid=$1; RETURN true; END $$;
    CREATE TABLE profiles(id uuid PRIMARY KEY, full_name text);
    CREATE TABLE clinic_patient_relationships(id uuid PRIMARY KEY,clinic_id uuid,patient_id uuid,clinic_patient_id text,patient_code text);
    CREATE TABLE doctor_profiles(user_id uuid,clinic_id uuid);
    CREATE TABLE doctor_patient_relationships(id uuid PRIMARY KEY,patient_id uuid,doctor_id uuid);
    CREATE TABLE historical_files(id uuid PRIMARY KEY,patient_id uuid,clinic_id uuid,file_url text);
    CREATE TABLE historical_file_parts(id uuid PRIMARY KEY,file_id uuid REFERENCES historical_files(id) ON DELETE CASCADE,body text);
    CREATE TABLE archived_clinic_patients(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),clinic_id uuid,patient_id uuid,clinic_patient_id text,relationship jsonb,records jsonb,reason text,archived_by uuid);
    CREATE TABLE audit_logs(clinic_id uuid,user_id uuid,action_type text,entity_type text,entity_id uuid,old_values jsonb,new_values jsonb,metadata jsonb);
    CREATE TABLE appointments(id uuid PRIMARY KEY, patient_id uuid, clinic_id uuid, status text, appointment_date timestamptz, doctor_id uuid, is_locked boolean, deleted_at timestamptz, deletion_reason text);
    CREATE TABLE appointment_logs(id uuid DEFAULT gen_random_uuid(),appointment_id uuid REFERENCES appointments(id) ON DELETE CASCADE,action text,action_details text,old_value jsonb,new_value jsonb,performed_by uuid,performed_by_name text);
    CREATE TABLE admin_action_otps(id uuid,user_id uuid,clinic_id uuid,purpose text,verified_at timestamptz,session_expires_at timestamptz);
    INSERT INTO profiles VALUES('${patient}');
    INSERT INTO admin_action_otps VALUES('${otp}','${actor}','${clinic}','bulk_patient_archive',now(),now()+interval '15 minutes');`);
  await db.exec(readFileSync('supabase/migrations/20261029193426_446dcced-dd87-47d8-8a83-0598a59671f1.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/20261029193553_92162238-a7b8-4e69-93c5-afe1b00c4deb.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/20261030044136_2e021035-5411-47be-95b1-5f07d0e155a3.sql','utf8'));
  await db.exec('CREATE TRIGGER appointment_audit_trigger AFTER INSERT OR UPDATE OR DELETE ON appointments FOR EACH ROW EXECUTE FUNCTION log_appointment_changes()');
}, 30000);
afterAll(async () => { await db?.close(); });
async function seed() {
  await db.exec(`TRUNCATE cleanup_private.patient_cleanup_items,cleanup_private.patient_cleanup_jobs,archived_clinic_patients,audit_logs,historical_file_parts,historical_files,clinic_patient_relationships,cron.job,appointments,appointment_logs;
    SELECT set_config('request.jwt.claim.sub','${actor}',false);
    INSERT INTO clinic_patient_relationships VALUES('${rel}','${clinic}','${patient}','26100009','26100009');
    INSERT INTO historical_files VALUES('${rel}','${patient}','${clinic}','private/file.pdf');
    INSERT INTO historical_file_parts VALUES('${rel}','${rel}','signed answers');`);
}
async function start() { return (await db.query<{ id: string }>('SELECT public.start_patient_cleanup($1,$2::uuid[],$3) id',[clinic,[patient],otp])).rows[0].id; }
describe('durable secured cleanup', () => {
  it('archives a no-show appointment and its child logs without the deleted-parent foreign key error', async () => {
    await seed();
    await db.exec(`INSERT INTO appointments(id,patient_id,clinic_id,status) VALUES('${rel}','${patient}','${clinic}','no_show')`);
    await start();
    await db.exec('SELECT public.process_patient_cleanup()');
    expect((await db.query('SELECT status,error FROM cleanup_private.patient_cleanup_items')).rows).toEqual([{ status: 'archived', error: null }]);
    expect((await db.query('SELECT * FROM appointments')).rows).toHaveLength(0);
    const archive = (await db.query<{records: Record<string, unknown[]>}>('SELECT records FROM archived_clinic_patients')).rows[0];
    expect(archive.records.appointments).toHaveLength(1);
    expect(archive.records.appointment_logs).toHaveLength(1);
    const audit = (await db.query<{entity_id: string; old_values: {status: string}}>("SELECT entity_id,old_values FROM audit_logs WHERE action_type='hard_deleted'")).rows;
    expect(audit).toHaveLength(1);
    expect(audit[0].entity_id).toBe(rel);
    expect(audit[0].old_values.status).toBe('no_show');
  });
  it('requires a verified OTP or password session', async () => {
    await seed();
    await expect(db.query('SELECT public.start_patient_cleanup($1,$2::uuid[],$3)',[clinic,[patient],rel])).rejects.toThrow('Verification expired');
  });
  it('rejects another clinic', async () => {
    await seed();
    await expect(db.query('SELECT public.start_patient_cleanup($1,$2::uuid[],$3)',[patient,[patient],otp])).rejects.toThrow('Not allowed');
  });
  it('archives dependent records, frees the ID, keeps the global profile and stops after drain', async () => {
    await seed(); const job = await start();
    expect(await start()).toBe(job);
    await db.exec('SELECT public.process_patient_cleanup()');
    const archives = (await db.query<{ records: Record<string, unknown[]>; archived_by: string }>('SELECT records,archived_by FROM archived_clinic_patients')).rows;
    expect(archives).toHaveLength(1);
    expect(archives[0].records.historical_files).toHaveLength(1);
    expect(archives[0].records.historical_file_parts).toHaveLength(1);
    expect(archives[0].archived_by).toBe(actor);
    expect((await db.query('SELECT * FROM clinic_patient_relationships')).rows).toHaveLength(0);
    expect((await db.query('SELECT * FROM historical_files')).rows).toHaveLength(0);
    expect((await db.query('SELECT * FROM profiles')).rows).toHaveLength(1);
    expect((await db.query('SELECT * FROM cron.job')).rows).toHaveLength(0);
    expect((await db.query('SELECT status FROM cleanup_private.patient_cleanup_jobs')).rows).toEqual([{ status: 'completed' }]);
  });
  it('rolls back the archive and patient deletion when a deletion fails', async () => {
    await seed(); await start();
    await db.exec(`CREATE FUNCTION block_history_delete() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Historical record locked'; END $$;
      CREATE TRIGGER block_history BEFORE DELETE ON historical_files FOR EACH ROW EXECUTE FUNCTION block_history_delete();`);
    await db.exec('SELECT public.process_patient_cleanup()');
    expect((await db.query('SELECT * FROM clinic_patient_relationships')).rows).toHaveLength(1);
    expect((await db.query('SELECT * FROM archived_clinic_patients')).rows).toHaveLength(0);
    expect((await db.query('SELECT status,error FROM cleanup_private.patient_cleanup_items')).rows).toEqual([{ status: 'failed', error: 'Historical record locked' }]);
    await db.exec('DROP TRIGGER block_history ON historical_files');
  });
});
describe('immediate cleanup start', () => {
  beforeAll(async () => {
    await db.exec(readFileSync('supabase/migrations/20261031082846_3348812e-9add-4217-b200-bb1ef972bdd4.sql', 'utf8'));
  });
  it('archives the first batch before the start call returns and stops after drain', async () => {
    await seed(); await start();
    expect((await db.query('SELECT status FROM cleanup_private.patient_cleanup_items')).rows).toEqual([{ status: 'archived' }]);
    expect((await db.query('SELECT * FROM cron.job')).rows).toHaveLength(0);
    expect((await db.query('SELECT * FROM profiles')).rows).toHaveLength(1);
  });
  it('resumes an identical active selection but rejects a different selection', async () => {
    await seed();
    const job = '00000000-0000-4000-8000-000000000006';
    await db.exec(`INSERT INTO cleanup_private.patient_cleanup_jobs(id,clinic_id,requested_by,reason,total) VALUES('${job}','${clinic}','${actor}','test active queue',1);
      INSERT INTO cleanup_private.patient_cleanup_items(job_id,clinic_id,subject_id,relationship_id,freed_id) VALUES('${job}','${clinic}','${patient}','${rel}','26100009');`);
    expect(await start()).toBe(job);
    await expect(db.query('SELECT public.start_patient_cleanup($1,$2::uuid[],$3)', [clinic, [rel], otp])).rejects.toThrow('A different cleanup is already running');
    expect((await db.query('SELECT status FROM cleanup_private.patient_cleanup_items')).rows).toEqual([{ status: 'pending' }]);
  });
});