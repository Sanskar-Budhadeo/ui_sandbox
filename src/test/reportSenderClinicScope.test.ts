// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';

describe('deployed report sender doctor clinic scope', () => {
  async function request(member: boolean, membershipError: unknown = null) {
    const rpc = vi.fn().mockResolvedValue({ data: member, error: membershipError });
    const admin = {
      auth: { getUser: async () => ({ data: { user: { id: 'doctor' } }, error: null }) },
      from: (table: string) => {
        const q: any = { select: () => q, eq: () => q,
          maybeSingle: async () => ({ data: table === 'doctor_profiles' ? { id: 'doctor-profile' } : null, error: null }),
        };
        return q;
      },
    };
    const source = readFileSync('supabase/functions/send-report-whatsapp/index.ts', 'utf8')
      .replace(/^import .*;\s*$/gm, '');
    const { code } = await transform(source, { loader: 'ts', target: 'es2022' });
    let handler: ((req: Request) => Promise<Response>) | undefined;
    new Function('serve', 'createClient', 'Deno', 'corsHeaders', code)(
      (callback: typeof handler) => { handler = callback; },
      (_url: string, key: string) => key === 'service-key' ? admin : { rpc },
      { env: { get: (name: string) => ({ SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-key', SUPABASE_ANON_KEY: 'anon-key' })[name] } },
      { 'Access-Control-Allow-Origin': '*' },
    );
    if (!handler) throw new Error('Report handler not registered');
    const response = await handler(new Request('https://example.test', {
      method: 'POST', headers: { Authorization: 'Bearer doctor-session', 'Content-Type': 'application/json' },
      body: JSON.stringify({ analysisId: 'analysis', analysisType: 'hair', patientId: 'patient', clinicId: 'clinic' }),
    }));
    return { response, rpc };
  }

  it('rejects a doctor from another clinic before loading patient details', async () => {
    expect((await request(false)).response.status).toBe(403);
  });
  it('fails closed when clinic membership cannot be checked', async () => {
    expect((await request(true, { message: 'unavailable' })).response.status).toBe(403);
  });
  it('allows a member doctor through authorization and then validates the patient', async () => {
    const { response, rpc } = await request(true);
    expect(rpc).toHaveBeenCalledWith('is_clinic_member', { _clinic_id: 'clinic' });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Patient profile not found' });
  });
});