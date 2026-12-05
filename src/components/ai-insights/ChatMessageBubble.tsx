import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Globe, Clock, Bot, User, ExternalLink, Copy, RefreshCw, ThumbsUp, ThumbsDown, Check } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { format } from "date-fns";
import { QueryMessage } from "@/hooks/useBusinessQuery";
import { motion } from "framer-motion";
import { toast } from "sonner";

interface ChatMessageBubbleProps {
  message: QueryMessage;
  onRegenerate?: () => void;
  onFeedback?: (id: string, feedback: "up" | "down" | undefined) => void;
  isLast?: boolean;
}

export const ChatMessageBubble: React.FC<ChatMessageBubbleProps> = ({
  message, onRegenerate, onFeedback, isLast,
}) => {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Copy failed");
    }
  };

  const toggleFeedback = (next: "up" | "down") => {
    if (!onFeedback) return;
    onFeedback(message.id, message.feedback === next ? undefined : next);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`group flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
    >
      <div
        className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
          isUser ? "bg-primary text-primary-foreground" : "bg-gradient-to-br from-category-medicine to-category-cosmetic text-white"
        }`}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>

      <div className={`${isUser ? "max-w-[80%] items-end" : "max-w-[92%] items-start"} space-y-2 min-w-0`}>
        <div
          className={`rounded-2xl px-4 py-3 ${
            isUser
              ? "bg-primary text-primary-foreground rounded-tr-sm"
              : "bg-secondary text-secondary-foreground border border-border/50 rounded-tl-sm"
          }`}
        >
          <div className={`prose prose-sm max-w-none [&_table]:w-full [&_table]:text-sm [&_table]:my-2 [&_table]:border [&_table]:border-border [&_table]:rounded-md [&_table]:overflow-hidden [&_thead]:bg-muted/50 [&_th]:text-left [&_th]:p-2 [&_th]:font-semibold [&_th]:border-b [&_th]:border-border [&_td]:p-2 [&_td]:border-b [&_td]:border-border/40 [&_tr:nth-child(even)]:bg-muted/20 [&_tr:last-child_td]:border-b-0 [&_p]:my-1 [&_ul]:my-1 [&_ol]:my-1 [&_li]:my-0.5 [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs ${
            isUser
              ? "text-primary-foreground [&_p]:text-primary-foreground [&_li]:text-primary-foreground [&_strong]:text-primary-foreground [&_h1]:text-primary-foreground [&_h2]:text-primary-foreground [&_h3]:text-primary-foreground [&_td]:text-primary-foreground [&_th]:text-primary-foreground"
              : "text-foreground [&_p]:text-foreground [&_li]:text-foreground [&_strong]:text-foreground [&_h1]:text-foreground [&_h2]:text-foreground [&_h3]:text-foreground [&_td]:text-foreground [&_th]:text-foreground dark:prose-invert"
          }`}>
            <div className="overflow-x-auto">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
            </div>
          </div>
        </div>

        {message.sources && message.sources.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-1">
            {message.sources.slice(0, 5).map((source, idx) => (
              <a
                key={idx}
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 px-2 py-1 rounded-md bg-category-cosmetic/10 border border-category-cosmetic/20 text-[10px] text-category-cosmetic hover:bg-category-cosmetic/20 transition-colors max-w-[200px]"
              >
                <ExternalLink className="h-2.5 w-2.5 flex-shrink-0" />
                <span className="truncate">{source.title || new URL(source.url).hostname}</span>
              </a>
            ))}
          </div>
        )}

        <div className={`flex items-center gap-2 px-1 ${isUser ? "justify-end" : "justify-start"}`}>
          <span className="text-[11px] text-muted-foreground">
            {format(message.timestamp, "h:mm a")}
          </span>
          {message.executionTime && (
            <span className="text-[11px] text-muted-foreground flex items-center gap-0.5">
              <Clock className="h-3 w-3" />
              {message.executionTime}ms
            </span>
          )}
          {message.hasWebSearch && (
            <Badge variant="outline" className="text-[10px] h-5 gap-1 px-1.5">
              <Globe className="h-3 w-3" />
              Web
            </Badge>
          )}
          {message.category && message.category !== "general_chat" && (
            <Badge variant="secondary" className="text-[10px] h-5 capitalize px-1.5">
              {message.category.replace(/_/g, " ")}
            </Badge>
          )}

          {!isUser && (
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={handleCopy}
                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                title="Copy"
              >
                {copied ? <Check className="h-3 w-3 text-scoring-excellent" /> : <Copy className="h-3 w-3" />}
              </button>
              {isLast && onRegenerate && (
                <button
                  onClick={onRegenerate}
                  className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                  title="Regenerate"
                >
                  <RefreshCw className="h-3 w-3" />
                </button>
              )}
              {onFeedback && (
                <>
                  <button
                    onClick={() => toggleFeedback("up")}
                    className={`p-1 rounded hover:bg-muted ${
                      message.feedback === "up" ? "text-scoring-excellent" : "text-muted-foreground hover:text-foreground"
                    }`}
                    title="Helpful"
                  >
                    <ThumbsUp className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => toggleFeedback("down")}
                    className={`p-1 rounded hover:bg-muted ${
                      message.feedback === "down" ? "text-scoring-poor" : "text-muted-foreground hover:text-foreground"
                    }`}
                    title="Not helpful"
                  >
                    <ThumbsDown className="h-3 w-3" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};
