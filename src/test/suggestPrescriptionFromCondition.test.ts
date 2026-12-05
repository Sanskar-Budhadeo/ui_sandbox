// @vitest-environment node
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  fetchPromptBundleStrict: vi.fn(),
  geminiFetch: vi.fn(),
  requireClinicalScope: vi.fn(),
  userHasClinicAccess: vi.fn(),
  resolveLetterhead: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock('npm:zod@3.25.76', async () => await import('zod'));
vi.mock('https://esm.sh/@supabase/supabase-js@2', () => ({ createClient: mocks.createClient }));
vi.mock('../../supabase/functions/_shared/prompt-fetcher.ts', () => ({
  fetchPromptBundleStrict: mocks.fetchPromptBundleStrict,
  renderTemplate: (tpl: string, vars: Record<string, unknown>) =>
    Object.entries(vars).reduce(
      (out, [k, v]) => out.split(`{{${k}}}`).join(v === undefined || v === null ? "" : String(v)),
      tpl,
    ),
}));
vi.mock('../../supabase/functions/_shared/gemini.ts', () => ({
  GEMINI_MODELS: { flash: 'gemini-flash-latest', pro: 'gemini-pro-latest', flashLite: 'gemini-flash-lite-latest' },
  geminiFetch: mocks.geminiFetch,
}));

const DB_SCHEMA = JSON.stringify({
  type: 'object',
  required: ['medications', 'unavailable_medications'],
  properties: {
    diagnosis: { type: 'string' },
    medications: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          brand_name: { type: 'string' },
          generic_name: { type: 'string' },
          dosage: { type: 'string' },
          frequency: { type: 'string' },
          timing: { type: 'string' },
          duration: { type: 'string' },
          instructions: { type: 'string' },
        },
      },
    },
    unavailable_medications: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'clinical_reason'],
        properties: {
          name: { type: 'string' },
          generic_name: { type: 'string' },
          strength: { type: 'string' },
          dosage_form: { type: 'string' },
          clinical_reason: { type: 'string' },
        },
      },
    },
    procedures: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' } } } },
    lab_tests: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' } } } },
    instructions: { type: 'string' },
    warnings: { type: 'array', items: { type: 'string' } },
    followUp: { type: 'string' },
    notes: { type: 'string' },
  },
  'x-runtime': { model: 'gemini-flash-latest', temperature: 0.2, retrieval_threshold: 1500, batch_size: 1000 },
});

const RETRIEVAL_SCHEMA = JSON.stringify({
  type: 'object',
  required: ['medicine_ids'],
  properties: { medicine_ids: { type: 'array', items: { type: 'string' } } },
});

// Dynamic, untyped paths keep Deno-only edge sources out of the app typecheck.
const edge = (name: string) => `../../supabase/functions/_shared/${name}`;
const clinicFormulary: any = await import(/* @vite-ignore */ edge('clinic-formulary'));
const { userHasClinicAccess }: any = await import(/* @vite-ignore */ edge('auth'));
const { requireClinicalScope }: any = await import(/* @vite-ignore */ edge('clinical-scope'));
import { readEdgeFunctionError } from '@/lib/edgeFunctionError';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchPromptBundleStrict.mockImplementation(async (key: string) => {
    if (key === 'prescription_formulary_retrieval') {
      return {
        content: 'Select candidate medicine IDs.',
        userPromptTemplate: 'Condition: {{condition}} Batch: {{catalog}} Schema: {{schema}}',
        schema: RETRIEVAL_SCHEMA,
      };
    }
    return {
      content: 'Draft a clinic-only prescription.',
      userPromptTemplate: 'Condition: {{condition}} Catalog: {{catalog}} Schema: {{schema}}',
      schema: DB_SCHEMA,
    };
  });
});

describe('clinic-formulary AI prescription resilience', () => {
  it('avoids selecting heavy search_embedding vectors when loading clinic formulary', async () => {
    const selectedCols: Record<string, string> = {};
    const db = {
      from: (table: string) => ({
        select: (cols: string) => {
          selectedCols[table] = cols;
          const q: any = {
            eq: () => q,
            is: () => q,
            order: () => q,
            range: async () => ({
              data:
                table === 'medications'
                  ? [{ id: 'm1', name: 'ZEMPRED 4', generic_name: 'Methylprednisolone', approval_status: 'approved' }]
                  : table === 'doctor_favorite_medications'
                    ? [{ id: 'f1', brand_name: 'ZEMPRED 4' }]
                    : [],
              error: null,
            }),
          };
          return q;
        },
      }),
    };

    const catalog = await clinicFormulary.loadClinicFormulary(db, 'clinic-1', 'doctor-1');
    expect(selectedCols.medications).not.toBe('*');
    expect(selectedCols.medications).not.toContain('search_embedding');
    expect(catalog).toHaveLength(1);
    expect(catalog[0].favorite).toBe(true);
  });

  it('handles null optional fields, omitted empty lists, code fences, and strict clinic matching without Ajv codegen', async () => {
    mocks.geminiFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: `\`\`\`json
                {
                  "diagnosis": "Acne vulgaris grade 2",
                  "medications": [
                    {
                      "name": "XERINA CREAM",
                      "brand_name": "Xerina",
                      "generic_name": null,
                      "dosage": 1,
                      "frequency": "0-0-1",
                      "timing": null,
                      "duration": "14 days",
                      "instructions": null
                    },
                    {
                      "name": "Outside Gel",
                      "dosage": "thin layer"
                    }
                  ],
                  "procedures": ["Salicylic Peel"],
                  "warnings": "Avoid direct sunlight",
                  "followUp": null,
                  "notes": null
                }
                \`\`\``,
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const catalog = [{ id: 'med-1', ref_id: 'med-1', name: 'XERINA CREAM', generic_name: 'Glycerin', default_dosage: 'Apply thin layer' }];
    const raw = await clinicFormulary.configuredRegimen(
      'suggest_prescription_from_condition',
      { condition: 'acne grade 2' },
      catalog,
      { functionName: 'suggest-prescription-from-condition', clinicId: 'c1', userId: 'u1' },
    );

    expect(raw.unavailable_medications).toEqual([]);
    expect(raw.procedures).toEqual([{ name: 'Salicylic Peel' }]);
    const strict = clinicFormulary.enforceClinicMedicines(raw.medications, raw.unavailable_medications, catalog);
    expect(strict.medications.map((m) => m.name)).toEqual(['XERINA CREAM']);
    expect(strict.unavailable_medications.map((m) => m.name)).toEqual(['Outside Gel']);
  });

  it('rejects malformed AI payloads missing required regimen arrays', async () => {
    mocks.geminiFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: { content: '{"diagnosis":"Acne"}' } }] }), { status: 200 }),
    );

    await expect(
      clinicFormulary.configuredRegimen('suggest_prescription_from_condition', { condition: 'acne grade 2' }, []),
    ).rejects.toThrow('AI output did not match the configured prescription schema');
  });

  it('preserves strict clinic-formulary invariants (pagination, fail-closed errors, exact matches, batch isolation)', async () => {
    const rows = Array.from({ length: 2001 }, (_, id) => ({ id: String(id), name: `Medicine ${id}` }));
    const paged = await clinicFormulary.allRows(() => ({
      range: async (a: number, b: number) => ({ data: rows.slice(a, b + 1), error: null }),
    }));
    expect(paged).toHaveLength(2001);
    expect(paged[2000].id).toBe('2000');

    await expect(
      clinicFormulary.allRows(() => ({ range: async () => ({ error: { message: 'denied' } }) })),
    ).rejects.toThrow('Clinic catalog could not be loaded');

    const diffStrength = clinicFormulary.enforceClinicMedicines(
      [{ name: 'Cream 1%', generic_name: 'hydrocortisone' }],
      [],
      [{ name: 'Cream 2%', generic_name: 'hydrocortisone' }],
    );
    expect(diffStrength.medications).toHaveLength(0);
    expect(diffStrength.unavailable_medications[0].name).toBe('Cream 1%');

    const preserved = clinicFormulary.enforceClinicMedicines(
      [{ name: 'Clinic cream', dosage: 'thin layer', frequency: '0-0-1' }],
      [],
      [{ name: 'Clinic cream', ref_id: '1', default_dosage: 'pea-sized', default_frequency: '1-0-1' }],
      true,
    );
    expect(preserved.medications[0].dosage).toBe('thin layer');
    expect(preserved.medications[0].frequency).toBe('0-0-1');

    const rejectedForeign = await clinicFormulary.selectFormularyBatches(
      [{ id: 'clinic-1' }],
      1000,
      async () => ['other-clinic-1'],
    );
    expect(rejectedForeign).toEqual([]);
  });

  it('processes large catalogs across batches with bounded concurrency and ignores invalid IDs', async () => {
    const catalog = Array.from({ length: 1600 }, (_, i) => ({
      id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      ref_id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      name: `Med ${i + 1}`,
    }));

    mocks.geminiFetch
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify({ medicine_ids: [catalog[0].id, 'bad-id'] }) } }] }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify({ medicine_ids: [catalog[1599].id] }) } }] }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    diagnosis: 'Acne grade 2',
                    medications: [{ name: 'Med 1600' }],
                    unavailable_medications: [],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const result = await clinicFormulary.configuredRegimen('suggest_prescription_from_condition', { condition: 'acne grade 2' }, catalog);
    expect(mocks.geminiFetch).toHaveBeenCalledTimes(3);
    expect(result.medications.map((m) => m.name)).toEqual(['Med 1600']);
  });
});

describe('suggest-prescription-from-condition edge handler', () => {
  it('handles null sessionId, long analysisContext, and returns clean prescription HTML', async () => {
    const clinicId = '11111111-1111-4111-8111-111111111111';
    const doctorId = '22222222-2222-4222-8222-222222222222';
    const patientId = '33333333-3333-4333-8333-333333333333';

    const db = {
      from: (table: string) => {
        const result = {
          data:
            table === 'medications'
              ? [{ id: 'med-1', name: 'XERINA CREAM', generic_name: 'Glycerin', approval_status: 'approved' }]
              : table === 'clinic_procedures'
                ? [{ id: 'proc-1', procedure_name: 'Salicylic Peel', procedure_category: 'Peels', sessions_required: 4 }]
                : table === 'profiles'
                  ? { full_name: 'Harshvardhan Kamble', birth_date: '2003-01-01', gender: 'male' }
                  : [],
          error: null,
        };
        const q: any = {
          select: () => q,
          eq: () => q,
          is: () => q,
          in: () => q,
          ilike: () => q,
          order: () => q,
          limit: () => q,
          range: async () => result,
          maybeSingle: async () => result,
          then: (resolve: any) => Promise.resolve(result).then(resolve),
        };
        return q;
      },
    };

    mocks.requireClinicalScope.mockResolvedValue({ admin: db, clinicId, patientId, userId: doctorId });
    mocks.userHasClinicAccess.mockResolvedValue(true);
    mocks.resolveLetterhead.mockResolvedValue({
      headerHtml: '<div>Clinic</div>',
      footerHtml: '<div>Doctor</div>',
      signatureUrl: '',
      doctorName: 'Dr. Test',
      qualifications: '',
      specialization: '',
      registrationNumber: 'REG123',
      council: '',
      clinicName: 'Skin Clinic',
      clinicAddress: '',
      clinicPhone: '',
      clinicEmail: '',
      clinicLogoUrl: '',
    });
    mocks.geminiFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  diagnosis: 'Acne grade 2',
                  medications: [{ name: 'XERINA CREAM', dosage: 'Thin layer', frequency: '0-0-1', duration: '14 days' }],
                  unavailable_medications: [],
                  procedures: [{ name: 'salicylic peel', frequency: 'Fortnightly', sessions: 4 }],
                  lab_tests: [],
                }),
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const source = readFileSync('supabase/functions/suggest-prescription-from-condition/index.ts', 'utf8')
      .replace(/^import .*;\s*$/gm, '');
    const { code } = await transform(source, { loader: 'ts', target: 'es2022' });
    let handler: ((req: Request) => Promise<Response>) | undefined;
    const zMod = await import('zod');

    new Function(
      'serve',
      'corsHeaders',
      'platformCorsHeaders',
      'z',
      'requireClinicalScope',
      'userHasClinicAccess',
      'resolveLetterhead',
      'allRows',
      'loadClinicFormulary',
      'configuredRegimen',
      'enforceClinicMedicines',
      code,
    )(
      (cb: typeof handler) => {
        handler = cb;
      },
      {},
      {},
      zMod.z,
      mocks.requireClinicalScope,
      mocks.userHasClinicAccess,
      mocks.resolveLetterhead,
      clinicFormulary.allRows,
      clinicFormulary.loadClinicFormulary,
      clinicFormulary.configuredRegimen,
      clinicFormulary.enforceClinicMedicines,
    );

    if (!handler) throw new Error('Handler not registered');
    const res = await handler(
      new Request('https://example.test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
        body: JSON.stringify({
          condition: 'acne grade 2',
          clinicId,
          doctorId,
          patientId,
          sessionId: null,
          analysisContext: 'x'.repeat(25000),
        }),
      }),
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.prescription.medications[0].name).toBe('XERINA CREAM');
    expect(body.prescription.procedures[0].procedure_id).toBe('proc-1');
    expect(body.prescriptionHtml).toContain('℞');
    expect(body.prescriptionHtml).toContain('—');
    expect(body.prescriptionHtml).not.toContain('â„ž');
    expect(body.prescriptionHtml).not.toContain('â€”');
  });
});

describe('readEdgeFunctionError', () => {
  it('surfaces gateway message, msg, plain text, and JSON error payloads instead of non-2xx boilerplate', async () => {
    expect(
      await readEdgeFunctionError(
        { message: 'Edge Function returned a non-2xx status code', context: new Response(JSON.stringify({ code: 'WORKER_LIMIT', message: 'Function exceeded memory limit' }), { status: 546 }) },
        'Please retry.',
      ),
    ).toBe('Function exceeded memory limit');

    expect(
      await readEdgeFunctionError(
        { message: 'Edge Function returned a non-2xx status code', context: new Response(JSON.stringify({ msg: 'Invalid JWT' }), { status: 401 }) },
        'Please retry.',
      ),
    ).toBe('Invalid JWT');

    expect(
      await readEdgeFunctionError(
        { message: 'Edge Function returned a non-2xx status code', context: new Response('504 Gateway Time-out', { status: 504 }) },
        'Please retry.',
      ),
    ).toBe('504 Gateway Time-out');

    expect(
      await readEdgeFunctionError(
        { message: 'Edge Function returned a non-2xx status code', context: { error: 'Prompt missing' } },
        'Please retry.',
      ),
    ).toBe('Prompt missing');
  });
});

describe('clinic access and clinical scope guards', () => {
  it('uses limit(1) and supports branch-linked staff in userHasClinicAccess and duplicate links in requireClinicalScope', async () => {
    const limitCalls: string[] = [];
    const client = {
      auth: { getUser: async () => ({ data: { user: { id: 'user-1' } }, error: null }) },
      rpc: async () => ({ data: true, error: null }),
      from: (table: string) => {
        const q: any = {
          _cols: '',
          select: (cols: string) => { q._cols = cols; return q; },
          eq: () => q,
          is: () => q,
          in: () => q,
          limit: () => { limitCalls.push(`${table}:${q._cols}`); return q; },
          maybeSingle: async () => ({
            data:
              (table === 'branch_staff' && q._cols.includes('clinic_branches')) || table === 'clinic_patient_relationships'
                ? { id: 'row-1' }
                : null,
            error: null,
          }),
        };
        return q;
      },
    };
    mocks.createClient.mockReturnValue(client);
    vi.stubGlobal('Deno', { env: { get: (k: string) => (k === 'SUPABASE_URL' ? 'https://example.supabase.co' : 'key') } });

    try {
      const hasAccess = await userHasClinicAccess('user-1', '11111111-1111-4111-8111-111111111111');
      expect(hasAccess).toBe(true);
      expect(limitCalls.some((c) => c.startsWith('branch_staff:') && c.includes('clinic_branches'))).toBe(true);

      const scope = await requireClinicalScope(
        new Request('https://example.test', { headers: { Authorization: 'Bearer valid-token' } }),
        '11111111-1111-4111-8111-111111111111',
        '33333333-3333-4333-8333-333333333333',
      );
      expect(scope.response).toBeUndefined();
      expect(limitCalls.some((c) => c.startsWith('clinic_patient_relationships:'))).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
