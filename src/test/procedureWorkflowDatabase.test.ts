// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeEach, afterEach, expect, it } from 'vitest';
let db: PGlite;
beforeEach(async () => {
  db = new PGlite();
  await db.exec(`CREATE TABLE clinic_procedures(id text PRIMARY KEY);
    CREATE TABLE procedure_bookings(id text PRIMARY KEY,procedure_id text);
    CREATE TABLE procedure_sessions(id text PRIMARY KEY,booking_id text,status text,progress_notes jsonb);
    INSERT INTO clinic_procedures VALUES('procedure');
    INSERT INTO procedure_bookings VALUES('booking','procedure');
    INSERT INTO procedure_sessions VALUES('session','booking','scheduled','{}');`);
  await db.exec(readFileSync('supabase/migrations/20261120055557_f4b2cef2-18cf-4293-9345-aec76268e1af.sql', 'utf8'));
}, 30000);
afterEach(async () => { await db.close(); });
it('keeps existing sessions unaffected with null protocol', async () => {
  await db.exec(`UPDATE procedure_sessions SET status='checked_in';`);
  expect((await db.query('SELECT status FROM procedure_sessions')).rows).toEqual([{ status: 'checked_in' }]);
});
it('blocks missing mandatory enabled checks and accepts them in the same check-in write', async () => {
  await db.exec(`UPDATE clinic_procedures SET protocol_steps='[{"id":"prep","label":"Prep","required":true,"is_active":true,"order":0}]';`);
  await expect(db.exec(`UPDATE procedure_sessions SET status='checked_in';`)).rejects.toThrow('Required protocol step');
  await db.exec(`UPDATE procedure_sessions SET status='checked_in',progress_notes='{"protocol_checklist":{"checked":{"prep":true}}}';`);
  expect((await db.query('SELECT status FROM procedure_sessions')).rows).toEqual([{ status: 'checked_in' }]);
});
it('does not block disabled mandatory or optional steps', async () => {
  await db.exec(`UPDATE clinic_procedures SET protocol_steps='[{"id":"off","label":"Off","required":true,"is_active":false},{"id":"optional","label":"Optional","required":false,"is_active":true}]';
    UPDATE procedure_sessions SET status='checked_in';`);
  expect((await db.query('SELECT status FROM procedure_sessions')).rows).toEqual([{ status: 'checked_in' }]);
});
it('rejects duplicate step identities and invalid gate values', async () => {
  await expect(db.exec(`UPDATE clinic_procedures SET protocol_steps='[{"id":"a","label":"A","required":true,"is_active":true},{"id":"a","label":"B","required":true,"is_active":true}]';`)).rejects.toThrow('unique ID');
  await expect(db.exec(`UPDATE clinic_procedures SET checkin_steps_override='{"steps":{"otp":"false"}}';`)).rejects.toThrow('Invalid procedure step');
});