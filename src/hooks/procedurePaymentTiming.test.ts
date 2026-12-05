import { describe, it, expect } from "vitest";
import { getProcedurePaymentTiming } from "./useClinicSettings";

describe("procedure payment timing", () => {
  it("defaults to after procedure when not set", () => {
    expect(getProcedurePaymentTiming(null)).toBe("post");
    expect(getProcedurePaymentTiming({})).toBe("post");
  });
  it("uses before procedure only when clinic chose it", () => {
    expect(getProcedurePaymentTiming({ procedure_payment_timing: "pre" })).toBe("pre");
    expect(getProcedurePaymentTiming({ procedure_payment_timing: "post" })).toBe("post");
  });
});
