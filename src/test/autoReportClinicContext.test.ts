// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';

describe('automatic report PDF request contract', () => {
  it('passes the report clinic to the PDF generator without contacting WhatsApp', async () => {
    const fetchPdf = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, pdfUrl: 'https://example.test/report.pdf' })));
    const rows: Record<string, unknown> = {
      profiles: { phone: '9876543210', full_name: 'Registered Patient' },
      comprehensive_hair_analysis: { id: 'report', patient_id: 'patient' },
      report_delivery_log: { id: 'log' },
    };
    const client = {
      rpc: async () => ({ data: { eligible: true }, error: null }),
      from: (table: string) => {
        const result = { data: rows[table] || null, error: null };
        const q: any = { select: () => q, eq: () => q, order: () => q, limit: () => q,
          insert: () => q, update: () => q, single: async () => result, maybeSingle: async () => result,
          then: (resolve: any) => Promise.resolve(result).then(resolve),
        };
        return q;
      },
    };
    const source = readFileSync('supabase/functions/auto-send-report/index.ts', 'utf8').replace(/^import .*;\s*$/gm, '');
    const { code } = await transform(source, { loader: 'ts', target: 'es2022' });
    let handler: ((req: Request) => Promise<Response>) | undefined;
    const env: Record<string, string> = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service-key' };
    new Function('serve', 'createClient', 'Deno', 'fetch', code)(
      (callback: typeof handler) => { handler = callback; }, () => client,
      { env: { get: (name: string) => env[name] } }, fetchPdf,
    );
    if (!handler) throw new Error('Automatic sender was not registered');
    const response = await handler(new Request('https://example.test', { method: 'POST',
      headers: { Authorization: 'Bearer service-key', 'Content-Type': 'application/json' },
      body: JSON.stringify({ analysisId: 'report', analysisType: 'hair', patientId: 'patient', clinicId: 'clinic', branchId: 'branch' }),
    }));
    expect(fetchPdf).toHaveBeenCalledTimes(1);
    const [url, options] = fetchPdf.mock.calls[0];
    expect(url).toBe('https://example.supabase.co/functions/v1/generate-analysis-pdf');
    expect(JSON.parse(options.body)).toMatchObject({ analysisId: 'report', clinicId: 'clinic', patientName: 'Registered Patient' });
    expect((await response.json()).whatsappStatus).toBe('skipped');
  });
});