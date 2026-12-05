import { describe, it, expect } from 'vitest';
import { isHtmlDocument, enhanceHtmlDocument } from '@/lib/storage/viewDocument';

describe('viewDocument utility', () => {
  it('correctly identifies HTML documents by mime_type, category, or file extension', () => {
    expect(isHtmlDocument({ mime_type: 'text/html' })).toBe(true);
    expect(isHtmlDocument({ document_category: 'intake_form' })).toBe(true);
    expect(isHtmlDocument({ file_url: 'https://storage/intake-123.html' })).toBe(true);
    expect(isHtmlDocument({ document_name: 'Intake Form.html' })).toBe(true);
    expect(isHtmlDocument({ file_url: 'scans/case-123.pdf', mime_type: 'application/pdf' })).toBe(false);
    expect(isHtmlDocument({ file_url: 'photos/photo.png', mime_type: 'image/png' })).toBe(false);
  });

  it('enhances raw intake HTML with custom styling and print action bar', () => {
    const raw = `<!doctype html><html><head><meta charset="utf-8"><title>AURORA CLINIC</title></head><body><h2>AURORA CLINIC</h2><table><tr><th>Name</th><td>Test</td></tr></table></body></html>`;
    const enhanced = enhanceHtmlDocument(raw, 'AURORA CLINIC');

    expect(enhanced).toContain('medikno-document-viewer-styles');
    expect(enhanced).toContain('print-action-bar');
    expect(enhanced).toContain('Print / Save as PDF');
    expect(enhanced).toContain('AURORA CLINIC');
  });

  it('handles HTML without head or body tags safely', () => {
    const raw = `<h2>Patient Intake</h2><p>Answers</p>`;
    const enhanced = enhanceHtmlDocument(raw, 'Intake Form');

    expect(enhanced).toContain('medikno-document-viewer-styles');
    expect(enhanced).toContain('print-action-bar');
    expect(enhanced).toContain('Patient Intake');
  });
});
