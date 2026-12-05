import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, Trash2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';

type Mode = 'pseudonymise' | 'hard_erasure';

interface Props {
  redirectTo?: string;
  variant?: 'consumer' | 'gp';
}

/**
 * Two-mode account-deletion form:
 *  - pseudonymise: PII stripped, clinical rows retained under tombstone id
 *  - hard_erasure: PII stripped AND research mapping removed (irreversible)
 *
 * Legal basis surfaced inline. Calls the `delete-account` edge function.
 */
export const DeleteAccountFlow: React.FC<Props> = ({ redirectTo = '/login', variant = 'consumer' }) => {
  const [mode, setMode] = useState<Mode>('pseudonymise');
  const [confirm, setConfirm] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const requiredWord = mode === 'hard_erasure' ? 'ERASE' : 'PSEUDONYMISE';

  const handleSubmit = async () => {
    if (confirm !== requiredWord) {
      toast({ variant: 'destructive', title: 'Confirmation required', description: `Type ${requiredWord} to confirm.` });
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('delete-account', {
        body: { mode, reason: reason || undefined },
      });
      if (error) throw error;
      toast({ title: 'Request recorded', description: (data as any)?.message ?? 'Your request is recorded.' });
      await supabase.auth.signOut();
      navigate(redirectTo);
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Could not submit', description: e.message });
    } finally {
      setLoading(false);
    }
  };

  const accent = variant === 'gp' ? 'emerald' : 'primary';

  return (
    <div className="space-y-4">
      <Card className="border-destructive/30 shadow-sm">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center flex-shrink-0">
              <Trash2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Delete my account</h3>
              <p className="text-xs text-muted-foreground">
                Choose how much data you want removed. Under DPDPA 2023 §17, we may retain clinical records
                needed for medico-legal compliance. We will always remove your identifying details.
              </p>
            </div>
          </div>

          <RadioGroup value={mode} onValueChange={(v) => { setMode(v as Mode); setConfirm(''); }} className="space-y-3">
            <label
              htmlFor="mode-pseudonymise"
              className={`flex gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                mode === 'pseudonymise' ? `border-${accent} bg-${accent}/5` : 'border-border'
              }`}
            >
              <RadioGroupItem value="pseudonymise" id="mode-pseudonymise" className="mt-1" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <p className="text-sm font-medium">Pseudonymise my account <span className="text-[10px] font-normal text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded ml-1">Recommended</span></p>
                </div>
                <ul className="text-xs text-muted-foreground mt-1 space-y-0.5 list-disc pl-4">
                  <li>Name, phone, email, address, DOB and face removed immediately.</li>
                  <li>Clinical rows kept under an anonymous tombstone ID (DPDPA §17(1)(b), Indian medical-record retention).</li>
                  <li>Already-exported anonymised research data stays statistically valid.</li>
                  <li>You will be signed out. You cannot log back in with this account.</li>
                </ul>
              </div>
            </label>

            <label
              htmlFor="mode-hard"
              className={`flex gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                mode === 'hard_erasure' ? 'border-destructive bg-destructive/5' : 'border-border'
              }`}
            >
              <RadioGroupItem value="hard_erasure" id="mode-hard" className="mt-1" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-destructive" />
                  <p className="text-sm font-medium">Hard erasure</p>
                </div>
                <ul className="text-xs text-muted-foreground mt-1 space-y-0.5 list-disc pl-4">
                  <li>Everything above, PLUS the research-ID mapping is deleted.</li>
                  <li>Any anonymised data already in research aggregates cannot be recalled — it stays as anonymous aggregate stats only.</li>
                  <li>Irreversible. Processed within 30 days per DPDPA §12.</li>
                </ul>
              </div>
            </label>
          </RadioGroup>

          <div className="space-y-2">
            <Label htmlFor="reason" className="text-xs">Reason (optional)</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={2000}
              rows={2}
              placeholder="Helps us improve. Not required."
              className="text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm" className="text-xs">
              Type <span className="font-mono font-semibold">{requiredWord}</span> to confirm
            </Label>
            <Input
              id="confirm"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value.toUpperCase())}
              placeholder={requiredWord}
              className="font-mono"
            />
          </div>

          <Button
            variant="destructive"
            className="w-full"
            disabled={loading || confirm !== requiredWord}
            onClick={handleSubmit}
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mode === 'hard_erasure' ? 'Permanently erase account' : 'Pseudonymise account'}
          </Button>

          <p className="text-[10px] text-muted-foreground text-center">
            Questions? Email <a className="underline" href="mailto:privacy@example.com">privacy@example.com</a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default DeleteAccountFlow;
