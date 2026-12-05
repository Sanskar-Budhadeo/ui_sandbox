import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { ShieldCheck, Leaf, Pill, Sparkles, ArrowRight } from 'lucide-react';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';

const ONBOARDING_KEY = 'gpderma_onboarding_v1';

export const hasSeenGpDermaOnboarding = () =>
  typeof window !== 'undefined' && window.localStorage.getItem(ONBOARDING_KEY) === '1';

const slides = [
  {
    icon: ShieldCheck,
    title: 'Skin cancer screening',
    body: 'AI-assisted ABCDE analysis of lesions, guided referral for suspicious findings.',
  },
  {
    icon: Pill,
    title: 'Dual-system Rx',
    body: 'Allopathy first-line prescriptions alongside curated Ayurveda formulations.',
  },
  {
    icon: Leaf,
    title: 'Made for everyday practice',
    body: 'Capture, analyse, and share a WhatsApp-ready report in under a minute.',
  },
];

export const GPDermaOnboarding: React.FC = () => {
  const navigate = useNavigate();
  const [idx, setIdx] = useState(0);
  const slide = slides[idx];
  const Icon = slide.icon;
  const isLast = idx === slides.length - 1;

  const finish = () => {
    try { window.localStorage.setItem(ONBOARDING_KEY, '1'); } catch { /* ignore */ }
    navigate('/gp-derma', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-emerald-50 via-white to-emerald-100/60 p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img src={MEDIKNO_LOGO_URL} alt="Medikno" className="h-8 w-8 rounded-lg object-contain" />
          <span className="text-[10px] uppercase tracking-[0.25em] text-emerald-700/80 font-medium">
            GP Dermatoscope
          </span>
        </div>
        {!isLast && (
          <button
            type="button"
            onClick={finish}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Skip
          </button>
        )}
      </div>

      <div className="flex-1 flex flex-col items-center justify-center text-center max-w-sm mx-auto">
        <div className="w-20 h-20 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center mb-8">
          <Icon className="w-10 h-10 text-emerald-600" />
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-3">{slide.title}</h1>
        <p className="text-muted-foreground leading-relaxed">{slide.body}</p>

        <div className="flex items-center gap-2 mt-10">
          {slides.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === idx ? 'w-6 bg-emerald-600' : 'w-1.5 bg-emerald-200'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="max-w-sm mx-auto w-full">
        <Button
          className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white"
          onClick={() => (isLast ? finish() : setIdx(idx + 1))}
        >
          {isLast ? (
            <>
              Get started
              <Sparkles className="w-4 h-4 ml-2" />
            </>
          ) : (
            <>
              Next
              <ArrowRight className="w-4 h-4 ml-2" />
            </>
          )}
        </Button>
        <Button asChild variant="outline" className="w-full h-11 mt-3">
          <Link to="/gp-derma/register">Register for 6-month free trial</Link>
        </Button>
        <p className="text-[10px] text-center text-muted-foreground mt-4">
          Decision-support only. Not a substitute for specialist evaluation.
        </p>
      </div>
    </div>
  );
};

export default GPDermaOnboarding;
