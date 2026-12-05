import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogHeader,
} from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import {
  ArrowLeft,
  Bug,
  Smartphone,
  User as UserIcon,
  Image as ImageIcon,
  Download,
  Send,
} from "lucide-react";

const STATUS_OPTIONS = ["pending", "open", "in_progress", "resolved", "closed"];

export default function SupportTicketDetail() {
  const { ticketId } = useParams<{ ticketId: string }>();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [updating, setUpdating] = useState(false);
  const [noteBody, setNoteBody] = useState("");
  const [postingNote, setPostingNote] = useState(false);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [openImage, setOpenImage] = useState<string | null>(null);

  const { data: ticket, isLoading } = useQuery({
    queryKey: ["admin-ticket", ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("support_tickets")
        .select("*")
        .eq("id", ticketId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!ticketId,
  });

  const { data: reporter } = useQuery<any>({
    queryKey: ["admin-ticket-reporter", ticket?.user_id],
    queryFn: async () => {
      if (!ticket?.user_id) return null;
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, email, phone")
        .eq("id", ticket.user_id)
        .maybeSingle();
      return data;
    },
    enabled: !!ticket?.user_id,
  });

  const { data: notes = [] } = useQuery({
    queryKey: ["admin-ticket-notes", ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("support_ticket_notes")
        .select("*")
        .eq("ticket_id", ticketId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!ticketId,
  });

  // Sign screenshots
  useEffect(() => {
    const paths: string[] = Array.isArray(ticket?.screenshots) ? ticket!.screenshots : [];
    if (!paths.length) return;
    Promise.all(
      paths.map(async (p) => {
        const { data } = await supabase.storage
          .from("support-attachments")
          .createSignedUrl(p, 3600);
        return [p, data?.signedUrl] as const;
      }),
    ).then((entries) => {
      const map: Record<string, string> = {};
      entries.forEach(([p, url]) => {
        if (url) map[p] = url;
      });
      setSignedUrls(map);
    });
  }, [ticket?.screenshots]);

  const updateStatus = async (status: string) => {
    if (!ticket) return;
    setUpdating(true);
    try {
      const patch: any = { status, updated_at: new Date().toISOString() };
      if (status === "resolved") patch.resolved_at = new Date().toISOString();
      const { error } = await supabase
        .from("support_tickets")
        .update(patch)
        .eq("id", ticket.id);
      if (error) throw error;
      toast({ title: "Status updated", description: `Marked as ${status}.` });
      qc.invalidateQueries({ queryKey: ["admin-ticket", ticketId] });
      qc.invalidateQueries({ queryKey: ["admin-support-tickets"] });
    } catch (err: any) {
      toast({
        title: "Could not update",
        description: err?.message,
        variant: "destructive",
      });
    } finally {
      setUpdating(false);
    }
  };

  const addNote = async () => {
    if (!noteBody.trim() || !user || !ticketId) return;
    setPostingNote(true);
    try {
      const { error } = await supabase.from("support_ticket_notes").insert({
        ticket_id: ticketId,
        author_id: user.id,
        body: noteBody.trim(),
      });
      if (error) throw error;
      setNoteBody("");
      qc.invalidateQueries({ queryKey: ["admin-ticket-notes", ticketId] });
    } catch (err: any) {
      toast({
        title: "Could not post note",
        description: err?.message,
        variant: "destructive",
      });
    } finally {
      setPostingNote(false);
    }
  };

  if (isLoading) {
    return <div className="text-center py-20 text-muted-foreground">Loading…</div>;
  }

  if (!ticket) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">Ticket not found.</p>
        <Button variant="outline" asChild className="mt-4">
          <Link to="/admin/support-tickets"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Link>
        </Button>
      </div>
    );
  }

  const screenshots: string[] = Array.isArray(ticket.screenshots) ? ticket.screenshots : [];
  const device: any = ticket.device_info || {};
  const reporterName = reporter?.full_name || "—";

  return (
    <>
      <div className="space-y-5 max-w-5xl">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/admin/support-tickets">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to tickets
          </Link>
        </Button>

        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="sr-only">{ticket.subject}</h1>
            <div className="text-xs text-muted-foreground mt-1 font-mono">
              #{ticket.id.slice(0, 8)} · {format(new Date(ticket.created_at), "PPp")}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={ticket.status}
              onValueChange={updateStatus}
              disabled={updating}
            >
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s.replace(/_/g, " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Main column */}
          <div className="lg:col-span-2 space-y-5">
            <Card className="p-5">
              <div className="text-xs text-muted-foreground mb-2">Description</div>
              <p className="whitespace-pre-wrap text-sm">{ticket.message}</p>
            </Card>

            {screenshots.length > 0 && (
              <Card className="p-5">
                <div className="flex items-center gap-2 mb-3">
                  <ImageIcon className="h-4 w-4" />
                  <div className="text-sm font-semibold">Screenshots ({screenshots.length})</div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {screenshots.map((p) => (
                    <button
                      key={p}
                      onClick={() => signedUrls[p] && setOpenImage(signedUrls[p])}
                      className="aspect-video bg-muted rounded-lg overflow-hidden border border-border hover:border-primary transition-colors"
                    >
                      {signedUrls[p] ? (
                        <img src={signedUrls[p]} alt="screenshot" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">Loading…</div>
                      )}
                    </button>
                  ))}
                </div>
              </Card>
            )}

            {device?.crash && (
              <Card className="p-5 border-scoring-poor/40">
                <div className="text-sm font-semibold text-scoring-poor mb-2">
                  Auto-attached crash details
                </div>
                <div className="text-xs space-y-1">
                  <div><span className="text-muted-foreground">Error:</span> {device.crash.errorName} — {device.crash.message}</div>
                  {device.crash.url && <div className="font-mono break-all"><span className="text-muted-foreground">URL:</span> {device.crash.url}</div>}
                  {device.crash.stack && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-muted-foreground">Stack</summary>
                      <pre className="mt-2 text-[11px] bg-muted/40 p-2 rounded whitespace-pre-wrap">{device.crash.stack}</pre>
                    </details>
                  )}
                </div>
              </Card>
            )}

            {/* Internal notes */}
            <Card className="p-5">
              <div className="text-sm font-semibold mb-3">Internal notes</div>
              <div className="space-y-3 mb-4">
                {notes.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No notes yet.</p>
                ) : (
                  notes.map((n: any) => (
                    <div key={n.id} className="border border-border rounded-lg p-3 bg-muted/20">
                      <div className="text-[11px] text-muted-foreground mb-1">
                        {format(new Date(n.created_at), "PPp")}
                      </div>
                      <div className="text-sm whitespace-pre-wrap">{n.body}</div>
                    </div>
                  ))
                )}
              </div>
              <div className="space-y-2">
                <Textarea
                  rows={3}
                  placeholder="Add a private note…"
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                />
                <div className="flex justify-end">
                  <Button onClick={addNote} disabled={postingNote || !noteBody.trim()} size="sm">
                    <Send className="h-3.5 w-3.5 mr-1.5" />
                    Post note
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          {/* Side column */}
          <div className="space-y-5">
            <Card className="p-5">
              <div className="text-sm font-semibold mb-3 flex items-center gap-2">
                <UserIcon className="h-4 w-4" /> Reporter
              </div>
              <div className="space-y-2 text-sm">
                <div>
                  <div className="text-xs text-muted-foreground">Name</div>
                  <div>{reporterName}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Email</div>
                  <div className="font-mono text-xs break-all">{reporter?.email || "—"}</div>
                </div>
                {reporter?.phone && (
                  <div>
                    <div className="text-xs text-muted-foreground">Phone</div>
                    <div className="font-mono text-xs">{reporter.phone}</div>
                  </div>
                )}
                {ticket.user_id && (
                  <Link
                    to={`/admin/users/${ticket.user_id}`}
                    className="text-xs text-primary hover:underline inline-block mt-2"
                  >
                    Open user profile →
                  </Link>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <div className="text-sm font-semibold mb-3">Ticket details</div>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-muted-foreground">Category</dt><dd className="capitalize">{ticket.category || "—"}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Severity</dt><dd className="capitalize">{ticket.priority || "—"}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">App version</dt><dd className="font-mono text-xs">{ticket.app_version || "—"}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Updated</dt><dd className="text-xs">{format(new Date(ticket.updated_at), "PPp")}</dd></div>
                {ticket.resolved_at && (
                  <div className="flex justify-between"><dt className="text-muted-foreground">Resolved</dt><dd className="text-xs">{format(new Date(ticket.resolved_at), "PPp")}</dd></div>
                )}
              </dl>
            </Card>

            <Card className="p-5">
              <div className="text-sm font-semibold mb-3 flex items-center gap-2">
                <Smartphone className="h-4 w-4" /> Device
              </div>
              <pre className="text-[11px] bg-muted/40 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(device, null, 2)}
              </pre>
            </Card>
          </div>
        </div>
      </div>

      <Dialog open={!!openImage} onOpenChange={(o) => !o && setOpenImage(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Screenshot</DialogTitle>
          </DialogHeader>
          {openImage && (
            <div className="space-y-3">
              <img src={openImage} alt="Full screenshot" className="w-full rounded-lg" />
              <div className="flex justify-end">
                <Button variant="outline" size="sm" asChild>
                  <a href={openImage} download target="_blank" rel="noreferrer">
                    <Download className="h-4 w-4 mr-1.5" /> Download
                  </a>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
