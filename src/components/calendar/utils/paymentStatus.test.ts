import { describe, it, expect } from "vitest";
import { paymentStatusLabel } from "./paymentStatus";

describe("package-covered payment label", () => {
  it("shows installment due when the package invoice still has a balance", () => {
    expect(paymentStatusLabel("package_covered", 2500)).toBe("Package (Installment Due)");
  });
  it("shows paid only when the package invoice is settled", () => {
    expect(paymentStatusLabel("package_covered", 0)).toBe("Paid (Package)");
  });
});
