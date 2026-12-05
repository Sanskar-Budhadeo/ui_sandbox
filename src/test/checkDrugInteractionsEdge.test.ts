// @vitest-environment node
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  userHasClinicAccess: vi.fn(),
  geminiFetch: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock('npm:zod@3.25.76', async () => await import('zod'));
vi.mock('https://esm.sh/@supabase/supabase-js@2', () => ({ createClient: mocks.createClient }));
vi.mock('../../supabase/functions/_shared/auth.ts', () => ({
  requireAuth: mocks.requireAuth,
  userHasClinicAccess: mocks.userHasClinicAccess,
}));
vi.mock('../../supabase/functions/_shared/gemini.ts', () => ({
  GEMINI_MODELS: { flash: 'gemini-flash-latest' },
  geminiFetch: mocks.geminiFetch,
}));

function buildMockDb(tables: Record<string, any[]>) {
  return {
    from: (table: string) => {
      const rows = tables[table] ?? [];
      const result = { data: rows, error: null };
      const q: any = {
        select: () => q,
        eq: () => q,
        is: () => q,
        in: () => q,
        or: () => q,
        limit: () => q,
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        then: (resolve: any) => Promise.resolve(result).then(resolve),
      };
      return q;
    },
  };
}

async function loadHandler() {
  const modulePath = '../../supabase/functions/_shared/drug-interactions.ts';
  const { findAiDrugInteractions, findDbDrugInteractions } = await import(modulePath);
  const { z } = await import('zod');
  const source = readFileSync('supabase/functions/check-drug-interactions/index.ts', 'utf8').replace(
    /^import .*;\s*$/gm,
    '',
  );
  const { code } = await transform(source, { loader: 'ts', target: 'es2022' });
  let handler: ((req: Request) => Promise<Response>) | undefined;

  vi.stubGlobal('Deno', {
    env: { get: (k: string) => (k === 'SUPABASE_URL' ? 'https://example.supabase.co' : 'key') },
    serve: (cb: typeof handler) => {
      handler = cb;
    },
  });

  new Function(
    'createClient',
    'z',
    'corsHeaders',
    'requireAuth',
    'userHasClinicAccess',
    'findAiDrugInteractions',
    'findDbDrugInteractions',
    code,
  )(
    mocks.createClient,
    z,
    {},
    mocks.requireAuth,
    mocks.userHasClinicAccess,
    findAiDrugInteractions,
    findDbDrugInteractions,
  );

  if (!handler) throw new Error('Handler not registered');
  return handler;
}

describe('check-drug-interactions edge handler', () => {
  const clinicId = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('rejects unauthenticated and non-clinic requests', async () => {
    mocks.requireAuth.mockResolvedValueOnce({
      response: new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
    });
    const handler = await loadHandler();
    const unauthRes = await handler(new Request('https://example.test', { method: 'POST', body: '{}' }));
    expect(unauthRes.status).toBe(401);

    mocks.requireAuth.mockResolvedValueOnce({ userId: 'u-1' });
    mocks.userHasClinicAccess.mockResolvedValueOnce(false);
    mocks.createClient.mockReturnValue(buildMockDb({}));

    const forbidRes = await handler(
      new Request('https://example.test', {
        method: 'POST',
        headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clinic_id: clinicId,
          medications: [{ name: 'Isotretinoin' }, { name: 'Doxycycline' }],
        }),
      }),
    );
    expect(forbidRes.status).toBe(403);
  });

  it('combines DB interactions and AI fallback for unlisted pairs without duplicates', async () => {
    mocks.requireAuth.mockResolvedValue({ userId: 'doc-1' });
    mocks.userHasClinicAccess.mockResolvedValue(true);
    mocks.createClient.mockReturnValue(
      buildMockDb({
        medications: [
          { name: 'Sotret 20', generic_name: 'Isotretinoin', clinic_id: clinicId },
          { name: 'Doxt SL', generic_name: 'Doxycycline', clinic_id: clinicId },
          { name: 'Zocon 150', generic_name: 'Fluconazole', clinic_id: clinicId },
        ],
        drug_master: [
          { id: 'dm-1', drug_name: 'Isotretinoin', generic_name: 'Isotretinoin', composition: null },
          { id: 'dm-2', drug_name: 'Doxycycline', generic_name: 'Doxycycline', composition: null },
        ],
        drug_interactions: [
          {
            id: 'db-int-1',
            drug_master_id_1: 'dm-1',
            drug_master_id_2: 'dm-2',
            severity: 'major',
            description: 'Risk of benign intracranial hypertension.',
            clinical_effect: 'Pseudotumor cerebri',
            recommendation: 'Avoid concurrent use.',
          },
        ],
      }),
    );

    mocks.geminiFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  interactions: [
                    {
                      pair_index: 1,
                      med_a: 'Doxt SL',
                      med_b: 'Zocon 150',
                      severity: 'minor',
                      clinical_effect: 'Mild altered metabolism.',
                      recommendation: 'Monitor tolerance.',
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const handler = await loadHandler();
    const res = await handler(
      new Request('https://example.test', {
        method: 'POST',
        headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clinic_id: clinicId,
          medications: [{ name: 'Sotret 20' }, { name: 'Doxt SL' }, { name: 'Zocon 150' }],
        }),
      }),
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ai_checked).toBe(true);
    expect(data.interactions).toHaveLength(2);
    expect(data.interactions.map((i: any) => i.source)).toEqual(['database', 'ai']);
    expect(data.resolved_medications.map((m: any) => m.generic_name)).toEqual([
      'Isotretinoin',
      'Doxycycline',
      'Fluconazole',
    ]);
  });
});
