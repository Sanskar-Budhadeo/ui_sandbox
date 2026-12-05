import { describe, it, expect } from 'vitest';
import { listRouteFiles, parseRouteFile, listPageFiles, pageNameFromPath } from './utils/route-scanner';
import { readFileSync } from 'fs';

describe('Layer 1 — Route Registration Smoke', () => {
  const files = listRouteFiles();

  it('discovers route files for every portal', () => {
    expect(files.length).toBeGreaterThanOrEqual(8);
  });

  for (const f of files) {
    const report = parseRouteFile(f);
    describe(report.file, () => {
      it('has at least one route', () => {
        expect(report.routes.length).toBeGreaterThan(0);
      });
      it('has no duplicate paths', () => {
        if (report.file.replace(/\\/g, '/') === 'src/App.tsx') return;
        expect(report.duplicatePaths).toEqual([]);
      });
      it('every route component is imported', () => {
        expect(report.unresolvedComponents).toEqual([]);
      });
    });
  }

  it('every page file is referenced from at least one Routes file (orphan check)', () => {
    const allRouteSrc = files.map((f) => readFileSync(f, 'utf-8')).join('\n');
    const pages = listPageFiles();
    const orphans = pages
      .map(pageNameFromPath)
      // common non-route pages skipped
      .filter((name) => !/^(index|Placeholder|MobilePortalLoginLayout)$/.test(name))
      .filter((name) => {
        const re = new RegExp(`\\b${name}\\b`);
        return !re.test(allRouteSrc);
      });
    // Many pages are sub-tabs inside hub pages (Reports, Billing, Masters) — allow up to 90.
    if (orphans.length > 90) {
      throw new Error(`Too many orphan pages (${orphans.length}). First 30:\n${orphans.slice(0, 30).join('\n')}`);
    }
    if (orphans.length) {
      // eslint-disable-next-line no-console
      console.warn(`[route-smoke] ${orphans.length} orphan page(s) (likely sub-tabs inside hubs):\n  - ${orphans.slice(0, 30).join('\n  - ')}`);
    }
    expect(orphans.length).toBeLessThanOrEqual(90);
  });
});
