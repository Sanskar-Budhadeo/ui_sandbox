/**
 * Bilingual report rendering. When the report language is not English, a
 * report builder runs up to three times against the same ReportDocument:
 *  1. probe  – collect AI text that is already in an Indian script,
 *  2. en     – render the English half (Indian text mapped back to English),
 *  3. target – append the same report in the chosen language.
 * The engine (documentEngine.ts) reads the active context via getBilingual().
 */
import { supabase } from '@/integrations/supabase/client';
import { SUPPORTED_LANGUAGES } from '@/contexts/TranslationContext';
import { toast } from 'sonner';

export type BilingualPhase = 'probe' | 'en' | 'target';

export interface BilingualContext {
  lang: string;
  langName: string;
  nativeName: string;
  phase: BilingualPhase;
  /** Indian-script strings found in AI data during the probe pass. */
  nativeStrings: Set<string>;
  toEn: Map<string, string>;
  enToNative: Map<string, string>;
  /** English strings drawn during the en pass. */
  collected: Set<string>;
  /** Lines produced by splitTextToSize (not translated individually). */
  produced: Set<string>;
  toTarget: Map<string, string>;
  instance: unknown | null;
  fontReady: boolean;
  /** Pages before this index are English (footer must stay English). */
  firstTargetPage: number;
  suspend: boolean;
  images: Map<string, Promise<unknown>>;
}

let active: BilingualContext | null = null;
export const getBilingual = () => active;

export const INDIC_RE = /[\u0900-\u0DFF\u0600-\u06FF\u1000-\u109F\u1C50-\u1C7F\uABC0-\uABFF]/;
const SKIP_RE = /^[\s\d.,:;%/₹$+\-()#*|x×@]*$/i;

const FONT_BY_LANG: Record<string, string> = {
  hi: 'NotoSansDevanagari', mr: 'NotoSansDevanagari', mai: 'NotoSansDevanagari', ks: 'NotoSansDevanagari',
  gom: 'NotoSansDevanagari', doi: 'NotoSansDevanagari', brx: 'NotoSansDevanagari', sa: 'NotoSansDevanagari',
  ne: 'NotoSansDevanagari', bn: 'NotoSansBengali', as: 'NotoSansBengali', te: 'NotoSansTelugu',
  ta: 'NotoSansTamil', gu: 'NotoSansGujarati', kn: 'NotoSansKannada', ml: 'NotoSansMalayalam',
  or: 'NotoSansOriya', pa: 'NotoSansGurmukhi', ur: 'NotoNaskhArabic', sd: 'NotoNaskhArabic',
  sat: 'NotoSansOlChiki', mni: 'NotoSansMeeteiMayek', si: 'NotoSansSinhala', my: 'NotoSansMyanmar',
};

export const isBilingualLanguage = (lang?: string | null) => !!lang && lang !== 'en' && !!FONT_BY_LANG[lang];

const fontCache = new Map<string, Promise<string>>();
const loadFontBase64 = (family: string) => {
  if (!fontCache.has(family)) {
    fontCache.set(
      family,
      (async () => {
        const url = `https://cdn.jsdelivr.net/gh/notofonts/notofonts.github.io/fonts/${family}/hinted/ttf/${family}-Regular.ttf`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Font download failed');
        const bytes = new Uint8Array(await res.arrayBuffer());
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(bin);
      })(),
    );
  }
  const p = fontCache.get(family)!;
  p.catch(() => fontCache.delete(family));
  return p;
};

export const SCRIPT_FONT = 'MKScript';

/** Register the chosen language's Noto font on a jsPDF instance. */
export const registerScriptFont = async (doc: any, lang: string) => {
  const family = FONT_BY_LANG[lang];
  const b64 = await loadFontBase64(family);
  doc.addFileToVFS(`${family}.ttf`, b64);
  for (const style of ['normal', 'bold', 'italic', 'bolditalic']) doc.addFont(`${family}.ttf`, SCRIPT_FONT, style);
};

const translate = async (strings: string[], lang: string, direction: 'to_en' | 'to_target') => {
  const map = new Map<string, string>();
  for (let i = 0; i < strings.length; i += 120) {
    const chunk = strings.slice(i, i + 120);
    const { data, error } = await supabase.functions.invoke('translate-report', {
      body: { language: lang, strings: chunk, direction },
    });
    if (error || (data as any)?.error) throw new Error((data as any)?.error || error?.message || 'Translation failed');
    const out: string[] = (data as any)?.translations || [];
    chunk.forEach((s, j) => map.set(s, out[j] || s));
  }
  return map;
};

/** Normalise the way the engine looks strings up. */
export const key = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * Run a report builder in bilingual mode. Builders call ReportDocument.create()
 * and finalize() as usual; the engine turns the second/third runs into extra
 * pages on the same document. Falls back to a plain English report on failure.
 */
export async function withBilingual<T>(lang: string | null | undefined, build: () => Promise<T>): Promise<T> {
  if (!isBilingualLanguage(lang) || active) return build();
  const code = lang as string;
  const meta = SUPPORTED_LANGUAGES.find((l) => l.code === code);
  const langName = meta?.name || code;
  const nativeName = meta?.nativeName || langName;
  const ctx: BilingualContext = {
    lang: code, langName, nativeName, phase: 'probe', nativeStrings: new Set(), toEn: new Map(), enToNative: new Map(),
    collected: new Set(), produced: new Set(), toTarget: new Map(), instance: null, fontReady: false,
    firstTargetPage: Infinity, suspend: false, images: new Map(),
  };
  active = ctx;
  try {
    const fontPromise = loadFontBase64(FONT_BY_LANG[code]);

    await build();
    if (ctx.nativeStrings.size) {
      const native = Array.from(ctx.nativeStrings);
      ctx.toEn = await translate(native, code, 'to_en');
      ctx.toEn.forEach((en, nat) => ctx.enToNative.set(key(en), nat));
    }

    ctx.phase = 'en';
    await build();

    const pending: string[] = [];
    ctx.collected.forEach((s) => {
      const k = key(s);
      if (!k || SKIP_RE.test(k) || ctx.toTarget.has(k)) return;
      const native = ctx.enToNative.get(k);
      if (native) ctx.toTarget.set(k, native);
      else pending.push(k);
    });
    const unique = Array.from(new Set(pending));
    const [translated] = await Promise.all([translate(unique, code, 'to_target'), fontPromise]);
    translated.forEach((v, k) => ctx.toTarget.set(k, v));

    ctx.phase = 'target';
    return await build();
  } catch (e) {
    console.warn('Bilingual report failed, falling back to English', e);
    active = null;
    toast.warning(`Couldn't add the ${langName} version — sharing the English report.`);
    return build();
  } finally {
    active = null;
  }
}
