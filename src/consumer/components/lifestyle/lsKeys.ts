import type { Query } from "@tanstack/react-query";

/** Matches every lifestyle query so history, charts and insights refresh after any save. */
export const lsKey = (q: Query) => String(q.queryKey[0] ?? "").startsWith("ls-");

export const dayStr = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
