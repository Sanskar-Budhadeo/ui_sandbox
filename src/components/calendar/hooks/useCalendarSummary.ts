import { useEffect, useMemo, useState } from 'react';
import { format, startOfDay, endOfDay } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';

const DEBOUNCE_MS = 250;

export interface CalendarSummaryData {
  // Sales
  totalSales: number;
  servicesAmount: number;
  productsAmount: number;
  // Payments by method (collected, refund-aware)
  cash: number;
  card: number;
  online: number;
  wallet: number;
  petty: number;
  due: number;
  // Redemption
  loyaltyRedeemed: number;
  walletDebited: number;
  packageSessionsUsed: number;
  membershipUses: number;
  // Other
  expenses: number;
  giftCards: number;
  vouchers: number;
  // State
  loading: boolean;
  error: string | null;
}

const baseZeros = {
  totalSales: 0, servicesAmount: 0, productsAmount: 0,
  cash: 0, card: 0, online: 0, wallet: 0, petty: 0, due: 0,
  loyaltyRedeemed: 0, walletDebited: 0, packageSessionsUsed: 0, membershipUses: 0,
  expenses: 0, giftCards: 0, vouchers: 0,
};

const initial: CalendarSummaryData = { ...baseZeros, loading: true, error: null };

interface Args {
  date: Date;
  branchId?: string;
  clinicId?: string;
}

type Settled<T> = PromiseSettledResult<T>;

function take<T>(res: Settled<T> | undefined, label: string): T | null {
  if (!res) return null;
  if (res.status === 'fulfilled') {
    const val: any = res.value;
    if (val && val.error) {
      console.warn(`[useCalendarSummary] ${label} returned error`, val.error);
      return null;
    }
    return res.value;
  }
  console.warn(`[useCalendarSummary] ${label} rejected`, res.reason);
  return null;
}

const isRealId = (v?: string) =>
  !!v && v !== 'all' && v !== 'undefined' && v !== 'null' && v.trim() !== '';

export function useCalendarSummary({ date, branchId, clinicId }: Args): CalendarSummaryData {
  const [data, setData] = useState<CalendarSummaryData>(initial);
  const dayStr = useMemo(() => format(date, 'yyyy-MM-dd'), [date]);
  const dayStart = useMemo(() => startOfDay(date).toISOString(), [date]);
  const dayEnd = useMemo(() => endOfDay(date).toISOString(), [date]);

  const effBranch = isRealId(branchId) ? branchId : undefined;
  const effClinic = isRealId(clinicId) ? clinicId : undefined;

  useEffect(() => {
    if (!effClinic) {
      setData({ ...baseZeros, loading: false, error: null });
      return;
    }
    let cancelled = false;

    // Clear stale error/values immediately so the bar reflects the new context
    setData({ ...baseZeros, loading: true, error: null });

    const timeoutId = setTimeout(() => {
      // ---- Invoices (scoped) — use created_at range so local-day boundary works across timezones ----
      let invQ = supabase
        .from('invoices')
        .select('id, patient_id, subtotal, total_amount, balance_amount')
        .eq('clinic_id', effClinic)
        .gte('created_at', dayStart)
        .lte('created_at', dayEnd)
        .neq('status', 'cancelled');
      if (effBranch) invQ = invQ.eq('branch_id', effBranch);
      else if (effClinic) invQ = invQ.eq('clinic_id', effClinic);

      // ---- Expenses (scoped) ----
      let expQ = supabase
        .from('expenses')
        .select('amount')
        .eq('clinic_id', effClinic)
        .gte('created_at', dayStart)
        .lte('created_at', dayEnd);
      if (effBranch) expQ = expQ.eq('branch_id', effBranch);
      else if (effClinic) expQ = expQ.eq('clinic_id', effClinic);

      // ---- Wallet debits (clinic-scoped via patient_wallets join) ----
      const walletQ = effClinic
        ? supabase
            .from('wallet_transactions')
            .select('amount, wallet:patient_wallets!inner(clinic_id)')
            .eq('transaction_type', 'debit')
            .eq('wallet.clinic_id', effClinic)
            .gte('created_at', dayStart)
            .lte('created_at', dayEnd)
        : Promise.resolve({ data: [], error: null });

      // ---- Loyalty redemptions (clinic-scoped via patient_loyalty join) ----
      const loyaltyQ = effClinic
        ? supabase
            .from('loyalty_transactions')
            .select('points, loyalty:patient_loyalty!inner(clinic_id)')
            .in('transaction_type', ['redeem', 'redeemed', 'redemption'])
            .eq('loyalty.clinic_id', effClinic)
            .gte('created_at', dayStart)
            .lte('created_at', dayEnd)
        : Promise.resolve({ data: [], error: null });

      // ---- Package sessions (date-scoped only; safe under RLS) ----
      const pkgQ = supabase
        .from('package_session_usage')
        .select('id, package:patient_packages!inner(clinic_id)', { count: 'exact', head: true })
        .eq('package.clinic_id', effClinic)
        .eq('session_date', dayStr);

      Promise.allSettled([invQ, expQ, walletQ, loyaltyQ, pkgQ])
        .then(async ([invR, expR, walR, loyR, pkgR]) => {
          if (cancelled) return;

          const invRes = take<any>(invR, 'invoices');
          const expRes = take<any>(expR, 'expenses');
          const walRes = take<any>(walR, 'wallet_transactions');
          const loyRes = take<any>(loyR, 'loyalty_transactions');
          const pkgRes = take<any>(pkgR, 'package_session_usage');

          const invoices = (invRes?.data || []) as any[];
          const exps = (expRes?.data || []) as any[];
          const walletTx = (walRes?.data || []) as any[];
          const loyaltyTx = (loyRes?.data || []) as any[];

          // ---- Payments collected during the local day ----
          // NOTE: payments has no branch_id column; scope by clinic, then narrow
          // to current branch's invoices client-side using the invoices set above.
          let payments: any[] = [];
          let paymentsOk = true;
          let paymentsQ: any = supabase
            .from('payments')
            .select('amount, payment_method, is_refund, invoice_id, clinic_id')
            .gte('created_at', dayStart)
            .lte('created_at', dayEnd)
            .eq('status', 'completed');
          if (effClinic) paymentsQ = paymentsQ.eq('clinic_id', effClinic);
          const { data: payData, error: payErr } = await paymentsQ;
          if (cancelled) return;
          if (payErr) {
            paymentsOk = false;
            console.warn('[useCalendarSummary] payments query failed', payErr);
          } else {
            const raw = payData || [];
            if (effBranch) {
              const invoiceIds = new Set(invoices.map((i: any) => i.id));
              payments = raw.filter((p: any) => invoiceIds.has(p.invoice_id));
            } else {
              payments = raw;
            }
          }

          // Invoice aggregates
          const totalSales = invoices.reduce((s, i: any) => s + Number(i.total_amount || 0), 0);
          const due = invoices.reduce((s, i: any) => s + Number(i.balance_amount || 0), 0);
          const servicesAmount = invoices.reduce((s, i: any) => s + Number(i.subtotal || 0), 0);

          // Payments — refund-aware
          const sumBy = (methods: string[]) =>
            payments
              .filter((p) => methods.includes((p.payment_method || '').toLowerCase()))
              .reduce((s, p) => s + (p.is_refund ? -1 : 1) * Number(p.amount || 0), 0);

          const cash = sumBy(['cash']);
          const card = sumBy(['card']);
          const online = sumBy(['upi', 'online', 'netbanking']);
          const wallet = sumBy(['wallet']);
          const petty = sumBy(['petty', 'petty_cash']);

          const expenses = exps.reduce((s, e: any) => s + Number(e.amount || 0), 0);
          const walletDebited = walletTx.reduce((s, w: any) => s + Number(w.amount || 0), 0);
          const loyaltyRedeemed = loyaltyTx.reduce(
            (s, l: any) => s + Math.abs(Number(l.points || 0)),
            0
          );
          const packageSessionsUsed = (pkgRes?.count as number | undefined) || 0;

          // Membership use (proxy)
          let membershipUses = 0;
          const patientIds = Array.from(
            new Set(invoices.map((i: any) => i.patient_id).filter(Boolean))
          );
          if (patientIds.length && effClinic) {
            const { data: mems, error: memErr } = await supabase
              .from('patient_memberships')
              .select('patient_id')
              .in('patient_id', patientIds)
              .eq('clinic_id', effClinic)
              .eq('status', 'active')
              .lte('start_date', dayStr)
              .gte('end_date', dayStr);
            if (cancelled) return;
            if (memErr) {
              console.warn('[useCalendarSummary] memberships query failed', memErr);
            } else {
              const activeSet = new Set((mems || []).map((m: any) => m.patient_id));
              membershipUses = invoices.filter((i: any) => activeSet.has(i.patient_id)).length;
            }
          }

          // Only set error if literally everything failed
          const allFailed =
            !invRes && !expRes && !walRes && !loyRes && !pkgRes && !paymentsOk;

          setData({
            totalSales, servicesAmount, productsAmount: 0,
            cash, card, online, wallet, petty, due,
            loyaltyRedeemed, walletDebited, packageSessionsUsed, membershipUses,
            expenses, giftCards: 0, vouchers: 0,
            loading: false,
            error: allFailed ? 'Failed to load summary' : null,
          });
        })
        .catch((e) => {
          if (cancelled) return;
          console.error('[useCalendarSummary] failed', e);
          setData({ ...baseZeros, loading: false, error: e?.message || 'Failed to load summary' });
        });
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [dayStr, effBranch, effClinic]);

  return data;
}
