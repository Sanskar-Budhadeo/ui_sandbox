import { describe, it, expect } from "vitest";
import { computeBookingPlan } from "./bookingPlan";

describe("computeBookingPlan — duplicate scan appointment regression", () => {
  it("single service in cart + form still selected → 1 row (no dup)", () => {
    // This is the exact regression: user added a scan via "+ Add Service"
    // and the form still shows selectedProvider/startTime/selectedProcedure.
    const plan = computeBookingPlan({
      cartServiceCount: 1,
      hasCurrentService: true,
      hasSelectedProcedure: true,
    });
    expect(plan.totalRows).toBe(1);
    expect(plan.sources).toEqual(["cart"]);
  });

  it("multiple cart services + dirty form → cart-only", () => {
    const plan = computeBookingPlan({
      cartServiceCount: 3,
      hasCurrentService: true,
      hasSelectedProcedure: true,
    });
    expect(plan.totalRows).toBe(3);
    expect(plan.sources).toEqual(["cart"]);
  });

  it("empty cart + form with procedure → 1 form row", () => {
    const plan = computeBookingPlan({
      cartServiceCount: 0,
      hasCurrentService: true,
      hasSelectedProcedure: true,
    });
    expect(plan.totalRows).toBe(1);
    expect(plan.sources).toEqual(["current-form"]);
  });

  it("empty cart + form without procedure → 1 consultation row", () => {
    const plan = computeBookingPlan({
      cartServiceCount: 0,
      hasCurrentService: true,
      hasSelectedProcedure: false,
    });
    expect(plan.totalRows).toBe(1);
    expect(plan.sources).toEqual(["form-consultation"]);
  });

  it("empty cart + empty form → 0 rows", () => {
    const plan = computeBookingPlan({
      cartServiceCount: 0,
      hasCurrentService: false,
      hasSelectedProcedure: false,
    });
    expect(plan.totalRows).toBe(0);
    expect(plan.sources).toEqual([]);
  });

  it("never emits both cart and current-form (dup guard)", () => {
    for (const count of [1, 2, 5]) {
      for (const hasCurrent of [true, false]) {
        for (const hasProc of [true, false]) {
          const plan = computeBookingPlan({
            cartServiceCount: count,
            hasCurrentService: hasCurrent,
            hasSelectedProcedure: hasProc,
          });
          const both =
            plan.sources.includes("cart") &&
            plan.sources.includes("current-form");
          expect(both).toBe(false);
          expect(plan.totalRows).toBe(count);
        }
      }
    }
  });
});
