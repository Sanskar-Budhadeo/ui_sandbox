import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, CheckCircle2, XCircle, MailX } from "lucide-react";

type State = "loading" | "ready" | "already" | "invalid" | "submitting" | "done" | "error";

export default function Unsubscribe() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<State>("loading");
  const [email, setEmail] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    if (!token) {
      setState("invalid");
      setErrorMsg("Missing unsubscribe token.");
      return;
    }
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('handle-email-unsubscribe', {
          method: 'GET',
          headers: { 'x-unsubscribe-token': token },
        });
        if (error) {
          setState("invalid");
          setErrorMsg(data?.error ?? error.message ?? "This unsubscribe link is invalid or has expired.");
          return;
        }
        if (data?.alreadyUnsubscribed || data?.status === "already_unsubscribed") {
          setEmail(data?.email ?? "");
          setState("already");
          return;
        }
        setEmail(data?.email ?? "");
        setState("ready");
      } catch (e: any) {
        setState("error");
        setErrorMsg(e?.message ?? "Something went wrong.");
      }
    })();
  }, [token]);

  const confirm = async () => {
    setState("submitting");
    try {
      const { data, error } = await supabase.functions.invoke("handle-email-unsubscribe", {
        body: { token },
      });
      if (error) throw error;
      if (data?.email) setEmail(data.email);
      setState("done");
    } catch (e: any) {
      setState("error");
      setErrorMsg(e?.message ?? "Failed to unsubscribe. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <MailX className="h-6 w-6 text-muted-foreground" />
          </div>
          <CardTitle>Email preferences</CardTitle>
          <CardDescription>Manage your Medikno email subscription</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          {state === "loading" && (
            <div className="flex flex-col items-center gap-2 py-6 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Validating your link…</span>
            </div>
          )}

          {state === "ready" && (
            <>
              <p className="text-sm text-muted-foreground">
                {email ? <>Unsubscribe <strong>{email}</strong> from Medikno emails?</> : "Unsubscribe from Medikno emails?"}
              </p>
              <Button className="w-full" onClick={confirm}>Confirm unsubscribe</Button>
            </>
          )}

          {state === "submitting" && (
            <div className="flex flex-col items-center gap-2 py-6 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Updating your preferences…</span>
            </div>
          )}

          {state === "done" && (
            <div className="flex flex-col items-center gap-2 py-4">
              <CheckCircle2 className="h-8 w-8 text-scoring-excellent" />
              <p className="text-sm">
                {email ? <><strong>{email}</strong> has been unsubscribed.</> : "You have been unsubscribed."}
              </p>
              <p className="text-xs text-muted-foreground">You will no longer receive these emails.</p>
            </div>
          )}

          {state === "already" && (
            <div className="flex flex-col items-center gap-2 py-4">
              <CheckCircle2 className="h-8 w-8 text-scoring-good" />
              <p className="text-sm">
                {email ? <><strong>{email}</strong> is already unsubscribed.</> : "This address is already unsubscribed."}
              </p>
            </div>
          )}

          {(state === "invalid" || state === "error") && (
            <div className="flex flex-col items-center gap-2 py-4">
              <XCircle className="h-8 w-8 text-scoring-poor" />
              <p className="text-sm text-muted-foreground">{errorMsg}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
