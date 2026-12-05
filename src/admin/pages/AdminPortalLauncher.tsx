import { useState } from 'react';
import { ExternalLink, Copy, Check } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PORTALS, getPortalUrl, isProductionHost } from '@/lib/portalUrls';
import { toast } from 'sonner';

export default function AdminPortalLauncher() {
  const [copied, setCopied] = useState<string | null>(null);
  const prod = isProductionHost();

  const handleCopy = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(key);
      toast.success('Login URL copied');
      setTimeout(() => setCopied(null), 1500);
    } catch {
      toast.error('Could not copy');
    }
  };

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="sr-only">Portals</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Open any Medikno portal's login screen.{' '}
          {prod
            ? 'Production — each portal opens on its own subdomain.'
            : 'Dev / preview — all portals share this origin, so links stay on the current host.'}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PORTALS.map((p) => {
          const url = getPortalUrl(p.key, 'login');
          const isAbsolute = url.startsWith('http');
          return (
            <Card key={p.key} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{p.label}</CardTitle>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant={isAbsolute ? 'default' : 'secondary'} className="text-[10px]">
                      {isAbsolute ? 'prod' : 'local'}
                    </Badge>
                    {!p.deployed && (
                      <Badge variant="outline" className="text-[10px]">
                        shared host
                      </Badge>
                    )}
                  </div>
                </div>
                <CardDescription className="text-xs">{p.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between gap-3">
                <code className="block text-[11px] text-muted-foreground bg-muted rounded px-2 py-1.5 break-all">
                  {url}
                </code>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      if (isAbsolute) {
                        window.open(url, '_blank', 'noopener,noreferrer');
                      } else {
                        window.location.href = url;
                      }
                    }}
                  >
                    <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                    Open login
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleCopy(url, p.key)}
                    aria-label="Copy URL"
                  >
                    {copied === p.key ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Overriding portal URLs</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            Portal hosts are resolved automatically: production uses{' '}
            <code className="text-xs">*.example.com</code> subdomains, dev/preview stays on the
            current origin. To point a portal somewhere else (e.g. a staging URL), set the
            corresponding build-time env var:
          </p>
          <ul className="list-disc pl-5 space-y-0.5 text-xs">
            {PORTALS.map((p) => (
              <li key={p.key}>
                <code>{p.envVar}</code> — {p.label}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
