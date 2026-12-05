// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
let db: PGlite;
const clinic = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const branch = '00000000-0000-4000-8000-000000000003';
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE TABLE clinic_branches(id uuid, clinic_id uuid);
    CREATE TABLE doctor_profiles(user_id uuid,clinic_id uuid);
    CREATE TABLE scope_visits(branch_id uuid,clinic_id uuid);
    INSERT INTO clinic_branches VALUES ('${branch}','${clinic}');`);
  const sql = readFileSync('supabase/migrations/20261103082041_50de55ef-6518-44ef-b754-984b35d64938.sql', 'utf8');
  for (const name of ['enforce_branch_matches_clinic', 'enforce_doctor_single_clinic']) {
    const fn = sql.match(new RegExp(`CREATE OR REPLACE FUNCTION public\\.${name}\\(\\)[\\s\\S]*?END \\$\\$;`));
    if (!fn) throw new Error(`Missing guard ${name}`);
    await db.exec(fn[0]);
  }
  await db.exec(`CREATE TRIGGER doctor_guard BEFORE INSERT OR UPDATE ON doctor_profiles FOR EACH ROW EXECUTE FUNCTION enforce_doctor_single_clinic();
    CREATE TRIGGER branch_guard BEFORE INSERT OR UPDATE ON scope_visits FOR EACH ROW EXECUTE FUNCTION enforce_branch_matches_clinic();`);
}, 30000);
afterAll(async () => { await db?.close(); });
describe('single clinic and branch ownership guards', () => {
  it('rejects new doctors without a clinic', async () => {
    await expect(db.query('INSERT INTO doctor_profiles VALUES ($1,NULL)', [branch])).rejects.toThrow('Doctor must be assigned');
  });
  it('rejects reassignment to a different clinic', async () => {
    await db.query('INSERT INTO doctor_profiles VALUES ($1,$2)', [branch, clinic]);
    await expect(db.query('UPDATE doctor_profiles SET clinic_id=$1 WHERE user_id=$2', [other, branch])).rejects.toThrow('cannot be moved');
  });
  it('rejects branches from another clinic', async () => {
    await expect(db.query('INSERT INTO scope_visits VALUES ($1,$2)', [branch, other])).rejects.toThrow('different clinic');
  });
  it('allows branch sharing inside the assigned clinic', async () => {
    await db.query('INSERT INTO scope_visits VALUES ($1,$2)', [branch, clinic]);
    expect((await db.query('SELECT * FROM scope_visits WHERE clinic_id=$1', [clinic])).rows).toHaveLength(1);
  });
});