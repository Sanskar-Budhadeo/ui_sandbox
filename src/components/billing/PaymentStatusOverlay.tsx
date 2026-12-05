import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Covers a payment pop-up while money is being recorded (spinning coin),
 * then switches to a clear "Payment collected" state with a single Done button.
 */
export function PaymentStatusOverlay({ phase, amount, note, onDone, onPrintReceipt }: {
  phase: 'idle' | 'processing' | 'done';
  amount?: number;
  note?: string;
  onDone: () => void;
  onPrintReceipt?: () => void;
}) {
  if (phase === 'idle') return null;
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 rounded-[inherit] bg-background/95 backdrop-blur-sm p-6 text-center">
      <style>{`
        @keyframes mk-coin-flip { 0% { transform: rotateY(0) } 100% { transform: rotateY(360deg) } }
        @keyframes mk-coin-orbit { 0% { transform: rotate(0) translateX(46px) rotate(0) } 100% { transform: rotate(360deg) translateX(46px) rotate(-360deg) } }
        @keyframes mk-pop { 0% { transform: scale(.4); opacity: 0 } 70% { transform: scale(1.12); opacity: 1 } 100% { transform: scale(1) } }
      `}</style>
      {phase === 'processing' ? (
        <>
          <div className="relative h-28 w-28 flex items-center justify-center" aria-hidden>
            <div className="absolute inset-0 rounded-full border-2 border-dashed border-primary/30" />
            {[0, 0.4, 0.8].map((d) => (
              <span key={d} className="absolute h-3 w-3 rounded-full bg-primary/70"
                style={{ animation: `mk-coin-orbit 1.2s linear ${d}s infinite` }} />
            ))}
            <div className="h-14 w-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-2xl font-bold shadow-lg"
              style={{ animation: 'mk-coin-flip 1s linear infinite' }}>₹</div>
          </div>
          <div>
            <p className="font-semibold">Collecting payment…</p>
            <p className="text-sm text-muted-foreground">Please wait, don't close this window.</p>
          </div>
        </>
      ) : (
        <>
          <CheckCircle2 className="h-20 w-20 text-primary" style={{ animation: 'mk-pop .5s ease-out' }} />
          <div>
            <p className="text-lg font-semibold">Payment collected successfully</p>
            {typeof amount === 'number' && <p className="text-2xl font-bold text-primary">₹{amount.toLocaleString()}</p>}
            {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
          </div>
          <div className="flex gap-2">
            {onPrintReceipt && <Button variant="outline" className="min-w-32" onClick={onPrintReceipt}>Print receipt</Button>}
            <Button className="min-w-32" onClick={onDone}>Done</Button>
          </div>
        </>
      )}
    </div>
  );
}
