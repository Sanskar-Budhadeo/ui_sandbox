import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Maximize, MapPin, Stethoscope, Smartphone, Wifi, ShieldCheck, Activity, Users } from 'lucide-react';

type Slide = { eyebrow: string; title: string; accent: string; body: string; points?: { icon: React.ElementType; text: string }[]; stat?: string };

const SLIDES: Slide[] = [
  { eyebrow: 'Digi Health Conclave Jharkhand 2026', title: 'Accelerating', accent: 'last-mile dermatology', body: "AI-assisted skin care for every Primary Health Centre and Ayushman Arogya Mandir in Jharkhand." },
  { eyebrow: 'The challenge', title: 'Too few specialists,', accent: 'too far away', body: 'Rural and tribal patients often travel 50–100 km to a district hospital or RIMS Ranchi for a skin consultation.', points: [
    { icon: MapPin, text: 'Long travel for basic diagnosis' },
    { icon: Users, text: 'Large backlog at referral hospitals' },
    { icon: Activity, text: 'Late detection of treatable conditions' },
  ] },
  { eyebrow: 'The MediKno model', title: 'Screen locally,', accent: 'refer smartly', body: 'A CHO or ANM captures a photo on a phone or dermatoscope. MediKno gives an instant triage and routes only complex cases to a specialist.', points: [
    { icon: Smartphone, text: 'GP Derma app for frontline health workers' },
    { icon: Stethoscope, text: 'Dermatoscope & kiosk for CHCs and district hospitals' },
    { icon: Wifi, text: 'Tele-review by dermatologists from anywhere' },
  ] },
  { eyebrow: 'Built for public health', title: 'Secure, compliant,', accent: 'ready to scale', body: 'Designed for government deployment with patient consent and data protection at its core.', points: [
    { icon: ShieldCheck, text: 'DPDP Act aligned, consent-first records' },
    { icon: Activity, text: 'District-level dashboards for programme officers' },
    { icon: Users, text: 'Hindi & regional language support' },
  ] },
  { eyebrow: 'Proposed pilot', title: "Let's start with", accent: 'aspirational districts', body: 'A phased AI tele-dermatology pilot across selected PHCs, with measurable screening, referral and turnaround outcomes.', stat: 'example.com' },
];

const INTERVAL = 9000;

const StallDisplay: React.FC = () => {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setI((p) => (p + 1) % SLIDES.length), INTERVAL);
    return () => clearTimeout(t);
  }, [i, paused]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((p) => (p + 1) % SLIDES.length);
      if (e.key === 'ArrowLeft') setI((p) => (p - 1 + SLIDES.length) % SLIDES.length);
      if (e.key === ' ') setPaused((p) => !p);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  const s = SLIDES[i];
  const full = () => document.documentElement.requestFullscreen?.().catch(() => {});

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0a0a0a] text-white">
      <div className="absolute -top-32 -left-32 h-[32rem] w-[32rem] rounded-full bg-emerald-500/20 blur-3xl animate-pulse" />
      <div className="absolute bottom-0 right-0 h-[26rem] w-[26rem] rounded-full bg-emerald-500/15 blur-2xl animate-pulse" style={{ animationDelay: '1.5s' }} />
      <div className="absolute top-1/2 left-1/2 h-64 w-64 rounded-full bg-emerald-500/10 blur-xl animate-pulse" style={{ animationDelay: '3s' }} />

      <header className="relative z-10 flex items-center justify-between px-6 py-5 md:px-12">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 font-bold text-emerald-400">M</div>
          <span className="text-xl font-semibold tracking-tight">MediKno</span>
        </div>
        <button onClick={full} aria-label="Full screen" className="rounded-full border border-white/15 bg-white/10 p-2 text-white/70 hover:text-white"><Maximize className="h-5 w-5" /></button>
      </header>

      <main className="relative z-10 flex min-h-[calc(100vh-160px)] items-center px-6 md:px-12" onClick={() => setPaused((p) => !p)}>
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.6 }} className="max-w-5xl">
            <p className="mb-6 text-xs uppercase tracking-[0.3em] text-emerald-400 md:text-sm">{s.eyebrow}</p>
            <h1 className="text-4xl font-bold leading-tight md:text-7xl">{s.title}<br /><span className="text-emerald-400">{s.accent}</span></h1>
            <p className="mt-6 max-w-3xl text-lg text-white/60 md:text-2xl">{s.body}</p>
            {s.points && (
              <div className="mt-10 flex flex-wrap gap-3">
                {s.points.map((p, n) => (
                  <motion.div key={p.text} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + n * 0.15 }} className="flex items-center gap-3 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-5 py-3 text-sm md:text-lg">
                    <p.icon className="h-5 w-5 text-emerald-400" />{p.text}
                  </motion.div>
                ))}
              </div>
            )}
            {s.stat && <p className="mt-10 text-2xl font-semibold text-emerald-400 md:text-4xl">{s.stat}</p>}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="relative z-10 flex items-center justify-between px-6 pb-6 md:px-12">
        <div className="flex gap-2">
          {SLIDES.map((_, n) => (
            <button key={n} aria-label={`Slide ${n + 1}`} onClick={() => setI(n)} className={`h-1.5 rounded-full transition-all ${n === i ? 'w-10 bg-emerald-400' : 'w-4 bg-white/25'}`} />
          ))}
        </div>
        <div className="flex items-center gap-2 text-white/50">
          <span className="mr-2 text-xs">{paused ? 'Paused — tap to resume' : 'Auto-playing'}</span>
          <button aria-label="Previous" onClick={() => setI((p) => (p - 1 + SLIDES.length) % SLIDES.length)} className="rounded-full border border-white/15 p-2"><ChevronLeft className="h-4 w-4" /></button>
          <button aria-label="Next" onClick={() => setI((p) => (p + 1) % SLIDES.length)} className="rounded-full border border-white/15 p-2"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </footer>
    </div>
  );
};

export default StallDisplay;
