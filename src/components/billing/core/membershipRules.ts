/**
 * Membership runtime helpers — pure functions + DB write helpers.
 * Applies weekday/weekend %, per-item applicability discounts, min-bill gating,
 * benefit-interval throttling, max-discount cap, and computes points earned/redeemed.
 */
import { supabase } from '@/integrations/supabase/client';
import { BillingLineItem } from './types';

export type MembershipKind = 'service' | 'product' | 'package' | 'prepaid' | 'voucher';

export interface ApplicabilityItem {
  kind: MembershipKind;
  ref_id: string;
  name?: string;
  discount_type: 'percent' | 'flat';
  discount_value: number;
}

export interface MembershipProgramSnapshot {
  id: string;
  program_name: string;
  weekday_discount_percent: number;
  weekend_discount_percent: number;
  initial_points: number;
  point_percent: number;
  point_value: number;
  point_duration_days: number;
  applies_to: MembershipKind[];
  discount_type: 'percent' | 'flat';
  max_discount_amount: number | null;
  min_bill_amount: number;
  benefit_interval_days: number | null;
  tax_inclusive: boolean;
  applicability_items: ApplicabilityItem[];
}

export interface ActivePatientMembership {
  id: string;
  patient_id: string;
  program_id: string;
  points_balance: number;
  points_expire_at: string | null;
  last_benefit_used_at: string | null;
  end_date: string | null;
  program: MembershipProgramSnapshot;
}

// Map billing item_type → membership kind
export function itemTypeToKind(item_type: BillingLineItem['item_type']): MembershipKind {
  if (item_type === 'product' || item_type === 'medicine' || item_type === 'consumable') return 'product';
  return 'service';
}

export function isWeekend(date: Date = new Date()): boolean {
  const d = date.getDay();
  return d === 0 || d === 6;
}

export interface MembershipApplyResult {
  items: BillingLineItem[];
  membershipDiscount: number; // total ₹ added by membership
  reason?: string; // why it didn't apply (when discount=0)
}

/**
 * Apply membership rules to items: returns updated items with discount_percent set
 * for matching lines, capped at program.max_discount_amount.
 * Note: applies on top of any existing discount by adding a percent boost where higher.
 */
export function applyMembershipToItems(
  items: BillingLineItem[],
  membership: ActivePatientMembership,
  invoiceDate: Date = new Date(),
): MembershipApplyResult {
  const p = membership.program;

  // Interval throttle
  if (p.benefit_interval_days && membership.last_benefit_used_at) {
    const last = new Date(membership.last_benefit_used_at).getTime();
    const nextAllowed = last + p.benefit_interval_days * 24 * 3600 * 1000;
    if (Date.now() < nextAllowed) {
      return { items, membershipDiscount: 0, reason: 'Within interval throttle' };
    }
  }

  const subtotal = items.reduce((s, i) => s + i.quantity * i.unit_price, 0);
  if (subtotal < (p.min_bill_amount || 0)) {
    return { items, membershipDiscount: 0, reason: 'Below minimum bill amount' };
  }

  const weekendDay = isWeekend(invoiceDate);
  const fallbackPct = weekendDay ? (p.weekend_discount_percent || 0) : (p.weekday_discount_percent || 0);

  const out = items.map((it) => {
    const kind = itemTypeToKind(it.item_type);
    const match = p.applicability_items.find(
      (a) => a.kind === kind && it.ref_id && a.ref_id === it.ref_id,
    );
    let pct = it.discount_percent || 0;
    if (match) {
      const sub = it.quantity * it.unit_price;
      const matchPct =
        match.discount_type === 'percent'
          ? match.discount_value
          : sub > 0 ? Math.round((match.discount_value / sub) * 10000) / 100 : 0;
      pct = Math.max(pct, matchPct);
    } else if (p.applies_to?.includes(kind)) {
      const baseFallback =
        p.discount_type === 'percent'
          ? fallbackPct
          : (it.quantity * it.unit_price > 0
              ? Math.round((fallbackPct / (it.quantity * it.unit_price)) * 10000) / 100
              : 0);
      pct = Math.max(pct, baseFallback);
    }
    const sub = it.quantity * it.unit_price;
    const newTotal = sub * (1 - pct / 100) * (1 + (it.tax_percent || 0) / 100);
    return { ...it, discount_percent: pct, total_amount: Math.round(newTotal * 100) / 100 };
  });

  // Compute membership discount delta
  const originalDisc = items.reduce((s, i) => s + i.quantity * i.unit_price * (i.discount_percent / 100), 0);
  const newDisc = out.reduce((s, i) => s + i.quantity * i.unit_price * (i.discount_percent / 100), 0);
  let delta = Math.max(newDisc - originalDisc, 0);

  // Cap at max_discount_amount
  if (p.max_discount_amount && delta > p.max_discount_amount) {
    // Scale back proportionally
    const scale = p.max_discount_amount / delta;
    const scaled = items.map((it, idx) => {
      const orig = it.discount_percent || 0;
      const added = (out[idx].discount_percent || 0) - orig;
      const pct = orig + added * scale;
      const sub = it.quantity * it.unit_price;
      const newTotal = sub * (1 - pct / 100) * (1 + (it.tax_percent || 0) / 100);
      return { ...it, discount_percent: Math.round(pct * 100) / 100, total_amount: Math.round(newTotal * 100) / 100 };
    });
    delta = p.max_discount_amount;
    return { items: scaled, membershipDiscount: Math.round(delta * 100) / 100 };
  }

  if (delta === 0) {
    return { items, membershipDiscount: 0, reason: 'No matching items' };
  }

  return { items: out, membershipDiscount: Math.round(delta * 100) / 100 };
}

/** Points earned for eligible spend (lines whose kind ∈ applies_to). */
export function computePointsEarned(
  items: BillingLineItem[],
  membership: ActivePatientMembership,
): number {
  const p = membership.program;
  if (!p.point_percent || !p.applies_to?.length) return 0;
  const eligible = items.reduce((s, i) => {
    if (!p.applies_to.includes(itemTypeToKind(i.item_type))) return s;
    const sub = i.quantity * i.unit_price;
    const disc = sub * (i.discount_percent / 100);
    return s + (sub - disc);
  }, 0);
  return Math.floor((eligible * p.point_percent) / 100);
}

/**
 * After a successful invoice insert, write ledger rows, update points balance and
 * last_benefit_used_at.
 */
export async function recordMembershipUsage(opts: {
  clinic_id: string;
  patient_id: string;
  membership: ActivePatientMembership;
  invoice_id: string;
  membership_discount: number;
  points_earned: number;
  points_redeemed: number;
}): Promise<void> {
  const { membership, invoice_id, points_earned, points_redeemed, membership_discount } = opts;
  const p = membership.program;
  const rows: any[] = [];
  if (points_earned > 0) {
    rows.push({
      clinic_id: opts.clinic_id,
      patient_id: opts.patient_id,
      membership_id: membership.id,
      entry_type: 'earned',
      points: points_earned,
      rupee_value: points_earned * (p.point_value || 1),
      invoice_id,
    });
  }
  if (points_redeemed > 0) {
    rows.push({
      clinic_id: opts.clinic_id,
      patient_id: opts.patient_id,
      membership_id: membership.id,
      entry_type: 'redeemed',
      points: -points_redeemed,
      rupee_value: -points_redeemed * (p.point_value || 1),
      invoice_id,
    });
  }
  if (rows.length) {
    await supabase.from('membership_points_ledger' as any).insert(rows);
  }

  const newBalance = (membership.points_balance || 0) + points_earned - points_redeemed;
  const update: any = {
    points_balance: newBalance,
  };
  if (membership_discount > 0) update.last_benefit_used_at = new Date().toISOString();
  if (points_earned > 0) {
    const expireAt = new Date(Date.now() + (p.point_duration_days || 365) * 24 * 3600 * 1000);
    update.points_expire_at = expireAt.toISOString();
  }
  await supabase.from('patient_memberships').update(update).eq('id', membership.id);

  // Patch invoice with membership fields (best-effort)
  await supabase
    .from('invoices')
    .update({
      membership_id: membership.id,
      membership_discount,
      points_earned,
      points_redeemed,
    } as any)
    .eq('id', invoice_id);
}
