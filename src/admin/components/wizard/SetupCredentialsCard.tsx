import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Check, Copy, KeyRound, MailCheck, MailX } from 'lucide-react';
import { toast } from 'sonner';

export interface SetupCredential {
  email: string;
  password: string;
  userName: string;
  role: string;
  emailSent?: boolean | null;
  emailError?: string | null;
}

interface SetupCredentialsCardProps {
  credentials: SetupCredential[];
}

export function SetupCredentialsCard({ credentials }: SetupCredentialsCardProps) {
  const [copied, setCopied] = useState<string | null>(null);

  if (credentials.length === 0) return null;

  const copy = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((current) => (current === key ? null : current)), 2000);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Could not copy — please select the text manually');
    }
  };

  return (
    <Card className="border-primary/30">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4 text-primary" />
          Login details created in this setup
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {credentials.map((credential, index) => {
          const sent = credential.emailSent;
          return (
            <div key={`${credential.email}-${index}`} className="rounded-xl border border-border bg-muted/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{credential.userName}</p>
                  <p className="text-xs text-muted-foreground">{credential.role}</p>
                </div>
                {sent === true && (
                  <Badge variant="outline" className="gap-1 border-primary/40 text-primary">
                    <MailCheck className="h-3 w-3" /> Emailed
                  </Badge>
                )}
                {sent === false && (
                  <Badge variant="destructive" className="gap-1">
                    <MailX className="h-3 w-3" /> Email not sent
                  </Badge>
                )}
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground">Login email</p>
                    <p className="truncate text-sm font-medium">{credential.email}</p>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => copy(`${index}-email`, credential.email, 'Email')}
                  >
                    {copied === `${index}-email` ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground">Temporary password</p>
                    <p className="truncate font-mono text-sm font-semibold">{credential.password}</p>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => copy(`${index}-password`, credential.password, 'Password')}
                  >
                    {copied === `${index}-password` ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              {sent === false && (
                <p className="mt-2 text-xs text-destructive">
                  {credential.emailError
                    ? `Email could not be sent: ${credential.emailError}`
                    : 'Email could not be sent — share these details directly.'}
                </p>
              )}
            </div>
          );
        })}

        <p className="text-xs text-muted-foreground">
          These temporary passwords are only shown while this setup is open. Each person
          also received an email with a link to set their own password.
        </p>
      </CardContent>
    </Card>
  );
}
