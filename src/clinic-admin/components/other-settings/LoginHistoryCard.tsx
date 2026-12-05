import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Shield, History } from 'lucide-react';
import { LoginHistoryDialog } from '@/doctor/components/settings/LoginHistoryDialog';

/**
 * LoginHistoryCard — reusable wrapper around the LoginHistoryDialog.
 * Displayed in clinic-admin OtherSettings so staff can review their own
 * active sessions and revoke access from other devices.
 */
export function LoginHistoryCard() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <CardTitle>Login & Session History</CardTitle>
          </div>
          <CardDescription>
            Review recent sign-ins and active sessions for your account. You can also revoke
            access from other devices.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={() => setOpen(true)}>
            <History className="h-4 w-4 mr-2" />
            View Login History
          </Button>
        </CardContent>
      </Card>

      <LoginHistoryDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
