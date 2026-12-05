import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { toast } from "@/hooks/use-toast";

const KEY = "medikno:regimen-reminders";
const TIMES: Record<string, [number, number]> = { morning: [8, 0], afternoon: [14, 0], night: [21, 0] };
const BASE_ID = 7100;

/** Daily dose-time reminders (8 AM / 2 PM / 9 PM) for the doctor's regimen. */
export function RegimenReminders({ slots }: { slots: Record<string, string[]> }) {
  const [on, setOn] = useState(() => localStorage.getItem(KEY) === "1");
  const native = Capacitor.isNativePlatform();
  const sig = JSON.stringify(slots);

  const schedule = async () => {
    await LocalNotifications.cancel({ notifications: Object.keys(TIMES).map((_, i) => ({ id: BASE_ID + i })) });
    const notifications = Object.entries(TIMES).flatMap(([slot, [hour, minute]], i) => {
      const names = slots[slot] || [];
      if (!names.length) return [];
      return [{
        id: BASE_ID + i,
        title: "Time for your medicines",
        body: names.slice(0, 4).join(", ") + (names.length > 4 ? ` +${names.length - 4} more` : ""),
        schedule: { on: { hour, minute }, allowWhileIdle: true },
      }];
    });
    if (notifications.length) await LocalNotifications.schedule({ notifications });
  };

  useEffect(() => { if (on && native) schedule().catch(() => {}); }, [sig, on]); // eslint-disable-line

  const toggle = async () => {
    if (!native) { toast({ title: "Reminders work in the phone app", description: "Open MediKno on your phone to turn them on." }); return; }
    try {
      if (!on) {
        const p = await LocalNotifications.requestPermissions();
        if (p.display !== "granted") { toast({ title: "Please allow notifications", description: "Enable notifications for MediKno in phone settings." }); return; }
        await schedule();
        localStorage.setItem(KEY, "1"); setOn(true);
        toast({ title: "Reminders on", description: "We'll remind you at 8 AM, 2 PM and 9 PM as needed." });
      } else {
        await LocalNotifications.cancel({ notifications: Object.keys(TIMES).map((_, i) => ({ id: BASE_ID + i })) });
        localStorage.removeItem(KEY); setOn(false);
        toast({ title: "Reminders off" });
      }
    } catch {
      toast({ title: "Couldn't set reminders", description: "Please update the app and try again.", variant: "destructive" });
    }
  };

  return (
    <button onClick={toggle} className="mt-3 w-full h-10 rounded-md border border-border flex items-center justify-center gap-2 text-sm font-medium text-foreground hover:bg-muted">
      {on ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4 text-primary" />}
      {on ? "Turn off dose reminders" : "Remind me at dose times"}
    </button>
  );
}
