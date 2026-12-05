import { describe, it, expect } from "vitest";
import { isFinalPackageSession, packageAmountToCollect } from "./packageSettlement";

const rows = [
  { amount: 5000, paid_amount: 5000, due_date: "2026-10-01" },
  { amount: 5000, paid_amount: 0, due_date: "2026-10-20" },
  { amount: 5000, paid_amount: 0, due_date: "2026-12-01" },
];

describe("package settlement", () => {
  it("session 6 of 6 is final, 5 of 6 is not", () => {
    expect(isFinalPackageSession(6, 6)).toBe(true);
    expect(isFinalPackageSession(5, 6)).toBe(false);
  });
  it("intermediate session collects only installments due by today", () => {
    expect(packageAmountToCollect(rows, "2026-10-27", false)).toBe(5000);
  });
  it("final session collects the full remaining balance", () => {
    expect(packageAmountToCollect(rows, "2026-10-27", true)).toBe(10000);
  });
});
