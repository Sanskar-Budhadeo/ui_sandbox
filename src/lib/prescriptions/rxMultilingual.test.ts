import { beforeEach, describe, expect, it, vi } from 'vitest';
const translate = vi.hoisted(() => vi.fn());
vi.mock('@/lib/translation/documentTranslate', () => ({ translateStrings: translate }));
import { resolveRxMultilingual, translateRxHtml } from './rxMultilingual';
import { resolveRxStyle } from './rxPrintStyle';
const source = `<div><p>Patient: Jane</p><div data-rx-diagnosis><strong>Diagnosis</strong><p>Eczema</p></div><table><thead><tr><th>Medicine</th><th>Dosage</th><th>Duration</th><th>Instructions</th></tr></thead><tbody><tr><td>Tacrolimus 0.1%</td><td>Thin layer</td><td>10 days</td><td>Apply at night</td></tr></tbody></table><div data-rx-advice><strong>Advice</strong><p>Moisturise daily</p></div><section><span data-no-translate>CBC</span> (<span data-rx-lab-advice>Fasting</span>)</section></div>`;
beforeEach(() => {
  translate.mockReset();
  translate.mockImplementation(async (strings: string[]) => strings.map(s => s === 'Apply at night' ? 'रात्री लावा' : `मराठी ${s}`));
});
const visible = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent || '';
describe('clinic prescription language policy', () => {
  it('keeps English as the default and preserves saved Marathi single-language settings', () => {
    expect(resolveRxStyle().multilingual.default_language).toBe('en');
    const saved = resolveRxStyle({ multilingual: resolveRxMultilingual({ default_language: 'mr', mode: 'single', translate_diagnosis: true }) });
    expect(resolveRxStyle(JSON.parse(JSON.stringify(saved))).multilingual).toEqual(saved.multilingual);
  });
  it('dual mode includes both English and Marathi clinical instructions', async () => {
    const output = visible(await translateRxHtml(source, resolveRxMultilingual({ default_language: 'mr', mode: 'dual' })));
    expect(output).toContain('Apply at nightरात्री लावा');
  });
  it('single mode replaces selected English clinical instructions, not medicine or patient identity', async () => {
    const output = visible(await translateRxHtml(source, resolveRxMultilingual({ default_language: 'mr', mode: 'single' })));
    expect(output).not.toContain('Apply at night');
    expect(output).toContain('रात्री लावा');
    const sent = translate.mock.calls[0][0] as string[];
    expect(sent).not.toContain('Tacrolimus 0.1%'); expect(sent).not.toContain('Patient: Jane'); expect(sent).not.toContain('CBC');
    expect(output).toContain('Tacrolimus 0.1%');
  });
  it.each([
    ['translate_instructions', 'Apply at night'], ['translate_dosage_duration', '10 days'],
    ['translate_headers', 'Medicine'], ['translate_advice', 'Moisturise daily'],
    ['translate_diagnosis', 'Eczema'], ['translate_lab_advice', 'Fasting'],
  ] as const)('honours the disabled %s setting', async (key, value) => {
    await translateRxHtml(source, resolveRxMultilingual({ default_language: 'mr', [key]: false }));
    expect(translate.mock.calls[0][0]).not.toContain(value);
  });
  it('can enable diagnosis translation explicitly', async () => {
    await translateRxHtml(source, resolveRxMultilingual({ default_language: 'mr', translate_diagnosis: true }));
    expect(translate.mock.calls[0][0]).toContain('Eczema');
  });
  it('an individual English override does not call translation', async () => {
    expect(await translateRxHtml(source, resolveRxMultilingual({ default_language: 'mr' }), 'en')).toBe(source);
    expect(translate).not.toHaveBeenCalled();
  });
  it('uses medicine instruction fields even in older tables with different columns', async () => {
    await translateRxHtml('<table><thead><tr><th>Medicine</th></tr></thead><tbody><tr><td>Tacrolimus</td><td data-rx-translate="instructions">Apply at night</td></tr></tbody></table>', resolveRxMultilingual({ default_language: 'mr' }));
    expect(translate.mock.calls[0][0]).toContain('Apply at night');
    expect(translate.mock.calls[0][0]).not.toContain('Tacrolimus');
  });
  it('translation errors reject output rather than silently issuing a different language', async () => {
    translate.mockRejectedValueOnce(new Error('Translation unavailable'));
    await expect(translateRxHtml(source, resolveRxMultilingual({ default_language: 'mr' }))).rejects.toThrow('Translation unavailable');
  });
});
