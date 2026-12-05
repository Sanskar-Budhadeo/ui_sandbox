import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bcaSource } from '@/lib/storage/bcaSource';

const { sign } = vi.hoisted(() => ({ sign: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { storage: { from: (bucket: string) => ({
    createSignedUrl: (path: string, seconds: number) => sign(bucket, path, seconds),
  }) } },
}));

beforeEach(() => sign.mockReset());

describe('private BCA extraction sources', () => {
  it.each(['pdf', 'png'])('resolves a private %s without replacing its saved reference', async (extension) => {
    const ref = `historical-records/clinic/patient/report.${extension}`;
    const url = `https://example.supabase.co/storage/v1/object/sign/historical-records/clinic/patient/report.${extension}?token=fresh`;
    sign.mockResolvedValue({ data: { signedUrl: url } });
    expect(await bcaSource(ref)).toEqual({ file_url: ref, image_url: url });
    expect(sign).toHaveBeenCalledWith('historical-records', `clinic/patient/report.${extension}`, 3600);
  });

  it('refreshes access when retrying a previously signed file', async () => {
    const ref = 'https://example.supabase.co/storage/v1/object/sign/scans/report.pdf?token=expired';
    sign.mockResolvedValueOnce({ data: { signedUrl: 'https://example.supabase.co/fresh.pdf' } });
    expect((await bcaSource(ref)).image_url).toBe('https://example.supabase.co/fresh.pdf');
    expect(sign).toHaveBeenCalledWith('scans', 'report.pdf', 3600);
  });

  it('does not send an unresolved bucket path to extraction', async () => {
    sign.mockResolvedValue({ data: null });
    await expect(bcaSource('historical-records/clinic/patient/report.pdf')).rejects.toThrow('Could not access');
  });
});