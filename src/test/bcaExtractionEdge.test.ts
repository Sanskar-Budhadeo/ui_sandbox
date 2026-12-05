// @vitest-environment node
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';
import { expect, it, vi } from 'vitest';

it.each(['pdf', 'image'])('extracts a private %s using fresh access and retains its durable reference', async (type) => {
  let handler: (req: Request) => Promise<Response>;
  const ref = `historical-records/clinic/patient/report.${type === 'pdf' ? 'pdf' : 'png'}`;
  const signed = 'https://example.supabase.co/fresh-access';
  const insert = vi.fn((_row: Record<string, unknown>) => ({ select: () => ({ single: async () => ({ data: { id: 'report' }, error: null }) }) }));
  const update = vi.fn(() => ({ eq: () => ({ select: () => ({ single: async () => ({ data: { metrics: { bmi: 22 }, extraction_status: 'completed' }, error: null }) }) }) }));
  const geminiFetch = vi.fn(async (_path: string, _body: any) => Response.json({ choices: [{ message: { content: JSON.stringify({ metrics: { bmi: 22 } }) } }] }));
  const download = vi.fn(async () => new Response('%PDF-report', { headers: { 'content-type': 'application/pdf' } }));
  vi.stubGlobal('Deno', { env: { get: () => 'test-key' } });
  vi.stubGlobal('fetch', download);
  try {
    const source = readFileSync('supabase/functions/extract-bca-report/index.ts', 'utf8').replace(/^import .*;\s*$/gm, '');
    const { code } = await transform(source, { loader: 'ts', target: 'es2022' });
    new Function('serve', 'createClient', 'corsHeaders', 'GEMINI_MODELS', 'geminiFetch', 'fetchPromptBundleStrict', 'renderTemplate', code)(
      (cb: typeof handler) => { handler = cb; }, () => ({ from: () => ({ insert, update }) }), {}, { flash: 'test-model' }, geminiFetch,
      async () => ({ content: 'Extract metrics', schema: '{}', userPromptTemplate: 'Read report' }), (text: string) => text,
    );
    const response = await handler(new Request('https://example.test', { method: 'POST', body: JSON.stringify({ patient_id: 'patient', clinic_id: 'clinic', file_url: ref, image_url: signed, file_type: type }) }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ report: { metrics: { bmi: 22 }, extraction_status: 'completed' } });
    expect(insert.mock.calls[0]?.[0]).toMatchObject({ source_file_url: ref });
    const content = geminiFetch.mock.calls[0]?.[1].messages[1].content;
    if (type === 'pdf') {
      expect(download).toHaveBeenCalledWith(signed);
      expect(content[1].image_url.url).toMatch(/^data:application\/pdf;base64,/);
    } else expect(content[1].image_url.url).toBe(signed);
  } finally { vi.unstubAllGlobals(); }
});