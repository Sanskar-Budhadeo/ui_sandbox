import type { Json } from '@/integrations/supabase/types';
import type { QRTokenPayload } from '@/lib/qr-encryption';

export function parseJsonConfig(value: unknown, field: string): Json {
  let parsed: unknown;
  try { parsed = typeof value === 'string' ? JSON.parse(value) : value; }
  catch { throw new Error(`${field} must contain valid JSON.`); }
  if (!parsed || typeof parsed !== 'object') throw new Error(`${field} must be a JSON object or array.`);
  return parsed as Json;
}

export function parseQrToken(value: unknown): QRTokenPayload {
  let parsed: unknown;
  try { parsed = typeof value === 'string' ? JSON.parse(value) : value; }
  catch { throw new Error('Invalid QR token payload received'); }
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid QR token payload received');
  const p = parsed as Record<string, unknown>;
  if (typeof p.deviceCode !== 'string' || !p.deviceCode || typeof p.pin !== 'string' || !p.pin ||
      typeof p.tokenId !== 'string' || !p.tokenId || typeof p.expiresAt !== 'string' ||
      !Number.isFinite(Date.parse(p.expiresAt))) throw new Error('Invalid QR token payload received');
  return { deviceCode: p.deviceCode, pin: p.pin, tokenId: p.tokenId, expiresAt: p.expiresAt };
}