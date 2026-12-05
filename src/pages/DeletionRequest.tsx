import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, Loader2, ShieldAlert, Trash2, ArrowLeft, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Link } from "react-router-dom";

interface Props {
  variant: "account" | "data";
}

const schema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Valid email required").max(255),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  reason: z.string().trim().max(1000).optional().or(z.literal("")),
});

export default function DeletionRequest({ variant }: Props) {
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", reason: "" });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const isAccount = variant === "account";
  const title = isAccount ? "Delete your Medikno account" : "Delete your Medikno data";
  const metaTitle = isAccount
    ? "Delete Account – Medikno"
    : "Delete My Data – Medikno";
  const metaDesc = isAccount
    ? "Request permanent deletion of your Medikno account and associated personal data."
    : "Request deletion of personal data Medikno has stored about you, without closing your account.";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const first = parsed.error.issues[0]?.message ?? "Invalid input";
      toast.error(first);
      return;
    }

    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from("deletion_requests").insert({
        user_id: user?.id ?? null,
        full_name: parsed.data.full_name,
        email: parsed.data.email,
        phone: parsed.data.phone || null,
        reason: parsed.data.reason || null,
        request_type: variant,
      });
      if (error) throw error;
      setDone(true);
      toast.success("Request submitted. We'll email you a confirmation within 7 business days.");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Could not submit. Please email privacy@example.com");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>{metaTitle}</title>
        <meta name="description" content={metaDesc} />
        <link rel="canonical" href={`https://example.com/${isAccount ? "account-deletion" : "data-deletion"}`} />
      </Helmet>
      
      {/* Decorative gradient backgrounds */}
      <div className="fixed inset-0 -z-10 bg-background overflow-hidden">
        <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-1/4 w-[600px] h-[600px] bg-destructive/5 rounded-full blur-3xl" />
      </div>

      <main className="min-h-screen py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto space-y-8">
          
          {/* Navigation and Top Header */}
          <div className="flex flex-col space-y-4">
            <Link 
              to="/" 
              className="inline-flex items-center text-xs font-medium text-muted-foreground hover:text-foreground transition-colors w-fit gap-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Medikno Home
            </Link>
            
            <div className="text-center space-y-3 pt-2">
              <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive shadow-inner">
                {isAccount ? <Trash2 className="h-7 w-7" /> : <ShieldAlert className="h-7 w-7" />}
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">{title}</h1>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Medikno (example.com) — Public Privacy Request Portal
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            
            {/* Left Column: Information & Steps (7 cols) */}
            <div className="md:col-span-7 space-y-6">
              
              {/* Card 1: What will happen */}
              <Card className="border-border/60 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">What will happen</CardTitle>
                  <CardDescription>Please read carefully before requesting.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-sm text-muted-foreground leading-relaxed">
                  {isAccount ? (
                    <>
                      <p>
                        Submitting this form will initiate permanent deletion of your Medikno account and all associated personal data:
                      </p>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-medium text-foreground bg-muted/40 p-3.5 rounded-xl border border-border/40">
                        <li className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
                          Profile & personal info
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
                          AI analysis reports & scans
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
                          Diet logs & label history
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
                          Consultations & appointments
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
                          Wallet & subscription logs
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
                          Chat messages & preferences
                        </li>
                      </ul>
                      <p className="text-xs">
                        * Under medical record-keeping laws and auditing regulations, minimal compliance records (invoices, audit logs, medical history records) may be retained as required. All other data is purged or anonymised.
                      </p>
                    </>
                  ) : (
                    <>
                      <p>
                        Submitting this form will delete the specific personal data Medikno holds about you, without closing your account:
                      </p>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-medium text-foreground bg-muted/40 p-3.5 rounded-xl border border-border/40">
                        <li className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                          Scan photos & AI results
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                          Diet & meal histories
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                          Chat & messaging logs
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                          Marketing data & events
                        </li>
                      </ul>
                      <p className="text-xs">
                        Use the form details below to clarify exactly what information you want cleared.
                      </p>
                    </>
                  )}
                  
                  <Alert className="bg-muted/30 border-border/60">
                    <AlertDescription className="text-xs">
                      Prefer sending an email? Write to us directly at{" "}
                      <a className="font-semibold text-foreground underline hover:text-primary transition-colors" href="mailto:privacy@example.com">
                        privacy@example.com
                      </a>{" "}
                      from the email address linked to your account.
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>

              {/* Card 2: Steps Timeline */}
              <Card className="border-border/60 shadow-sm bg-gradient-to-br from-card to-muted/10">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-semibold">Steps in the Request Process</CardTitle>
                  <CardDescription>What happens after you click submit.</CardDescription>
                </CardHeader>
                <CardContent className="px-5">
                  <div className="relative border-l border-primary/20 pl-5 ml-1.5 space-y-5">
                    {/* Step 1 */}
                    <div className="relative">
                      <div className="absolute -left-[27px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground shadow-sm">
                        1
                      </div>
                      <h4 className="font-semibold text-foreground text-xs">Request Submission</h4>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Submit the form below or email <a href="mailto:privacy@example.com" className="text-primary hover:underline">privacy@example.com</a>.
                      </p>
                    </div>
                    {/* Step 2 */}
                    <div className="relative">
                      <div className="absolute -left-[27px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary/80 text-[10px] font-bold text-primary-foreground shadow-sm">
                        2
                      </div>
                      <h4 className="font-semibold text-foreground text-xs">Identity Verification</h4>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        We will email you a confirmation link within <strong>7 business days</strong> to verify your account ownership.
                      </p>
                    </div>
                    {/* Step 3 */}
                    <div className="relative">
                      <div className="absolute -left-[27px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary/60 text-[10px] font-bold text-primary-foreground shadow-sm">
                        3
                      </div>
                      <h4 className="font-semibold text-foreground text-xs">Purge Completion</h4>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Once verified, we completely delete or anonymize the data within <strong>30 days</strong>.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

            </div>

            {/* Right Column: Form (5 cols) */}
            <div className="md:col-span-5">
              <Card className="border-border/60 shadow-md sticky top-6">
                <CardHeader>
                  <CardTitle className="text-lg">Submit request</CardTitle>
                  <CardDescription>
                    Provide account details to process the request.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {done ? (
                    <div className="flex flex-col items-center text-center py-8 space-y-4">
                      <div className="h-12 w-12 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center shadow-inner">
                        <CheckCircle2 className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="text-md font-semibold text-foreground">Request Received</h3>
                        <p className="text-xs text-muted-foreground mt-2 max-w-[220px] mx-auto">
                          We've registered your request. An email will be sent to <strong>{form.email}</strong> to verify your identity.
                        </p>
                      </div>
                      <Button asChild variant="outline" size="sm" className="w-full mt-2">
                        <Link to="/">Back to Home</Link>
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="full_name" className="text-xs font-semibold">Full name *</Label>
                        <Input
                          id="full_name"
                          required
                          value={form.full_name}
                          onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                          placeholder="John Doe"
                          maxLength={120}
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="email" className="text-xs font-semibold">Account email *</Label>
                        <Input
                          id="email"
                          type="email"
                          required
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          placeholder="johndoe@example.com"
                          maxLength={255}
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="phone" className="text-xs font-semibold">Phone (optional)</Label>
                        <Input
                          id="phone"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          placeholder="+91 98765 43210"
                          maxLength={30}
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="reason" className="text-xs font-semibold">
                          {isAccount ? "Reason for leaving (optional)" : "What data should we delete? *"}
                        </Label>
                        <Textarea
                          id="reason"
                          rows={4}
                          value={form.reason}
                          required={!isAccount}
                          onChange={(e) => setForm({ ...form, reason: e.target.value })}
                          maxLength={1000}
                          placeholder={
                            isAccount
                              ? "Help us improve – why are you deleting your account?"
                              : "e.g., Please delete my cosmetic scan history and logs."
                          }
                          className="text-xs resize-none"
                        />
                      </div>
                      
                      <Button
                        type="submit"
                        variant="destructive"
                        className="w-full h-10 font-semibold text-xs shadow-sm hover:shadow transition-all"
                        disabled={submitting}
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Submitting…
                          </>
                        ) : (
                          <>
                            <Trash2 className="h-4 w-4 mr-2" />
                            {isAccount ? "Delete Account" : "Delete Data"}
                          </>
                        )}
                      </Button>
                      
                      <p className="text-[10px] text-muted-foreground text-center leading-normal">
                        By submitting, you authorize Medikno to initiate verification for the requested changes.
                      </p>
                    </form>
                  )}
                </CardContent>
              </Card>
            </div>

          </div>

          {/* Footer info */}
          <div className="text-center text-xs text-muted-foreground border-t border-border/40 pt-6">
            <p>© {new Date().getFullYear()} Medikno (example.com). All rights reserved.</p>
            <p className="mt-1 flex items-center justify-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" /> HIPAA Aligned · ISO 27001 Certified · GDPR Compliant
            </p>
          </div>

        </div>
      </main>
    </>
  );
}
