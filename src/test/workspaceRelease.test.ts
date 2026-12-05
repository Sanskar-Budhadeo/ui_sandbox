import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const release = createRequire(import.meta.url)('../../scripts/release/workspace-release.cjs');

const { VERSIONS, BUCKET, selectMigrations, validBucket } = release;
const workspaceFiles = VERSIONS.map(version => `${version}_approved.sql`);

describe('isolated workspace promotion', () => {
  it('selects exactly the four approved workspace versions and preserves applied history', () => {
    expect(VERSIONS).toEqual(['20261122124506', '20261122124555', '20261122124837', '20261122125012']);
    const selected = selectMigrations(['00000000000000_baseline.sql', '20261121170000_unrelated_billing.sql', ...workspaceFiles.reverse()], ['00000000000000']);
    expect(selected).toEqual(['00000000000000_baseline.sql', ...VERSIONS.map(version => `${version}_approved.sql`)]);
  });
  it('refuses missing historical migrations rather than fabricating records', () => {
    expect(() => selectMigrations(workspaceFiles, ['20260929120000'])).toThrow('Missing checked-in migration');
  });
  it('refuses duplicate versions and unsafe filenames', () => {
    expect(() => selectMigrations([...workspaceFiles, `${VERSIONS[0]}_duplicate.sql`], [])).toThrow('Duplicate');
    expect(() => selectMigrations(['../outside.sql', ...workspaceFiles], [])).toThrow('Invalid');
  });
});

describe('private knowledge storage', () => {
  it('requires private storage with an exact 10 MB limit', () => {
    expect(BUCKET.file_size_limit).toBe(10485760);
    expect(validBucket(BUCKET)).toBe(true);
    expect(validBucket({ ...BUCKET, public: true })).toBe(false);
    expect(validBucket({ ...BUCKET, file_size_limit: 10485761 })).toBe(false);
  });
  it('accepts only PDF, DOCX, text and Markdown', () => {
    expect(BUCKET.allowed_mime_types).toEqual(['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'text/markdown']);
    expect(validBucket({ ...BUCKET, allowed_mime_types: [...BUCKET.allowed_mime_types, 'text/html'] })).toBe(false);
  });
});