// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
let db: PGlite;
const clinic = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const doctor = '00000000-0000-4000-8000-000000000003';
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE doctor_profiles (user_id uuid, clinic_id uuid);
    CREATE TABLE doctor_services (doctor_id uuid, clinic_id uuid, is_active boolean);
    CREATE TABLE branch_staff (user_id uuid, clinic_id uuid, staff_role text, is_active boolean);
    CREATE TABLE patient_packages (clinic_id uuid, doctor_id uuid);
    INSERT INTO doctor_profiles VALUES ('${doctor}', '${clinic}');`);
  await db.exec(readFileSync('supabase/migrations/20261027152813_a592b91e-e85f-4fd8-a6a3-68365a3c1649.sql', 'utf8'));
}, 30000);
afterAll(async () => { await db?.close(); });
describe('server package doctor validation', () => {
  it('requires a consulting doctor', async () => {
    await expect(db.query('INSERT INTO patient_packages VALUES ($1,NULL)', [clinic])).rejects.toThrow('select a consulting doctor');
  });
  it('rejects a doctor from a different clinic', async () => {
    await expect(db.query('INSERT INTO patient_packages VALUES ($1,$2)', [other, doctor])).rejects.toThrow('belonging to this clinic');
  });
  it('accepts the clinic doctor', async () => {
    await db.query('INSERT INTO patient_packages VALUES ($1,$2)', [clinic, doctor]);
    expect((await db.query('SELECT * FROM patient_packages WHERE clinic_id=$1', [clinic])).rows).toHaveLength(1);
  });
});