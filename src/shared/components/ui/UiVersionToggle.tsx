import React, { useEffect, useState } from 'react';

export type UiVersion = 'original' | 'optimized';

export function useUiVersion(pageKey: string, defaultVersion: UiVersion = 'optimized') {
  const storageKey = `ui-version:${pageKey}`;
  const [version, setVersion] = useState<UiVersion>(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === 'original' || saved === 'optimized') {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return defaultVersion;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, version);
    } catch {
      // Ignore storage errors
    }
  }, [storageKey, version]);

  return [version, setVersion] as const;
}

interface UiVersionToggleProps {
  value: UiVersion;
  onChange: (value: UiVersion) => void;
}

export const UiVersionToggle: React.FC<UiVersionToggleProps> = ({ value, onChange }) => {
  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex items-center gap-1 rounded-full border border-border/80 bg-background/95 p-1 shadow-lg backdrop-blur-md"
      role="group"
      aria-label="UI version toggle"
    >
      <button
        type="button"
        onClick={() => onChange('original')}
        aria-pressed={value === 'original'}
        className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
          value === 'original'
            ? 'bg-primary text-primary-foreground shadow-sm'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
        }`}
      >
        Original
      </button>
      <button
        type="button"
        onClick={() => onChange('optimized')}
        aria-pressed={value === 'optimized'}
        className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
          value === 'optimized'
            ? 'bg-primary text-primary-foreground shadow-sm'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
        }`}
      >
        Optimized
      </button>
    </div>
  );
};
