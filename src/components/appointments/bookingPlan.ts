/**
 * Pure helpers for the Zenoti-style booking flow.
 *
 * Extracted so the duplicate-scan-appointment regression (Jul 2026) has an
 * isolated, testable surface. The rule is:
 *
 *   - If the services cart has entries, ONLY the cart contributes rows.
 *   - Otherwise, the current form contributes exactly one row when it has
 *     a provider+startTime AND a selectedProcedure.
 *   - As a last resort (form filled but no selectedProcedure), a single
 *     consultation row is emitted from the form.
 *
 * The old bug: the "current form" block ran unconditionally, so a scan
 * procedure added via "+ Add Service" and still selected in the form got
 * inserted twice.
 */

export type BookingSource = "cart" | "current-form" | "form-consultation";

export interface BookingPlanInput {
  cartServiceCount: number;
  hasCurrentService: boolean; // selectedProvider && startTime
  hasSelectedProcedure: boolean; // selectedProcedure truthy
}

export interface BookingPlan {
  sources: BookingSource[];
  totalRows: number;
}

export function computeBookingPlan(input: BookingPlanInput): BookingPlan {
  const { cartServiceCount, hasCurrentService, hasSelectedProcedure } = input;
  const sources: BookingSource[] = [];
  const hasServices = cartServiceCount > 0;

  if (hasServices) sources.push("cart");

  if (!hasServices && hasCurrentService && hasSelectedProcedure) {
    sources.push("current-form");
  }

  const totalSoFar =
    (hasServices ? cartServiceCount : 0) +
    (sources.includes("current-form") ? 1 : 0);

  if (totalSoFar === 0 && hasCurrentService) {
    sources.push("form-consultation");
  }

  const totalRows =
    (hasServices ? cartServiceCount : 0) +
    (sources.includes("current-form") ? 1 : 0) +
    (sources.includes("form-consultation") ? 1 : 0);

  return { sources, totalRows };
}
