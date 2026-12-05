import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import { AlertCircle } from "lucide-react";

export function CrashLogsTable() {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<any | null>(null);

  const { data: crashes = [], isLoading } = useQuery({
    queryKey: ["admin-crash-logs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crash_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data || [];
    },
  });

  const filtered = !search.trim()
    ? crashes
    : crashes.filter(
        (c: any) =>
          c.message?.toLowerCase().includes(search.toLowerCase()) ||
          c.route?.toLowerCase().includes(search.toLowerCase()) ||
          c.error_name?.toLowerCase().includes(search.toLowerCase()),
      );

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <Input
          placeholder="Search by message, route, or error name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">When</th>
                <th className="text-left px-4 py-3">Error</th>
                <th className="text-left px-4 py-3">Message</th>
                <th className="text-left px-4 py-3">Route</th>
                <th className="text-left px-4 py-3">App</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={5} className="text-center py-12 text-muted-foreground">Loading…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-12 text-muted-foreground">No crashes recorded.</td></tr>
              ) : (
                filtered.map((c: any) => (
                  <tr
                    key={c.id}
                    onClick={() => setSelected(c)}
                    className="border-t border-border hover:bg-muted/30 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                      {format(new Date(c.created_at), "MMM d, HH:mm:ss")}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-scoring-poor">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {c.error_name || "Error"}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-md truncate">{c.message}</td>
                    <td className="px-4 py-3 text-xs font-mono text-muted-foreground">
                      {c.route || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {c.app_version || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-scoring-poor" />
              {selected?.error_name || "Crash"}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4 text-sm">
              <div>
                <div className="text-xs text-muted-foreground mb-1">Message</div>
                <div className="font-medium">{selected.message}</div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-muted-foreground">Route</div>
                  <div className="font-mono">{selected.route || "—"}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">App version</div>
                  <div className="font-mono">{selected.app_version || "—"}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-muted-foreground">URL</div>
                  <div className="font-mono break-all">{selected.url || "—"}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-muted-foreground">User agent</div>
                  <div className="font-mono break-all">{selected.user_agent || "—"}</div>
                </div>
              </div>
              {selected.stack && (
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Stack</div>
                  <pre className="text-xs bg-muted/40 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap">
                    {selected.stack}
                  </pre>
                </div>
              )}
              {selected.component_stack && (
                <div>
                  <div className="text-xs text-muted-foreground mb-1">React component stack</div>
                  <pre className="text-xs bg-muted/40 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap">
                    {selected.component_stack}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
