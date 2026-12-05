import { useState, useCallback, useEffect, useRef } from 'react';

interface UseResizeColumnsOptions {
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  storageKey?: string;
}

interface UseResizeColumnsReturn {
  columnWidths: Record<string, number>;
  getColumnWidth: (id: string) => number;
  startColumnResize: (e: React.MouseEvent, columnId: string) => void;
  isResizing: boolean;
  resizingColumnId: string | null;
  resetColumnWidths: () => void;
}

export function useResizeColumns({
  defaultWidth = 180,
  minWidth = 120,
  maxWidth = 400,
  storageKey = 'calendar-column-widths'
}: UseResizeColumnsOptions = {}): UseResizeColumnsReturn {
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          return {};
        }
      }
    }
    return {};
  });

  const [isResizing, setIsResizing] = useState(false);
  const [resizingColumnId, setResizingColumnId] = useState<string | null>(null);
  
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);
  const currentColumnIdRef = useRef<string | null>(null);

  // Save to localStorage when widths change
  useEffect(() => {
    if (Object.keys(columnWidths).length > 0) {
      localStorage.setItem(storageKey, JSON.stringify(columnWidths));
    }
  }, [columnWidths, storageKey]);

  const getColumnWidth = useCallback((id: string) => {
    return columnWidths[id] || defaultWidth;
  }, [columnWidths, defaultWidth]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!currentColumnIdRef.current) return;
    
    const delta = e.clientX - startXRef.current;
    const newWidth = Math.max(minWidth, Math.min(maxWidth, startWidthRef.current + delta));
    
    setColumnWidths(prev => ({
      ...prev,
      [currentColumnIdRef.current!]: newWidth
    }));
  }, [minWidth, maxWidth]);

  const handleMouseUp = useCallback(() => {
    setIsResizing(false);
    setResizingColumnId(null);
    currentColumnIdRef.current = null;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
  }, [handleMouseMove]);

  const startColumnResize = useCallback((e: React.MouseEvent, columnId: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    startXRef.current = e.clientX;
    startWidthRef.current = columnWidths[columnId] || defaultWidth;
    currentColumnIdRef.current = columnId;
    
    setIsResizing(true);
    setResizingColumnId(columnId);
    
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [columnWidths, defaultWidth, handleMouseMove, handleMouseUp]);

  const resetColumnWidths = useCallback(() => {
    setColumnWidths({});
    localStorage.removeItem(storageKey);
  }, [storageKey]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  return {
    columnWidths,
    getColumnWidth,
    startColumnResize,
    isResizing,
    resizingColumnId,
    resetColumnWidths
  };
}

// Hook for row height resizing
interface UseResizeRowsOptions {
  defaultHeight?: number;
  minHeight?: number;
  maxHeight?: number;
  storageKey?: string;
}

interface UseResizeRowsReturn {
  rowHeight: number;
  startRowResize: (e: React.MouseEvent) => void;
  isResizing: boolean;
  resetRowHeight: () => void;
  setRowHeight: (height: number) => void;
}

export function useResizeRows({
  defaultHeight = 48,
  minHeight = 24,
  maxHeight = 80,
  storageKey = 'calendar-row-height'
}: UseResizeRowsOptions = {}): UseResizeRowsReturn {
  const [rowHeight, setRowHeight] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed)) return parsed;
      }
    }
    return defaultHeight;
  });

  const [isResizing, setIsResizing] = useState(false);
  const startYRef = useRef(0);
  const startHeightRef = useRef(0);

  // Save to localStorage when height changes
  useEffect(() => {
    localStorage.setItem(storageKey, rowHeight.toString());
  }, [rowHeight, storageKey]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    const delta = e.clientY - startYRef.current;
    const newHeight = Math.max(minHeight, Math.min(maxHeight, startHeightRef.current + delta));
    setRowHeight(newHeight);
  }, [minHeight, maxHeight]);

  const handleMouseUp = useCallback(() => {
    setIsResizing(false);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
  }, [handleMouseMove]);

  const startRowResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    startYRef.current = e.clientY;
    startHeightRef.current = rowHeight;
    
    setIsResizing(true);
    
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [rowHeight, handleMouseMove, handleMouseUp]);

  const resetRowHeight = useCallback(() => {
    setRowHeight(defaultHeight);
    localStorage.removeItem(storageKey);
  }, [defaultHeight, storageKey]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  return {
    rowHeight,
    startRowResize,
    isResizing,
    resetRowHeight,
    setRowHeight
  };
}
