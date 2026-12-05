import React, { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence, PanInfo } from 'framer-motion';
import {
  ArrowRight, ArrowLeft, Stethoscope, Check, ShieldCheck,
  Camera, Bell, MapPin, Utensils, Pill, Leaf, Wind, Calendar, Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { getPortalUrl, isProductionHost } from '@/lib/portalUrls';
import { MediKnoLogo } from './MediknoLogo';

interface OnboardingStep {
  title: string;
  description: string;
  gradient: string;
  features: string[];
  accentColor: string;
}

interface MobileOnboardingProps {
  onComplete: () => void;
  onSkip: () => void;
}

// Lightweight haptic — no-op if plugin missing (e.g. web preview)
const tick = async () => {
  try {
    const mod = await import('@capacitor/haptics');
    await mod.Haptics.selectionStart();
    await mod.Haptics.selectionEnd();
  } catch {
    /* ignore — web or plugin unavailable */
  }
};

const STORAGE_KEY = 'onboarding-last-step';

/* ───────────────── Step mockups ───────────────── */

const WelcomeMockup = () => (
  <div className="relative w-44 h-44 flex items-center justify-center">
    {[0, 1, 2].map((i) => (
      <motion.div
        key={i}
        className="absolute rounded-full border border-white/25"
        initial={{ width: 80, height: 80, opacity: 0.6 }}
        animate={{ width: [80, 200], height: [80, 200], opacity: [0.5, 0] }}
        transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.6, ease: 'easeOut' }}
      />
    ))}
    <motion.div
      animate={{ scale: [1, 1.06, 1] }}
      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      className="relative z-10 w-24 h-24 rounded-full bg-white flex items-center justify-center shadow-2xl"
    >
      <MediKnoLogo size="md" animated />
    </motion.div>
  </div>
);

const ScanAnythingMockup = () => {
  const items = [Pill, Utensils, Leaf];
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % items.length), 1200);
    return () => clearInterval(t);
  }, []);
  const Active = items[idx];
  return (
    <div className="relative w-44 h-44">
      <div className="absolute inset-0 rounded-2xl bg-black/40 backdrop-blur border border-white/20 overflow-hidden">
        <div className="absolute inset-4 flex items-center justify-center">
          <motion.div className="w-28 h-28 relative" animate={{ scale: [1, 1.04, 1] }} transition={{ duration: 1.8, repeat: Infinity }}>
            <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-white/85 rounded-tl" />
            <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-white/85 rounded-tr" />
            <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-white/85 rounded-bl" />
            <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-white/85 rounded-br" />
            <motion.div
              className="absolute left-1 right-1 h-0.5 bg-gradient-to-r from-transparent via-white to-transparent"
              animate={{ top: ['10%', '90%', '10%'] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            />
            <AnimatePresence mode="wait">
              <motion.div
                key={idx}
                initial={{ scale: 0.6, opacity: 0, rotate: -10 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                exit={{ scale: 0.6, opacity: 0, rotate: 10 }}
                transition={{ duration: 0.35 }}
                className="absolute inset-0 flex items-center justify-center"
              >
                <Active className="w-12 h-12 text-white" strokeWidth={1.8} />
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

const TrackThreeRingsMockup = () => {
  const rings = [
    { color: '#10b981', label: 'Skin', value: 84 },
    { color: '#f59e0b', label: 'Hair', value: 72 },
    { color: '#22c55e', label: 'Diet', value: 91 },
  ];
  return (
    <div className="relative w-44 h-44 flex items-center justify-center gap-3">
      {rings.map((r, i) => {
        const C = 2 * Math.PI * 22;
        return (
          <motion.div
            key={r.label}
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.15 + i * 0.18 }}
            className="flex flex-col items-center"
          >
            <svg width={60} height={60} className="-rotate-90">
              <circle cx={30} cy={30} r={22} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={5} />
              <motion.circle
                cx={30} cy={30} r={22} fill="none" stroke={r.color} strokeWidth={5}
                strokeLinecap="round" strokeDasharray={C}
                initial={{ strokeDashoffset: C }}
                animate={{ strokeDashoffset: C - (r.value / 100) * C }}
                transition={{ delay: 0.3 + i * 0.18, duration: 1, ease: 'easeOut' }}
              />
            </svg>
            <span className="mt-1 text-[10px] text-white/85 font-semibold">{r.label}</span>
          </motion.div>
        );
      })}
    </div>
  );
};

const CareMockup = () => (
  <div className="relative w-44 h-44">
    <div className="absolute inset-0 rounded-2xl bg-black/40 backdrop-blur border border-white/20 overflow-hidden p-3">
      <div className="rounded-lg bg-white/10 p-2 mb-2 flex items-center gap-2">
        <Calendar className="w-4 h-4 text-white" />
        <div className="flex-1">
          <div className="h-1.5 w-20 rounded-full bg-white/40 mb-1" />
          <div className="h-1 w-14 rounded-full bg-white/20" />
        </div>
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.5, type: 'spring' }}
          className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 border border-emerald-400/40"
        >
          Today
        </motion.span>
      </div>
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          initial={{ x: -10, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.3 + i * 0.15 }}
          className="rounded-lg bg-white/8 p-2 mb-1.5 flex items-center gap-2"
        >
          <Pill className="w-3 h-3 text-white/70" />
          <div className="h-1 flex-1 rounded-full bg-white/20" />
          <Check className="w-3 h-3 text-emerald-400" />
        </motion.div>
      ))}
    </div>
  </div>
);

const PermissionsMockup = () => (
  <div className="relative w-44 h-44">
    <div className="absolute inset-0 rounded-2xl bg-black/40 backdrop-blur border border-white/20 overflow-hidden p-3 flex flex-col gap-2 justify-center">
      {[
        { Icon: Camera, label: 'Camera' },
        { Icon: Bell, label: 'Notifications' },
        { Icon: MapPin, label: 'Location' },
      ].map((p, i) => (
        <motion.div
          key={p.label}
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.2 + i * 0.18 }}
          className="flex items-center gap-2 rounded-lg bg-white/10 px-2.5 py-2"
        >
          <p.Icon className="w-4 h-4 text-white" />
          <span className="text-[11px] text-white/85 font-medium flex-1">{p.label}</span>
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.5 + i * 0.18, type: 'spring' }}
            className="w-4 h-4 rounded-full bg-emerald-500/80 flex items-center justify-center"
          >
            <Check className="w-2.5 h-2.5 text-white" />
          </motion.div>
        </motion.div>
      ))}
    </div>
  </div>
);

const mockups = [WelcomeMockup, ScanAnythingMockup, TrackThreeRingsMockup, CareMockup, PermissionsMockup];

const swipeThreshold = 50;

export const MobileOnboarding = ({ onComplete, onSkip }: MobileOnboardingProps) => {
  const [currentStep, setCurrentStep] = useState(() => {
    try {
      const v = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10);
      return Number.isFinite(v) && v >= 0 && v < 5 ? v : 0;
    } catch { return 0; }
  });
  const [direction, setDirection] = useState(1);
  const navigate = useNavigate();

  const steps: OnboardingStep[] = [
    {
      title: 'Welcome to Medikno',
      description: 'Your AI health companion for skin, hair, diet, medicines and beauty — all in one app.',
      gradient: 'linear-gradient(135deg, #6d28d9 0%, #8b5cf6 50%, #a78bfa 100%)',
      accentColor: '#8b5cf6',
      features: ['Personalized health insights', 'Powered by advanced AI', 'Private and secure'],
    },
    {
      title: 'Scan anything',
      description: 'Medicines, cosmetics, meals, and nutrition labels — instant analysis from your camera.',
      gradient: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 50%, #60a5fa 100%)',
      accentColor: '#3b82f6',
      features: ['Medicines & cosmetics safety', 'Meal & nutrition label scans', 'One-tap from any screen'],
    },
    {
      title: 'Track skin, hair & diet',
      description: 'Daily scores, trends, and AI-driven tips tailored to your skin type and goals.',
      gradient: 'linear-gradient(135deg, #047857 0%, #10b981 50%, #34d399 100%)',
      accentColor: '#10b981',
      features: ['Skin & hair health rings', 'Daily diet adherence', 'Weekly progress summary'],
    },
    {
      title: 'Care, organised',
      description: 'Book doctors, manage prescriptions and reminders, and keep every report in one place.',
      gradient: 'linear-gradient(135deg, #b45309 0%, #f59e0b 50%, #fbbf24 100%)',
      accentColor: '#f59e0b',
      features: ['Book appointments easily', 'Prescription & dose reminders', 'Share reports with your doctor'],
    },
    {
      title: 'Permissions & you\'re in',
      description: 'A couple of quick permissions so Medikno can do its best work for you.',
      gradient: 'linear-gradient(135deg, #1f2937 0%, #374151 50%, #4b5563 100%)',
      accentColor: '#8b5cf6',
      features: [
        'Camera — to scan products, meals & skin',
        'Notifications — gentle reminders, never spam',
        'Location (optional) — weather-aware skin tips',
      ],
    },
  ];

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, String(currentStep)); } catch {}
  }, [currentStep]);

  const nextStep = useCallback(() => {
    void tick();
    if (currentStep < steps.length - 1) {
      setDirection(1);
      setCurrentStep((p) => p + 1);
    } else {
      try { localStorage.removeItem(STORAGE_KEY); } catch {}
      onComplete();
    }
  }, [currentStep, steps.length, onComplete]);

  const prevStep = useCallback(() => {
    if (currentStep > 0) {
      void tick();
      setDirection(-1);
      setCurrentStep((p) => p - 1);
    }
  }, [currentStep]);

  const goToStep = useCallback((index: number) => {
    void tick();
    setDirection(index > currentStep ? 1 : -1);
    setCurrentStep(index);
  }, [currentStep]);

  const handleDragEnd = useCallback((_: any, info: PanInfo) => {
    if (info.offset.x < -swipeThreshold && info.velocity.x < -100) nextStep();
    else if (info.offset.x > swipeThreshold && info.velocity.x > 100) prevStep();
  }, [nextStep, prevStep]);

  const step = steps[currentStep];
  const Mockup = mockups[currentStep];
  const isLastStep = currentStep === steps.length - 1;
  const isPermissionStep = isLastStep;
  // Skip only visible on first 3 steps — permissions must be acknowledged.
  const showSkip = currentStep < 3;

  const slideVariants = {
    enter: (dir: number) => ({ x: dir > 0 ? 300 : -300, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: dir > 0 ? -300 : 300, opacity: 0 }),
  };

  const progressPct = ((currentStep + 1) / steps.length) * 100;

  return (
    <div className="fixed inset-0 z-modal bg-background safe-area-pt safe-area-pb">
      {/* Top progress bar */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-border/40 z-30 safe-area-pt">
        <motion.div
          className="h-full"
          style={{ background: step.accentColor }}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        />
      </div>

      {showSkip && (
        <div className="absolute top-2 right-3 z-20 safe-area-pt">
          <Button
            variant="outline"
            size="sm"
            onClick={onSkip}
            className="h-8 px-3 text-xs bg-white/90 backdrop-blur-sm text-foreground hover:bg-white border-border shadow-sm rounded-full"
          >
            Skip
          </Button>
        </div>
      )}

      <div className="h-full flex flex-col">
        {/* Visual Section */}
        <motion.div
          className="relative overflow-hidden pt-10 flex-shrink-0"
          style={{ background: step.gradient, minHeight: '40vh', height: '46vh' }}
          animate={{ background: step.gradient }}
          transition={{ duration: 0.4 }}
        >
          <div className="absolute inset-0 bg-black/20" />

          <motion.div
            className="absolute inset-0 z-10"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={handleDragEnd}
          />

          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={currentStep}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="relative z-[5] h-full flex flex-col items-center justify-center px-6 pb-3"
            >
              <div className="mb-4">
                <Mockup />
              </div>

              <div className="bg-black/30 backdrop-blur-md rounded-2xl px-5 py-3 mx-2 border border-white/15 text-center max-w-sm">
                <h2 className="text-xl font-bold mb-1 text-white leading-tight">
                  {step.title}
                </h2>
                <p className="text-xs text-white/80 leading-relaxed">
                  {step.description}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>


        {/* Content Section */}
        <div className="flex-1 min-h-0 overflow-y-auto bg-background px-5 pt-4 pb-4 border-t border-border safe-area-pb">

          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ y: 15, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -15, opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <ul className="space-y-2 mb-3">
                {step.features.map((feature, index) => (
                  <motion.li
                    key={feature}
                    initial={{ x: -15, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: index * 0.1, type: 'spring', stiffness: 200 }}
                    className="flex items-start text-foreground"
                  >
                    <motion.div
                      className="w-5 h-5 rounded-full mr-3 mt-0.5 flex-shrink-0 flex items-center justify-center"
                      style={{ backgroundColor: `${step.accentColor}20` }}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.1 + index * 0.1, type: 'spring', bounce: 0.4 }}
                    >
                      <Check className="w-3 h-3" style={{ color: step.accentColor }} />
                    </motion.div>
                    <span className="text-sm text-foreground font-medium leading-snug">{feature}</span>
                  </motion.li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>

          {/* Progress Dots */}
          <div className="flex justify-center space-x-3 mb-3">
            {steps.map((_, index) => (
              <button
                key={index}
                onClick={() => goToStep(index)}
                className="p-1"
                aria-label={`Go to step ${index + 1}`}
              >
                <motion.div
                  className="h-2 rounded-full"
                  animate={{
                    width: index === currentStep ? 32 : 8,
                    backgroundColor: index === currentStep ? step.accentColor : 'rgba(128,128,128,0.3)',
                  }}
                  transition={{ duration: 0.3 }}
                />
              </button>
            ))}
          </div>

          {/* Navigation */}
          <div className="flex justify-between items-center">
            <Button
              variant="ghost"
              onClick={prevStep}
              disabled={currentStep === 0}
              className={`text-muted-foreground hover:text-foreground px-4 py-2 ${currentStep === 0 ? 'invisible' : ''}`}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>

            <motion.div whileTap={{ scale: 0.95 }}>
              <Button
                onClick={nextStep}
                className="relative px-8 py-3 shadow-md font-semibold text-base min-h-[48px] overflow-hidden"
                style={
                  isLastStep
                    ? { background: `linear-gradient(135deg, ${step.accentColor}, ${step.accentColor}cc)` }
                    : undefined
                }
              >
                {isLastStep && (
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                    animate={{ x: ['-100%', '200%'] }}
                    transition={{ duration: 2, repeat: Infinity, repeatDelay: 1 }}
                  />
                )}
                <span className="relative z-10 flex items-center">
                  {isPermissionStep ? 'Allow & continue' : isLastStep ? 'Get Started' : 'Next'}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </span>
              </Button>
            </motion.div>
          </div>

          {/* Healthcare Provider Link */}
          <div className="mt-3 pt-2 border-t border-border text-center">

            <button
              onClick={() => {
                const url = getPortalUrl('dermatoscope', 'login');
                if (isProductionHost() && url.startsWith('http')) window.location.href = url;
                else navigate(url);
              }}
              className="inline-flex items-center gap-2 text-sm text-primary hover:text-primary/80 font-medium transition-colors"
            >
              <Stethoscope className="w-4 h-4" />
              I'm a Healthcare Provider
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
