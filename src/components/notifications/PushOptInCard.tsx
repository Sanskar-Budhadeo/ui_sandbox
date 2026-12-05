import { useState } from 'react';
import { Bell, BellOff, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { enablePush, disablePush, isPushEnabledOnThisDevice, pushStatusMessage } from '@/lib/push';

const DISMISS_KEY = 'medikno_push_prompt_dismissed';

/** variant="card": one-time Dashboard prompt. variant="toggle": on/off row for Profile. */
export const PushOptInCard = ({ variant = 'card' }: { variant?: 'card' | 'toggle' }) => {
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(isPushEnabledOnThisDevice());
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(localStorage.getItem(DISMISS_KEY) === '1');

  const turnOn = async () => {
    setBusy(true);
    const status = await enablePush(true);
    setBusy(false);
    const msg = pushStatusMessage[status];
    toast({ ...msg, variant: status === 'registered' ? 'default' : 'destructive' });
    if (status === 'registered') setEnabled(true);
  };

  const turnOff = async () => {
    setBusy(true);
    await disablePush();
    setBusy(false);
    setEnabled(false);
    toast({ title: 'Notifications off', description: 'This device will no longer get Medikno notifications.' });
  };

  if (variant === 'toggle') {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          {enabled ? <Bell className="h-4 w-4 shrink-0 text-primary" /> : <BellOff className="h-4 w-4 shrink-0 text-muted-foreground" />}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">App notifications</p>
            <p className="text-xs text-muted-foreground truncate">Reminders & report alerts</p>
          </div>
        </div>
        <Switch checked={enabled} disabled={busy} onCheckedChange={(v) => (v ? turnOn() : turnOff())} aria-label="App notifications" />
      </div>
    );
  }

  if (enabled || dismissed) return null;

  return (
    <div className="relative flex items-start gap-3 rounded-2xl border border-primary/20 bg-accent p-4">
      <Bell className="h-5 w-5 text-primary shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-accent-foreground">Turn on notifications</p>
        <p className="text-xs text-muted-foreground mt-0.5">Get appointment reminders and know as soon as your reports are ready.</p>
        <Button size="sm" className="mt-3 h-9" onClick={turnOn} disabled={busy}>
          {busy ? 'Turning on…' : 'Turn on'}
        </Button>
      </div>
      <button
        type="button"
        aria-label="Dismiss"
        className="text-muted-foreground hover:text-foreground"
        onClick={() => { localStorage.setItem(DISMISS_KEY, '1'); setDismissed(true); }}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
