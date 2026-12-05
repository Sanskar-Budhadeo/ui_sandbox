import React, { useCallback, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SectionDropZoneProps {
  section: string;
  sectionLabel: string;
  enabled?: boolean;
  onFiles: (section: string, files: File[]) => void;
  className?: string;
  children: React.ReactNode;
}

/**
 * Wraps a section card and accepts drag-and-drop file uploads.
 * Calls onFiles(section, files) when one or more files are dropped.
 */
export const SectionDropZone: React.FC<SectionDropZoneProps> = ({
  section,
  sectionLabel,
  enabled = true,
  onFiles,
  className,
  children,
}) => {
  const [isOver, setIsOver] = useState(false);
  const counter = useRef(0);

  const hasFiles = (e: React.DragEvent) =>
    Array.from(e.dataTransfer.types || []).includes('Files');

  const onDragEnter = useCallback((e: React.DragEvent) => {
    if (!enabled || !hasFiles(e)) return;
    e.preventDefault();
    counter.current += 1;
    setIsOver(true);
  }, [enabled]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    if (!enabled || !hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, [enabled]);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    if (!enabled) return;
    counter.current -= 1;
    if (counter.current <= 0) {
      counter.current = 0;
      setIsOver(false);
    }
  }, [enabled]);

  const onDrop = useCallback((e: React.DragEvent) => {
    if (!enabled || !hasFiles(e)) return;
    e.preventDefault();
    counter.current = 0;
    setIsOver(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) onFiles(section, files);
  }, [enabled, onFiles, section]);

  return (
    <div
      className={cn('relative', className)}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {children}
      {isOver && (
        <div className="pointer-events-none absolute inset-0 z-20 rounded-lg border-2 border-dashed border-primary bg-primary/10 backdrop-blur-[1px] flex flex-col items-center justify-center gap-1 animate-in fade-in duration-100">
          <Upload className="h-5 w-5 text-primary" />
          <span className="text-xs font-medium text-primary">
            Drop to attach to {sectionLabel}
          </span>
        </div>
      )}
    </div>
  );
};
