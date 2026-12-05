import React from 'react';
import { Card } from '@/components/ui/card';

export interface WhatsAppPreviewProps {
  content: string;
}

export const WhatsAppPreview: React.FC<WhatsAppPreviewProps> = ({ content }) => {
  return (
    <Card className="bg-[#ECE5DD] p-3 max-w-md">
      <div className="bg-white rounded-lg p-3 shadow-sm">
        <div className="flex items-start gap-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center flex-shrink-0">
            <span className="text-white text-xs font-semibold">M</span>
          </div>
          <div className="flex-1">
            <p className="text-xs font-medium text-muted-foreground mb-1">Medikno Clinic</p>
            <div className="text-sm whitespace-pre-wrap text-foreground">
              {content}
            </div>
            <div className="flex items-center justify-end gap-1 mt-2">
              <span className="text-[10px] text-muted-foreground">
                {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </span>
              <svg viewBox="0 0 16 15" width="16" height="15" className="text-primary">
                <path fill="currentColor" d="M15.01 3.316l-.478-.372a.365.365 0 0 0-.51.063L8.666 9.879a.32.32 0 0 1-.484.033l-.358-.325a.319.319 0 0 0-.484.032l-.378.483a.418.418 0 0 0 .036.541l1.32 1.266c.143.14.361.125.484-.033l6.272-8.048a.366.366 0 0 0-.064-.512zm-4.1 0l-.478-.372a.365.365 0 0 0-.51.063L4.566 9.879a.32.32 0 0 1-.484.033L1.891 7.769a.366.366 0 0 0-.515.006l-.423.433a.364.364 0 0 0 .006.514l3.258 3.185c.143.14.361.125.484-.033l6.272-8.048a.365.365 0 0 0-.063-.51z"></path>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
};
