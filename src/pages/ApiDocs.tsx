import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const CDN = "https://unpkg.com/swagger-ui-dist@5.17.14";

const loadCss = (href: string) => {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = href;
  document.head.appendChild(l);
};

const loadScript = (src: string) =>
  new Promise<void>((resolve, reject) => {
    if ((window as any).SwaggerUIBundle) return resolve();
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load Swagger UI"));
    document.body.appendChild(s);
  });

/** Public interactive docs for the MediKno REST gateway (n8n / WhatsApp / voice vendors). */
export default function ApiDocs() {
  const ref = useRef<HTMLDivElement>(null);
  const tokenRef = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const base = `${(supabase as any).supabaseUrl}/functions/v1/voice-api`;
  const [access, setAccess] = useState<"checking" | "yes" | "no" | "signed_out">("checking");

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return setAccess("signed_out");
      tokenRef.current = s.session.access_token;
      const { data, error } = await (supabase as any).rpc("is_developer");
      setAccess(!error && data ? "yes" : "no");
    })();
  }, []);

  useEffect(() => {
    if (access !== "yes") return;
    document.title = "MediKno API Docs";
    loadCss(`${CDN}/swagger-ui.css`);
    loadScript(`${CDN}/swagger-ui-bundle.js`)
      .then(() => {
        (window as any).SwaggerUIBundle({
          url: `${base}/openapi.json`,
          requestInterceptor: (r: any) => {
            if (String(r.url).endsWith("/openapi.json") && tokenRef.current) r.headers.Authorization = `Bearer ${tokenRef.current}`;
            return r;
          },
          domNode: ref.current,
          deepLinking: true,
          persistAuthorization: true,
          tryItOutEnabled: true,
          docExpansion: "list",
        });
      })
      .catch((e) => setError(e.message));
  }, [base, access]);

  if (access !== "yes") {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-3">
          <h1 className="text-heading-lg text-white">MediKno <span className="text-emerald-400">API Docs</span></h1>
          <p className="text-body-sm text-white/60">
            {access === "checking" && "Checking access…"}
            {access === "signed_out" && "Please sign in with your developer account to view the API docs."}
            {access === "no" && "This page is only for Medikno developer accounts. Ask a Super Admin to grant access."}
          </p>
          {access === "signed_out" && (
            <a href="/portal-login" className="inline-block rounded-md bg-primary px-4 py-2 text-primary-foreground">Sign in</a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-[#0a0a0a] px-6 py-8">
        <p className="text-body-xs uppercase tracking-[0.3em] text-emerald-400">Developer</p>
        <h1 className="text-heading-lg text-white">
          MediKno <span className="text-emerald-400">REST API</span>
        </h1>
        <p className="text-body-sm text-white/60 mt-2 max-w-2xl">
          Connect WhatsApp (Green API), n8n and voice agents. Click <b>Authorize</b> and paste your
          clinic key (<code>mk_live_…</code>) in the <code>X-Medikno-Api-Key</code> field. Each key is locked to one clinic.
        </p>
        <p className="text-body-xs text-white/50 mt-2 break-all">Base URL: {base}/api/v1/voice</p>
      </header>
      {error && <p className="p-6 text-destructive">{error}</p>}
      <div ref={ref} className="bg-card" />
    </div>
  );
}
