import React, { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Delete, Loader2 } from 'lucide-react';

interface PinKeypadProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  length?: number;
  busy?: boolean;
  disabled?: boolean;
  /** Fires when the user has typed the full PIN (auto-submit). */
  autoSubmit?: boolean;
}

/**
 * Touch-friendly numeric keypad for clinic tablets, with keyboard support
 * for doctors working on a laptop.
 */
export const PinKeypad: React.FC<PinKeypadProps> = ({
  value,
  onChange,
  onSubmit,
  length = 4,
  busy = false,
  disabled = false,
  autoSubmit = true,
}) => {
  const push = (digit: string) => {
    if (disabled || busy) return;
    if (value.length >= length) return;
    onChange(value + digit);
  };

  const back = () => {
    if (disabled || busy) return;
    onChange(value.slice(0, -1));
  };

  useEffect(() => {
    if (autoSubmit && value.length === length && !busy && !disabled) {
      onSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, length, busy, disabled, autoSubmit]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (disabled || busy) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        push(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        back();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onSubmit();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, disabled, busy]);

  return (
    <div className="w-full max-w-[260px] mx-auto">
      <div className="flex items-center justify-center gap-3 mb-6">
        {Array.from({ length }).map((_, i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full transition-colors ${
              i < value.length ? 'bg-primary' : 'bg-muted'
            }`}
          />
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => (
          <Button
            key={d}
            type="button"
            variant="outline"
            className="h-14 text-xl font-medium rounded-xl"
            onClick={() => push(d)}
            disabled={disabled || busy}
          >
            {d}
          </Button>
        ))}
        <div />
        <Button
          type="button"
          variant="outline"
          className="h-14 text-xl font-medium rounded-xl"
          onClick={() => push('0')}
          disabled={disabled || busy}
        >
          0
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="h-14 rounded-xl"
          onClick={back}
          disabled={disabled || busy || value.length === 0}
          aria-label="Delete last digit"
        >
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Delete className="h-5 w-5" />}
        </Button>
      </div>
    </div>
  );
};
