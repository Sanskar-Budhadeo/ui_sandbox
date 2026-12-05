import React, { useEffect, useRef } from 'react';
import { X, Send, Loader2, Trash2, Search, Image as ImageIcon, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MessageBubble } from './MessageBubble';
import { Badge } from '@/components/ui/badge';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  sources?: Array<{url: string, title: string}>;
  citations?: Array<{text: string, url: string, title?: string, start: number, end: number}>;
  images?: Array<{url: string, description?: string}>;
  imageUrl?: string;
}

interface ChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  messages: Message[];
  onSendMessage: (message: string, imageData?: string) => void;
  onClearConversation: () => void;
  isLoading: boolean;
}

const QUICK_ACTIONS = [
  "Search treatment options for keratosis pilaris",
  "Check drug interactions",
  "Latest clinical guidelines for acne",
  "Explain this diagnosis to a patient"
];

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  isOpen,
  onClose,
  messages,
  onSendMessage,
  onClearConversation,
  isLoading
}) => {
  const [input, setInput] = React.useState('');
  const [uploadedImage, setUploadedImage] = React.useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setUploadedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setUploadedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSend = () => {
    if ((input.trim() || uploadedImage) && !isLoading) {
      onSendMessage(input || 'Please analyze this image', uploadedImage || undefined);
      setInput('');
      setUploadedImage(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-sheet lg:left-auto lg:w-[500px] bg-background border-l shadow-2xl flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b bg-muted/30">
        <div className="flex-1">
          <h2 className="text-lg font-semibold text-foreground">MediKno AI Assistant</h2>
          <Badge variant="outline" className="mt-1 text-xs">
            <Search className="h-3 w-3 mr-1" />
            Web Research Enabled
          </Badge>
        </div>
        <div className="flex gap-2">
          <Button aria-label="Clear conversation"
            variant="ghost"
            size="icon"
            onClick={onClearConversation}
            title="Clear conversation"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button aria-label="Close"
            variant="ghost"
            size="icon"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <ScrollArea ref={scrollRef} className="flex-1 min-h-0 p-4">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="text-center py-8">
              <Bot className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="font-medium text-foreground mb-2">Welcome to MediKno AI</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Ask me anything about medical conditions, treatments, or clinical guidelines.
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Quick Actions:</p>
              <div className="space-y-2">
                {QUICK_ACTIONS.map((action, idx) => (
                  <button
                    key={idx}
                    onClick={() => onSendMessage(action)}
                    className="w-full text-left p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors text-sm"
                  >
                    {action}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-xs text-muted-foreground italic bg-amber-50 dark:bg-amber-950/20 p-3 rounded border border-amber-200 dark:border-amber-800">
              ⚠️ AI-generated information. Always verify critical medical decisions with primary sources.
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, idx) => (
              <MessageBubble
                key={idx}
                role={msg.role}
                    content={msg.content}
                    timestamp={msg.timestamp}
                    sources={msg.sources}
                    citations={msg.citations}
                    images={msg.images}
                    imageUrl={msg.imageUrl}
              />
            ))}
            {isLoading && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm">MediKno is thinking...</span>
              </div>
            )}
          </>
        )}
      </ScrollArea>

      {/* Input */}
      <div className="p-4 border-t bg-background space-y-3">
        {/* Image Preview */}
        {uploadedImage && (
          <div className="relative inline-block">
            <img
              src={uploadedImage}
              alt="Upload preview"
              className="max-h-32 rounded-lg border"
            />
            <Button
              variant="destructive"
              size="icon"
              className="absolute -top-2 -right-2 h-6 w-6 rounded-full"
              onClick={handleRemoveImage}
            >
              <XCircle className="h-4 w-4" />
            </Button>
          </div>
        )}

        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />
          <Button
            variant="outline"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
          >
            <ImageIcon className="h-4 w-4" />
          </Button>
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={uploadedImage ? "Add a message (optional)" : "Ask a medical question..."}
            disabled={isLoading}
            className="flex-1"
          />
          <Button
            onClick={handleSend}
            disabled={(!input.trim() && !uploadedImage) || isLoading}
            size="icon"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

const Bot = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);
