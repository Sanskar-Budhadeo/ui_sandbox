import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bug, AlertCircle, Image as ImageIcon, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { CrashLogsTable } from "@/admin/components/CrashLogsTable";

const STATUS_OPTIONS = [
  "all",
  "pending",
  "open",
  "in_progress",
  "resolved",
  "closed",
] as const;
const CATEGORY_OPTIONS = ["all", "account", "scan", "billing", "other"] as const;
const PRIORITY_OPTIONS = ["all", "low", "medium", "high"] as const;

function statusClass(status: string) {
  switch (status) {
    case "resolved":
    case "closed":
      return "bg-scoring-excellent/15 text-scoring-excellent border-scoring-excellent/30";
    case "in_progress":
      return "bg-scoring-average/15 text-scoring-average border-scoring-average/30";
    case "pending":
    case "open":
      return "bg-scoring-poor/15 text-scoring-poor border-scoring-poor/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function priorityClass(priority: string) {
  switch (priority) {
    case "high":
      return "text-scoring-critical font-semibold";
    case "medium":
      return "text-scoring-average font-medium";
    case "low":
      return "text-scoring-good";
    default:
      return "text-muted-foreground";
  }
}

export default function SupportTickets() {
  const [status, setStatus] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");
  const [priority, setPriority] = useState<string>("all");
  const [search, setSearch] = useState("");

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ["admin-support-tickets", status, category, priority],
    queryFn: async () => {
      let q = supabase
        .from("support_tickets")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      if (status !== "all") q = q.eq("status", status);
      if (category !== "all") q = q.eq("category", category);
      if (priority !== "all") q = q.eq("priority", priority);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
  });

  const filtered = useMemo(() => {
    if (!search.trim()) return tickets;
    const s = search.toLowerCase();
    return tickets.filter(
      (t: any) =>
        t.subject?.toLowerCase().includes(s) ||
        t.message?.toLowerCase().includes(s) ||
        t.id?.toLowerCase().includes(s),
    );
  }, [tickets, search]);

  const stats = useMemo(() => {
    const counts = { total: tickets.length, open: 0, in_progress: 0, resolved: 0 };
    tickets.forEach((t: any) => {
      if (t.status === "pending" || t.status === "open") counts.open += 1;
      else if (t.status === "in_progress") counts.in_progress += 1;
      else if (t.status === "resolved" || t.status === "closed") counts.resolved += 1;
    });
    return counts;
  }, [tickets]);

  return (
    <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="sr-only">Support &amp; Bug Reports</h1>
            <p className="text-sm text-muted-foreground mt-1">
              View user-submitted tickets and runtime crashes.
            </p>
          </div>
        </div>

        <Tabs defaultValue="tickets">
          <TabsList>
            <TabsTrigger value="tickets">Tickets</TabsTrigger>
            <TabsTrigger value="crashes">
              <AlertCircle className="h-4 w-4 mr-1.5" /> Crashes
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tickets" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card className="p-4">
                <div className="text-xs text-muted-foreground">Total</div>
                <div className="text-2xl font-bold mt-1">{stats.total}</div>
              </Card>
              <Card className="p-4">
                <div className="text-xs text-muted-foreground">Open</div>
                <div className="text-2xl font-bold mt-1 text-scoring-poor">
                  {stats.open}
                </div>
              </Card>
              <Card className="p-4">
                <div className="text-xs text-muted-foreground">In progress</div>
                <div className="text-2xl font-bold mt-1 text-scoring-average">
                  {stats.in_progress}
                </div>
              </Card>
              <Card className="p-4">
                <div className="text-xs text-muted-foreground">Resolved</div>
                <div className="text-2xl font-bold mt-1 text-scoring-excellent">
                  {stats.resolved}
                </div>
              </Card>
            </div>

            <Card className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <Input
                  placeholder="Search subject, message, or ID…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s === "all" ? "All statuses" : s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c === "all" ? "All categories" : c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTIONS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p === "all" ? "All severities" : p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </Card>

            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="text-left px-4 py-3">When</th>
                      <th className="text-left px-4 py-3">Subject</th>
                      <th className="text-left px-4 py-3">Category</th>
                      <th className="text-left px-4 py-3">Severity</th>
                      <th className="text-left px-4 py-3">Status</th>
                      <th className="text-left px-4 py-3">Files</th>
                      <th className="text-right px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">Loading…</td></tr>
                    ) : filtered.length === 0 ? (
                      <tr><td colSpan={7} className="text-center py-12 text-muted-foreground">No tickets found.</td></tr>
                    ) : (
                      filtered.map((t: any) => (
                        <tr
                          key={t.id}
                          className="border-t border-border hover:bg-muted/30 transition-colors"
                        >
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                            {format(new Date(t.created_at), "MMM d, HH:mm")}
                          </td>
                          <td className="px-4 py-3 max-w-md truncate font-medium">
                            {t.subject}
                          </td>
                          <td className="px-4 py-3 capitalize">{t.category || "—"}</td>
                          <td className={`px-4 py-3 capitalize ${priorityClass(t.priority)}`}>
                            {t.priority || "—"}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-xs border capitalize ${statusClass(t.status)}`}>
                              {t.status?.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {Array.isArray(t.screenshots) && t.screenshots.length ? (
                              <span className="inline-flex items-center gap-1">
                                <ImageIcon className="h-3 w-3" />
                                {t.screenshots.length}
                              </span>
                            ) : "—"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              to={`/admin/support-tickets/${t.id}`}
                              className="inline-flex items-center gap-1 text-primary hover:underline text-xs"
                            >
                              Open <ExternalLink className="h-3 w-3" />
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="crashes" className="mt-4">
            <CrashLogsTable />
          </TabsContent>
        </Tabs>
      </div>
  );
}
