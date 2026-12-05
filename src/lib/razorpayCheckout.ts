import { supabase } from "@/integrations/supabase/client";

declare global {
  interface Window { Razorpay?: any }
}

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load the payment window. Check your internet and try again."));
    document.body.appendChild(s);
  });
}

async function readError(error: any): Promise<string> {
  try { return (await error?.context?.json())?.error || ""; } catch { return ""; }
}

/** Opens Razorpay Checkout for a plan; resolves true once payment is verified. */
export async function payPlanWithRazorpay(planCode: string): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke("razorpay-create-order", { body: { plan_code: planCode } });
  if (error) {
    const d = await readError(error);
    if (d === "PAYMENTS_NOT_CONFIGURED") throw new Error("Online payments aren't set up yet. Please try again later.");
    throw new Error(d || "Could not start payment. Please try again.");
  }
  await loadScript();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: data.key_id,
      amount: data.amount,
      currency: data.currency,
      order_id: data.order_id,
      name: "Medikno",
      description: `${data.plan_name} plan`,
      prefill: { email: data.email },
      theme: { color: "#10b981" },
      handler: async (resp: any) => {
        const { error: vErr } = await supabase.functions.invoke("razorpay-verify-payment", { body: resp });
        if (vErr) reject(new Error((await readError(vErr)) || "Payment received but could not be confirmed. Contact support."));
        else resolve(true);
      },
      modal: { ondismiss: () => resolve(false) },
    });
    rzp.on("payment.failed", (r: any) => reject(new Error(r?.error?.description || "Payment failed")));
    rzp.open();
  });
}
