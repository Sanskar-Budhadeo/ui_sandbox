// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  const sql = readFileSync('supabase/migrations/20261031072924_6e28c4ba-0ed6-4c5c-941f-c2b7a8f3bde5.sql', 'utf8');
  await db.exec(sql.split('CREATE OR REPLACE FUNCTION public.check_practice_patient_duplicate')[0]);
}, 30000);
afterAll(async () => { await db.close(); });
describe('database international phone keys', () => {
  it.each([['+447911123456', '+447911123456'], ['00447911123456', '+447911123456'], ['+919876543210', '9876543210'], ['+6581234567', '+6581234567']])
    ('keeps the correct identity for %s', async (input, expected) => {
      const result = await db.query<{ phone: string }>('select public.normalize_phone($1) phone', [input]);
      expect(result.rows[0].phone).toBe(expected);
    });
  it('does not collapse an overseas identity into an Indian last-ten-digit phone', async () => {
    const result = await db.query<{ same: boolean }>("select public.normalize_phone('+447911123456')=public.normalize_phone('7911123456') same");
    expect(result.rows[0].same).toBe(false);
  });
});