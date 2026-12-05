import { readFileSync, readdirSync, statSync } from 'fs';
import { join, basename, relative } from 'path';

const ROOT = join(__dirname, '..', '..', '..');
const SRC = join(ROOT, 'src');

export interface ParsedRoute {
  path: string;
  component: string;
  file: string;
}

export interface RouteFileReport {
  file: string;
  routes: ParsedRoute[];
  imports: Set<string>;
  duplicatePaths: string[];
  unresolvedComponents: string[];
}

const ROUTE_FILES = [
  'src/App.tsx',
  'src/admin/AdminRoutes.tsx',
  'src/clinic-admin/ClinicAdminRoutes.tsx',
  'src/doctor/DoctorRoutes.tsx',
  'src/staff/StaffRoutes.tsx',
  'src/consumer/ConsumerRoutes.tsx',
  'src/kiosk/KioskRoutes.tsx',
  'src/dermatoscope/DermatoscopeRoutes.tsx',
  'src/gp/GPRoutes.tsx',
  'src/academy/AcademyRoutes.tsx',
];

export function listRouteFiles(): string[] {
  return ROUTE_FILES.map((f) => join(ROOT, f)).filter((p) => {
    try { statSync(p); return true; } catch { return false; }
  });
}

export function parseRouteFile(absPath: string): RouteFileReport {
  const src = readFileSync(absPath, 'utf-8');
  const imports = new Set<string>();
  // import Foo from '...'  OR  import { A, B } from '...'
  const importRe = /import\s+(?:(\w+)|\{([^}]+)\})\s+from\s+['"][^'"]+['"]/g;
  let m: RegExpExecArray | null;
  while ((m = importRe.exec(src))) {
    if (m[1]) imports.add(m[1]);
    if (m[2]) m[2].split(',').forEach((n) => {
      const name = n.trim().split(/\s+as\s+/i)[1] || n.trim();
      if (name) imports.add(name);
    });
  }
  // Also collect locally-declared components (const X = ..., function X)
  for (const re of [/(?:^|\n)\s*(?:export\s+)?const\s+(\w+)\s*[:=]/g, /(?:^|\n)\s*(?:export\s+)?function\s+(\w+)\s*\(/g]) {
    while ((m = re.exec(src))) imports.add(m[1]);
  }

  const routes: ParsedRoute[] = [];
  // <Route path="..." element={<Component ...>...} />
  const routeRe = /<Route\s+[^>]*path=["']([^"']+)["'][^>]*element=\{<(\w+)/g;
  while ((m = routeRe.exec(src))) {
    routes.push({ path: m[1], component: m[2], file: absPath });
  }
  // also <Route index element={<Component>} />
  const indexRe = /<Route\s+[^>]*\bindex\b[^>]*element=\{<(\w+)/g;
  while ((m = indexRe.exec(src))) {
    routes.push({ path: '(index)', component: m[1], file: absPath });
  }

  const seen = new Map<string, number>();
  routes.forEach((r) => seen.set(r.path, (seen.get(r.path) || 0) + 1));
  const duplicatePaths = [...seen.entries()].filter(([, c]) => c > 1).map(([p]) => p);

  const unresolvedComponents = routes
    .filter((r) => !imports.has(r.component))
    .map((r) => r.component);

  return { file: relative(ROOT, absPath), routes, imports, duplicatePaths, unresolvedComponents };
}

export function listPageFiles(): string[] {
  const out: string[] = [];
  function walk(dir: string) {
    let entries: string[] = [];
    try { entries = readdirSync(dir); } catch { return; }
    for (const e of entries) {
      const full = join(dir, e);
      let st;
      try { st = statSync(full); } catch { continue; }
      if (st.isDirectory()) walk(full);
      else if (/\.(tsx)$/.test(e) && /\/pages\//.test(full.replace(/\\/g, '/'))) out.push(full);
    }
  }
  walk(SRC);
  return out;
}

export function pageNameFromPath(file: string): string {
  return basename(file).replace(/\.tsx$/, '');
}
