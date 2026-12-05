import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

const allowedPortalsByVariant: Record<string, string[]> = {
  unified: ['consumer', 'clinic', 'doctor', 'staff', 'admin', 'gp', 'gp-derma', 'academy', 'kiosk', 'dermatoscope'],
  consumer: ['consumer'],
  clinic: ['clinic', 'doctor', 'staff', 'kiosk', 'dermatoscope'],
  admin: ['admin'],
  gp: ['gp'],
  'gp-derma': ['gp-derma'],
  academy: ['academy'],
  kiosk: ['kiosk'],
  dermatoscope: ['dermatoscope'],
  attendance: ['attendance'],
};

const portalRouteMap: Record<string, string[]> = {
  consumer: ['ConsumerRoutes'],
  clinic: ['ClinicAdminRoutes'],
  doctor: ['DoctorRoutes'],
  staff: ['StaffRoutes'],
  admin: ['AdminRoutes'],
  gp: ['GPRoutes'],
  'gp-derma': ['GPDermaRoutes', 'pages/GPDermaOnboarding'],
  academy: ['AcademyRoutes'],
  kiosk: ['KioskRoutes'],
  dermatoscope: ['DermatoscopeRoutes', 'pages/DermatoscopeLogin'],
  attendance: ['attendance/AttendanceApp'],
};

function createPortalPrunerPlugin(activeVariant?: string) {
  if (!activeVariant || !allowedPortalsByVariant[activeVariant]) {
    return null;
  }

  const allowed = allowedPortalsByVariant[activeVariant];
  const emptyStub = path.resolve(__dirname, './src/components/routing/EmptyPortalStub.tsx');

  return {
    name: 'portal-variant-pruner',
    enforce: 'pre' as const,
    resolveId(id: string) {
      const normalizedId = id.replace(/\\/g, '/');
      for (const [portalKey, routeNames] of Object.entries(portalRouteMap)) {
        if (!allowed.includes(portalKey)) {
          for (const routeName of routeNames) {
            if (
              normalizedId.includes(`${portalKey}/${routeName}`) ||
              normalizedId.endsWith(`/${routeName}`) ||
              normalizedId.endsWith(`/${routeName}.tsx`) ||
              normalizedId.endsWith(`/${routeName}.ts`)
            ) {
              return emptyStub;
            }
          }
        }
      }
      return null;
    },
  };
}

export default defineConfig(({ mode }) => {
  const activeVariant = mode === 'development'
    ? undefined
    : (process.env.VITE_APP_VARIANT || (mode !== 'production' ? mode : undefined));

  const prunerAliases: Record<string, string> = {};
  if (activeVariant && allowedPortalsByVariant[activeVariant]) {
    const allowed = allowedPortalsByVariant[activeVariant];
    const emptyStub = path.resolve(__dirname, './src/components/routing/EmptyPortalStub.tsx');
    for (const [portalKey, routeNames] of Object.entries(portalRouteMap)) {
      if (!allowed.includes(portalKey)) {
        for (const routeName of routeNames) {
          prunerAliases[`./${portalKey}/${routeName}`] = emptyStub;
          prunerAliases[`@/${portalKey}/${routeName}`] = emptyStub;
        }
      }
    }
  }

  const sandboxUrl = 'https://sandbox.local';
  const sandboxProjectId = 'sandbox-project';
  const sandboxKey = 'sandbox-anon-key';

  return {
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(sandboxUrl),
      'import.meta.env.VITE_SUPABASE_PROJECT_ID': JSON.stringify(sandboxProjectId),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(sandboxKey),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(sandboxKey),
      'import.meta.env.VITE_APP_VARIANT': JSON.stringify(activeVariant || 'unified'),
    },
    server: {
      host: true,
      port: 8080,
    },
    plugins: [
      createPortalPrunerPlugin(activeVariant),
      react(),
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
        ...prunerAliases,
      },
      dedupe: ["react", "react-dom", "react/jsx-runtime"],
    },
    build: {
      target: ['es2019', 'chrome87', 'safari14', 'firefox78'],
      cssTarget: ['chrome87', 'safari14'],
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
    },
  };
});
