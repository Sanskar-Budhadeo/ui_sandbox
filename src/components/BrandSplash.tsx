import React from 'react';

/**
 * Emerald Noir brand splash — a single flat noir screen with the Medikno mark.
 *
 * Visual continuation of the boot splash in `index.html`, used as the Suspense
 * fallback for lazily loaded routes so a chunk download never drops the user to
 * bare "Loading..." text.
 */
interface BrandSplashProps {
  /** Optional line under the wordmark. */
  message?: string;
  /** Render inline (fills its parent) instead of full screen. */
  inline?: boolean;
}

export const BrandSplash: React.FC<BrandSplashProps> = ({ message, inline = false }) => {
  return (
    <div
      role="status"
      aria-label="Loading"
      data-brand-splash="true"
      className={[
        'relative flex flex-col items-center justify-center bg-[#0a0a0a]',
        inline ? 'w-full min-h-[60vh]' : 'fixed inset-0 z-[99998]',
      ].join(' ')}
    >
      <span className="pointer-events-none absolute left-1/2 top-[12%] -ml-40 h-80 w-80 rounded-full bg-emerald-500/25 blur-3xl animate-[mk-splash-orb_7s_ease-in-out_infinite]" />
      <span className="pointer-events-none absolute bottom-[10%] left-[18%] h-64 w-64 rounded-full bg-cyan-500/15 blur-3xl animate-[mk-splash-orb_9s_ease-in-out_1s_infinite]" />
      <span className="pointer-events-none absolute bottom-[18%] right-[12%] h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl animate-[mk-splash-orb_8s_ease-in-out_2s_infinite]" />

      <div className="relative flex flex-col items-center">
        <span className="pointer-events-none absolute left-1/2 top-0 -ml-[34px] h-[68px] w-[68px] rounded-[22px] border border-emerald-400/45 animate-[mk-splash-ring_2.6s_ease-out_infinite]" />
        <span className="pointer-events-none absolute left-1/2 top-0 -ml-[34px] h-[68px] w-[68px] rounded-[22px] border border-emerald-400/45 animate-[mk-splash-ring_2.6s_ease-out_1.3s_infinite]" />

        <div className="relative flex h-[68px] w-[68px] items-center justify-center rounded-[20px] border border-white/10 bg-white/[0.06] animate-[mk-splash-breathe_3.2s_ease-in-out_infinite]">
          <img src="/medikno-logo.png" alt="" className="h-10 w-10 object-contain" />
        </div>

        <div className="mt-4 text-[24px] font-semibold tracking-tight text-white">
          Medi<span className="text-emerald-400">kno</span>
        </div>

        <div className="mt-1.5 text-center text-[12px] uppercase tracking-[0.22em] text-white/35">
          {message || 'Dermatology AI'}
        </div>

        <div className="relative mt-6 h-0.5 w-[140px] overflow-hidden rounded-full bg-white/10">
          <span className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-transparent via-emerald-500 to-transparent animate-[mk-splash-track_1.4s_ease-in-out_infinite]" />
        </div>
      </div>

    </div>
  );
};

export default BrandSplash;
