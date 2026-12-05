import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Pencil, BarChart3, Stethoscope, Layers, MessageSquare, Check, X } from "lucide-react";
import { ChatThread, AgentMode } from "@/hooks/useBusinessQuery";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface Props {
  threads: ChatThread[];
  activeId?: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
}

const modeIcon: Record<AgentMode, React.ReactNode> = {
  business: <BarChart3 className="h-3 w-3" />,
  clinical: <Stethoscope className="h-3 w-3" />,
  hybrid: <Layers className="h-3 w-3" />,
};

const groupThreads = (threads: ChatThread[]) => {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const groups: Record<string, ChatThread[]> = { Today: [], Yesterday: [], Earlier: [] };
  [...threads]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .forEach((t) => {
      if (t.updatedAt >= startOfToday) groups.Today.push(t);
      else if (t.updatedAt >= startOfYesterday) groups.Yesterday.push(t);
      else groups.Earlier.push(t);
    });
  return groups;
};

const relTime = (ts: number) => {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
};

export const ChatThreadList: React.FC<Props> = ({
  threads, activeId, onSelect, onCreate, onDelete, onRename,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const groups = groupThreads(threads);

  const startEdit = (t: ChatThread) => {
    setEditingId(t.id);
    setEditValue(t.title);
  };
  const commitEdit = (id: string) => {
    onRename(id, editValue);
    setEditingId(null);
  };

  return (
    <div className="flex flex-col h-full border-r bg-muted/20">
      <div className="p-3 border-b">
        <Button onClick={onCreate} className="w-full justify-start gap-2" size="sm" variant="outline">
          <Plus className="h-4 w-4" />
          New chat
        </Button>
      </div>
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-2 space-y-3">
          {(["Today", "Yesterday", "Earlier"] as const).map((g) =>
            groups[g].length === 0 ? null : (
              <div key={g} className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-2 py-1">
                  {g}
                </div>
                {groups[g].map((t) => {
                  const active = t.id === activeId;
                  const isEditing = editingId === t.id;
                  return (
                    <div
                      key={t.id}
                      className={`group flex items-center gap-1 rounded-md px-2 py-1.5 text-sm transition-colors ${
                        active ? "bg-background border border-border shadow-sm" : "hover:bg-background/60"
                      }`}
                    >
                      <span className="text-muted-foreground shrink-0">{modeIcon[t.mode]}</span>
                      {isEditing ? (
                        <div className="flex items-center gap-1 flex-1 min-w-0">
                          <Input
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitEdit(t.id);
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            className="h-6 text-xs px-1"
                          />
                          <button onClick={() => commitEdit(t.id)} className="text-muted-foreground hover:text-foreground">
                            <Check className="h-3 w-3" />
                          </button>
                          <button onClick={() => setEditingId(null)} className="text-muted-foreground hover:text-foreground">
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            onClick={() => onSelect(t.id)}
                            className="flex-1 min-w-0 text-left"
                            title={t.title}
                          >
                            <div className="truncate text-xs font-medium text-foreground">{t.title}</div>
                            <div className="text-[10px] text-muted-foreground">{relTime(t.updatedAt)}</div>
                          </button>
                          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition-opacity">
                            <button
                              onClick={() => startEdit(t)}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                              title="Rename"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <button
                                  className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-destructive"
                                  title="Delete"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    "{t.title}" will be permanently removed.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => onDelete(t.id)}>Delete</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ),
          )}
          {threads.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-40" />
              <p className="text-xs">No conversations yet</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

export default ChatThreadList;
