import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/consumer/hooks/useAuth";
import { useUserProfile } from "@/hooks/useUserProfile";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const PHONE_REGEX = /^(\+91[\-\s]?)?[0]?(91)?[6789]\d{9}$/;
const SESSION_KEY = "phonePromptDismissed";

const EXCLUDED_PATHS = ["/login", "/profile-setup", "/"];

const normalizePhone = (raw: string): string | null => {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const last10 = digits.slice(-10);
  if (!/^[6789]\d{9}$/.test(last10)) return null;
  return last10;
};

export const CompleteProfilePhonePrompt = () => {
  const { user, loading: authLoading } = useAuth();
  const { profile, isLoading: profileLoading, userRole, refetch } = useUserProfile();
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const isConsumer = userRole === "individual_user" || userRole === "consumer";
  const phoneMissing = !!profile && !profile.phone;
  const dismissed =
    typeof window !== "undefined" && sessionStorage.getItem(SESSION_KEY) === "1";
  const onExcludedRoute = EXCLUDED_PATHS.some(
    (p) => location.pathname === p || location.pathname.startsWith(p + "/")
  );

  useEffect(() => {
    if (authLoading || profileLoading) return;
    if (!user || !profile) return;
    if (!isConsumer) return;
    if (!phoneMissing) return;
    if (dismissed) return;
    if (onExcludedRoute) return;

    const t = setTimeout(() => setOpen(true), 500);
    return () => clearTimeout(t);
  }, [
    authLoading,
    profileLoading,
    user,
    profile,
    isConsumer,
    phoneMissing,
    dismissed,
    onExcludedRoute,
  ]);

  const handleSkip = () => {
    sessionStorage.setItem(SESSION_KEY, "1");
    setOpen(false);
  };

  const handleSave = async () => {
    if (!user) return;
    if (!PHONE_REGEX.test(phone.trim())) {
      toast.error("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    const normalized = normalizePhone(phone);
    if (!normalized) {
      toast.error("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ phone: normalized })
        .eq("id", user.id);

      if (error) {
        const msg = error.message || "";
        if (msg.includes("PHONE_CONFLICT")) {
          toast.error(
            "This number is already linked to another account. Please contact support to merge."
          );
          return;
        }
        throw error;
      }

      toast.success("Phone number saved.");
      await refetch();
      setOpen(false);
    } catch (err: any) {
      console.error("Failed to save phone:", err);
      toast.error(err?.message || "Could not save phone. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Treat closing via overlay/Esc as "skip for now"
        if (!next) handleSkip();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Complete your profile</DialogTitle>
          <DialogDescription>
            Please add your mobile number so we can reach you about appointments and reports.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          <Label htmlFor="phone-prompt-input">Mobile number</Label>
          <Input
            id="phone-prompt-input"
            type="tel"
            inputMode="numeric"
            placeholder="98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={15}
            autoFocus
          />
          <p className="text-xs text-muted-foreground">
            10-digit Indian mobile number. Used only for appointment & report alerts.
          </p>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="ghost" onClick={handleSkip} disabled={saving}>
            Skip for now
          </Button>
          <Button onClick={handleSave} disabled={saving || !phone.trim()}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
