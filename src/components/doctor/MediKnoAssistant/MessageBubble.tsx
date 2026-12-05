import React from 'react';
import { User, Bot, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';

interface MessageBubbleProps {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  sources?: Array<{url: string, title: string}>;
  citations?: Array<{text: string, url: string, title?: string, start: number, end: number}>;
  images?: Array<{url: string, description?: string}>;
  imageUrl?: string;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ role, content, timestamp, sources, citations, images, imageUrl }) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isUser = role === 'user';

  return (
    <div className={cn("flex gap-3 mb-4", isUser && "flex-row-reverse")}>
      <div className={cn(
        "flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center",
        isUser ? "bg-primary" : "bg-muted"
      )}>
        {isUser ? (
          <User className="h-4 w-4 text-primary-foreground" />
        ) : (
          <Bot className="h-4 w-4 text-foreground" />
        )}
      </div>
      
      <div className={cn("flex-1 space-y-2", isUser && "items-end")}>
        <div className={cn(
          "rounded-lg px-4 py-3 max-w-[85%]",
          isUser 
            ? "bg-primary text-primary-foreground ml-auto" 
            : "bg-muted text-foreground"
        )}>
          {imageUrl && (
            <img 
              src={imageUrl} 
              alt="Uploaded medical image" 
              className="max-w-full rounded-lg mb-2 max-h-64 object-contain"
            />
          )}
          {isUser ? (
            <p className="text-sm whitespace-pre-wrap">{content}</p>
          ) : (
            <div className="prose prose-sm max-w-none dark:prose-invert">
              <ReactMarkdown>{content}</ReactMarkdown>
            </div>
          )}
        </div>

        <div className={cn("flex items-center gap-2 text-xs text-muted-foreground", isUser && "justify-end")}>
          <span>{timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          {!isUser && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={handleCopy}
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            </Button>
          )}
        </div>

        {images && images.length > 0 && (
          <div className="space-y-2 mt-2">
            <p className="text-xs font-medium text-muted-foreground">Product Images:</p>
            <div className="grid grid-cols-2 gap-2">
              {images.map((image, idx) => (
                <a
                  key={idx}
                  href={image.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded overflow-hidden border border-border hover:border-primary transition-colors"
                >
                  <img 
                    src={image.url} 
                    alt={image.description || 'Product image'} 
                    className="w-full h-32 object-cover"
                  />
                </a>
              ))}
            </div>
          </div>
        )}

        {citations && citations.length > 0 && (
          <div className="space-y-2 mt-2">
            <p className="text-xs font-medium text-muted-foreground">Citations:</p>
            <div className="space-y-1">
              {citations.map((citation, idx) => (
                <a
                  key={idx}
                  href={citation.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-xs p-2 rounded bg-muted/50 hover:bg-muted transition-colors"
                >
                  <span className="font-medium text-primary">🔗 {citation.title || citation.url}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {sources && sources.length > 0 && (
          <div className="space-y-2 mt-2">
            <p className="text-xs font-medium text-muted-foreground">Sources ({sources.length}):</p>
            <div className="space-y-1">
              {sources.map((source, idx) => (
                <a
                  key={idx}
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-xs p-2 rounded bg-muted/50 hover:bg-muted transition-colors"
                >
                  <span className="font-medium text-primary">📚 {source.title}</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
