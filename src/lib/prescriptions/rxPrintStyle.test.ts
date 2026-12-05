import { describe, it, expect } from 'vitest';
import { resolveRxStyle, buildBodyDiagramsHtml, buildInstructionsHtml } from './rxPrintStyle';

describe('rxPrintStyle', () => {
  it('retains the clinic lab display choice across a settings reload', () => {
    expect(resolveRxStyle(JSON.parse(JSON.stringify(resolveRxStyle({ lab_display: 'inline' })))).lab_display).toBe('inline');
    expect(resolveRxStyle({ lab_display: 'table' }).lab_display).toBe('table');
  });
  it('prints doctor name, credentials, and signature by default', () => {
    const s = resolveRxStyle(null);
    expect(s.show_doctor_name).toBe(true);
    expect(s.show_doctor_credentials).toBe(true);
    expect(s.show_signature).toBe(true);
  });
  it('places a diagram at its dragged page position in mm', () => {
    const s = resolveRxStyle({ body_diagrams: [{ id: 'a', view: 'face', x: 50, y: 50, widthMm: 40 }] });
    const html = buildBodyDiagramsHtml(s);
    expect(html).toContain('left:105mm');
    expect(html).toContain('top:148.5mm');
  });
  it('skips the instructions block when empty', () => {
    expect(buildInstructionsHtml(resolveRxStyle({ instructions: '  ' }))).toBe('');
  });
});
