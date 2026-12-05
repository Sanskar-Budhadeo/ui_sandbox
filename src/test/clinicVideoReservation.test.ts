// @vitest-environment node
// Executes the actual migration function against an isolated PostgreSQL database.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';

const clinicA = '00000000-0000-4000-8000-000000000001';
const clinicB = '00000000-0000-4000-8000-000000000002';
const user = '00000000-0000-4000-8000-000000000003';
const request = '00000000-0000-4000-8000-000000000004';
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE clinic_admins (clinic_id uuid, user_id uuid);
    CREATE FUNCTION is_super_admin(uuid) RETURNS boolean LANGUAGE sql AS 'SELECT false';
    CREATE TABLE clinic_video_accounts (clinic_id uuid PRIMARY KEY, enabled boolean, credits integer, paused_reason text, model text, key_secret_name text, updated_at timestamptz);
    CREATE TABLE clinic_video_jobs (id uuid DEFAULT gen_random_uuid() PRIMARY KEY, clinic_id uuid, created_by uuid, request_id uuid, prompt text, model text, key_secret_name text, status text DEFAULT 'reserved', UNIQUE(clinic_id,request_id));
    CREATE TABLE clinic_video_credit_ledger (clinic_id uuid, actor_id uuid, amount integer, job_id uuid);
  `);
  await db.exec(readFileSync('supabase/migrations/20261024075315_415041b9-b704-4ce5-99bc-b41c6c36e692.sql', 'utf8'));
}, 30000);
afterAll(async () => { await db?.close(); });
beforeEach(async () => {
  await db.exec('TRUNCATE clinic_video_credit_ledger, clinic_video_jobs, clinic_video_accounts, clinic_admins');
  for (const clinic of [clinicA, clinicB]) {
    await db.query('INSERT INTO clinic_admins VALUES ($1,$2)', [clinic, user]);
    await db.query("INSERT INTO clinic_video_accounts VALUES ($1,true,3,NULL,'test','VIDEO_TEST',now())", [clinic]);
  }
});

const reserve = (clinic: string, requestId = request) => db.query<{ id: string }>(
  'SELECT * FROM reserve_clinic_video($1::uuid,$2::uuid,$3::uuid,$4::text)',
  [clinic, user, requestId, 'Skin awareness reel'],
);
const credits = async (clinic: string) => (await db.query<{ credits: number }>('SELECT credits FROM clinic_video_accounts WHERE clinic_id=$1', [clinic])).rows[0]?.credits;

describe('clinic-scoped reel reservation', () => {
  it.each(['reserved', 'submitting', 'unknown', 'queued', 'in_progress'])('%s in clinic A does not block clinic B', async (status) => {
    await db.query('INSERT INTO clinic_video_jobs (clinic_id,status) VALUES ($1,$2)', [clinicA, status]);
    expect((await reserve(clinicB)).rows).toHaveLength(1);
    expect(await credits(clinicA)).toBe(3);
    expect(await credits(clinicB)).toBe(2);
  });
  it.each(['reserved', 'submitting', 'unknown', 'queued', 'in_progress'])('%s still blocks a new request in its own clinic', async (status) => {
    await db.query('INSERT INTO clinic_video_jobs (clinic_id,status) VALUES ($1,$2)', [clinicA, status]);
    await expect(reserve(clinicA)).rejects.toThrow('already generating or needs admin review');
    expect(await credits(clinicA)).toBe(3);
  });
  it('returns repeat requests without a second credit deduction or ledger entry', async () => {
    const first = await reserve(clinicA);
    expect((await reserve(clinicA)).rows[0]?.id).toBe(first.rows[0]?.id);
    expect(await credits(clinicA)).toBe(2);
    expect((await db.query('SELECT * FROM clinic_video_credit_ledger')).rows).toHaveLength(1);
  });
  it('rejects an unauthorized clinic without spending credits', async () => {
    await db.query('DELETE FROM clinic_admins WHERE clinic_id=$1', [clinicB]);
    await expect(reserve(clinicB)).rejects.toThrow('No access to this clinic');
    expect(await credits(clinicB)).toBe(3);
  });
  it('still rejects exhausted video credits', async () => {
    await db.query('UPDATE clinic_video_accounts SET credits=0 WHERE clinic_id=$1', [clinicB]);
    await expect(reserve(clinicB)).rejects.toThrow('Out of video credits');
  });
});