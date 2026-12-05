import React, { useState } from 'react';
import { motion, AnimatePresence, PanInfo } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { CountUpNumber } from './animations/CountUpNumber';
import { 
  Pill, Brush, Droplets, Scissors, ArrowRight,
  AlertTriangle, ShieldCheck, Scan, Brain, FileText,
  Skull, CheckCircle2, Stethoscope, ClipboardList,
  BarChart3, Share2, User, RefreshCw, Heart, Activity
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';

const textShadow = '0 2px 12px rgba(0,0,0,0.6)';

const mobileTransition = {
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  exit: { opacity: 0, y: -20, transition: { duration: 0.3 } },
};

// Scene 1: Brand Intro
const MobileBrandIntro = () => (
  <motion.div className="flex flex-col items-center justify-center h-full gap-5 px-6" {...mobileTransition}>
    <motion.img
      src={MEDIKNO_LOGO_URL}
      alt="Medikno Logo"
      className="w-20 h-20 rounded-2xl"
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      transition={{ duration: 0.6, type: "spring" }}
    />
    <h2 className="text-3xl font-bold text-white" style={{ textShadow }}>
      Medi<span className="text-[#60a5fa] drop-shadow-[0_0_12px_rgba(96,165,250,0.6)]">Kno</span>
    </h2>
    <p className="text-base text-white/80" style={{ textShadow }}>Know Before You Use</p>
    <div className="flex flex-wrap justify-center gap-2 mt-2">
      {['AI-Powered', 'Consumers', 'Clinicians'].map((tag) => (
        <span key={tag} className="px-3 py-1 rounded-full text-xs border border-white/20 text-white/70">{tag}</span>
      ))}
    </div>
  </motion.div>
);

// Scene 2: Problem
const MobileProblem = () => (
  <motion.div className="flex flex-col items-center justify-center h-full gap-5 px-6" {...mobileTransition}>
    <h2 className="text-2xl font-bold text-white text-center" style={{ textShadow }}>
      Hidden <span className="text-red-400">Dangers</span> in Your Products
    </h2>
    <div className="flex gap-4">
      {[
        { icon: Skull, label: 'Chemicals' },
        { icon: AlertTriangle, label: 'Interactions' },
        { icon: AlertTriangle, label: 'Counterfeits' },
      ].map((item, i) => (
        <motion.div key={i} className="flex flex-col items-center gap-2" initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 + i * 0.2 }}>
          <div className="w-12 h-12 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center">
            <item.icon className="w-5 h-5 text-[#fca5a5] drop-shadow-[0_0_6px_rgba(252,165,165,0.5)]" />
          </div>
          <span className="text-xs text-white/70">{item.label}</span>
        </motion.div>
      ))}
    </div>
    <div className="flex items-center gap-2 text-emerald-400 mt-2">
      <ShieldCheck className="w-4 h-4" />
      <span className="text-sm font-medium">MediKno protects you</span>
    </div>
  </motion.div>
);

// Scene 3: Consumer Features
const MobileConsumerFeatures = () => (
  <motion.div className="flex flex-col items-center justify-center h-full gap-4 px-6" {...mobileTransition}>
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white/80 text-xs">
      <User className="w-3 h-3" /> For You & Your Family
    </span>
    <h2 className="text-2xl font-bold text-white text-center" style={{ textShadow }}>Scan Any Product</h2>
    <p className="text-sm text-white/70 text-center" style={{ textShadow }}>Instant AI safety reports in under 30s</p>
    <div className="grid grid-cols-2 gap-3 w-full mt-2">
      {[
        { name: 'Medicine', icon: Pill, color: 'border-[#a78bfa]/50 bg-[#a78bfa]/20', iconColor: 'text-[#c4b5fd]' },
        { name: 'Cosmetic', icon: Brush, color: 'border-[#60a5fa]/50 bg-[#60a5fa]/20', iconColor: 'text-[#93c5fd]' },
        { name: 'Skin', icon: Droplets, color: 'border-[#34d399]/50 bg-[#34d399]/20', iconColor: 'text-[#6ee7b7]' },
        { name: 'Hair', icon: Scissors, color: 'border-[#fbbf24]/50 bg-[#fbbf24]/20', iconColor: 'text-[#fcd34d]' },
      ].map((feat, i) => (
        <motion.div key={feat.name} className={`flex flex-col items-center gap-2 p-4 rounded-xl border ${feat.color}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.1 }}>
          <feat.icon className={`w-7 h-7 ${feat.iconColor}`} />
          <span className="text-sm font-semibold text-white">{feat.name}</span>
        </motion.div>
      ))}
    </div>
  </motion.div>
);

// Scene 4: Clinician Features
const MobileClinicianFeatures = () => (
  <motion.div className="flex flex-col items-center justify-center h-full gap-4 px-6" {...mobileTransition}>
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white/80 text-xs">
      <Stethoscope className="w-3 h-3" /> For Healthcare Providers
    </span>
    <h2 className="text-2xl font-bold text-white text-center" style={{ textShadow }}>Clinical-Grade AI</h2>
    <p className="text-sm text-white/70 text-center" style={{ textShadow }}>Seamless workflow integration</p>
    <div className="grid grid-cols-2 gap-3 w-full mt-2">
      {[
        { name: 'AI DermaSheet', icon: ClipboardList },
        { name: 'Prescriptions', icon: FileText },
        { name: 'Procedures', icon: Activity },
        { name: 'Analytics', icon: BarChart3 },
      ].map((feat, i) => (
        <motion.div key={feat.name} className="flex flex-col items-center gap-2 p-4 rounded-xl border border-white/20 bg-white/5" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.1 }}>
          <div className="w-10 h-10 rounded-lg bg-[#60a5fa]/25 border border-[#60a5fa]/40 flex items-center justify-center">
            <feat.icon className="w-5 h-5 text-[#93c5fd]" />
          </div>
          <span className="text-xs font-semibold text-white">{feat.name}</span>
        </motion.div>
      ))}
    </div>
  </motion.div>
);

// Scene 5: Closed Loop (vertical timeline)
const MobileClosedLoop = () => {
  const steps = [
    { icon: Scan, label: 'Consumer scans', side: 'consumer' },
    { icon: Brain, label: 'AI Analysis', side: 'ai' },
    { icon: Share2, label: 'Shared with Doctor', side: 'bridge' },
    { icon: ClipboardList, label: 'DermaSheet review', side: 'clinician' },
    { icon: Heart, label: 'Treatment prescribed', side: 'clinician' },
    { icon: RefreshCw, label: 'Patient follows up', side: 'consumer' },
  ];

  return (
    <motion.div className="flex flex-col items-center justify-center h-full gap-4 px-6" {...mobileTransition}>
      <h2 className="text-2xl font-bold text-white text-center" style={{ textShadow }}>
        Connected <span className="text-primary">Ecosystem</span>
      </h2>
      <div className="flex justify-between w-full mb-1">
        <span className="flex items-center gap-1 text-xs text-[#6ee7b7]"><User className="w-3 h-3" />Consumer</span>
        <span className="flex items-center gap-1 text-xs text-[#93c5fd]"><Stethoscope className="w-3 h-3" />Clinician</span>
      </div>
      <div className="flex flex-col items-center gap-0 w-full">
        {steps.map((step, i) => (
          <React.Fragment key={i}>
            <motion.div
              className={`flex items-center gap-2.5 w-full p-2.5 rounded-lg border ${
                step.side === 'consumer' ? 'bg-[#34d399]/15 border-[#34d399]/30' :
                step.side === 'clinician' ? 'bg-[#60a5fa]/15 border-[#60a5fa]/30' :
                step.side === 'bridge' ? 'bg-[#fbbf24]/15 border-[#fbbf24]/30' :
                'bg-white/5 border-white/15'
              }`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.15 }}
            >
              <div className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${
                step.side === 'consumer' ? 'bg-[#34d399]/25' :
                step.side === 'clinician' ? 'bg-[#60a5fa]/25' :
                'bg-[#fbbf24]/25'
              }`}>
                <step.icon className={`w-3.5 h-3.5 ${
                  step.side === 'consumer' ? 'text-[#6ee7b7]' :
                  step.side === 'clinician' ? 'text-[#93c5fd]' :
                  'text-[#fcd34d]'
                }`} />
              </div>
              <span className="text-xs text-white/80 font-medium">{step.label}</span>
            </motion.div>
            {i < steps.length - 1 && <div className="w-0.5 h-2 bg-white/15" />}
          </React.Fragment>
        ))}
      </div>
      <motion.div className="flex items-center gap-1.5 text-[#93c5fd] mt-1" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }}>
        <RefreshCw className="w-3.5 h-3.5" />
        <span className="text-xs font-medium">Continuous care loop</span>
      </motion.div>
    </motion.div>
  );
};

// Scene 6: How It Works
const MobileHowItWorks = () => (
  <motion.div className="flex flex-col items-center justify-center h-full gap-5 px-6" {...mobileTransition}>
    <h2 className="text-2xl font-bold text-white" style={{ textShadow }}>How It Works</h2>
    <div className="flex flex-col gap-4 w-full">
      {[
        { icon: Scan, label: 'Scan', sub: 'Take a photo' },
        { icon: Brain, label: 'AI Analysis', sub: 'Deep learning' },
        { icon: FileText, label: 'Report', sub: 'Instant results' },
      ].map((step, i) => (
        <motion.div key={step.label} className="flex items-center gap-3" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.2 }}>
          <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center flex-shrink-0">
            <step.icon className="w-6 h-6 text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]" />
          </div>
          <div>
            <span className="text-base font-semibold text-white block" style={{ textShadow }}>{step.label}</span>
            <span className="text-xs text-white/50">{step.sub}</span>
          </div>
        </motion.div>
      ))}
    </div>
    <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-4 py-2 mt-2">
      <span className="text-xl font-bold text-primary"><CountUpNumber value={30} prefix="<" suffix="s" /></span>
      <span className="text-white/60 text-sm">Analysis</span>
    </div>
  </motion.div>
);

// Scene 7: Trust & CTA
const MobileTrust = ({ onCTA, onClinicCTA }: { onCTA: () => void; onClinicCTA: () => void }) => (
  <motion.div className="flex flex-col items-center justify-center h-full gap-5 px-6" {...mobileTransition}>
    <h2 className="text-2xl font-bold text-white text-center" style={{ textShadow }}>
      Trusted by <span className="text-[#6ee7b7] drop-shadow-[0_0_10px_rgba(110,231,183,0.5)]">Everyone</span>
    </h2>

    <div className="grid grid-cols-2 gap-4 w-full">
      <div>
        <div className="flex items-center gap-1.5 mb-2"><User className="w-3 h-3 text-[#6ee7b7]" /><span className="text-xs text-[#6ee7b7] font-medium">Consumer</span></div>
        <div className="text-2xl font-bold text-white"><CountUpNumber value={100} suffix="K+" /></div>
        <div className="text-xs text-white/50">Scans Done</div>
        <div className="text-xl font-bold text-white mt-2"><CountUpNumber value={50} suffix="+" decimals={0} /></div>
        <div className="text-xs text-white/50">AI Models</div>
      </div>
      <div>
        <div className="flex items-center gap-1.5 mb-2"><Stethoscope className="w-3 h-3 text-[#93c5fd]" /><span className="text-xs text-[#93c5fd] font-medium">Clinician</span></div>
        <div className="text-2xl font-bold text-white"><CountUpNumber value={50} suffix="+" /></div>
        <div className="text-xs text-white/50">Clinics</div>
        <div className="text-xl font-bold text-white mt-2">AI</div>
        <div className="text-xs text-white/50">DermaSheet</div>
      </div>
    </div>

    <div className="flex items-center gap-1.5 text-[#6ee7b7]">
      <CheckCircle2 className="w-4 h-4" />
      <span className="text-xs">HIPAA Compliant & Validated</span>
    </div>

    <div className="flex flex-col gap-2 w-full">
      <Button size="lg" onClick={onCTA} className="w-full bg-[#10b981] hover:bg-[#059669] text-white font-semibold py-5 rounded-xl shadow-lg shadow-emerald-500/25 group">
        Start Free Analysis <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
      </Button>
      <Button size="lg" variant="outline" onClick={onClinicCTA} className="w-full bg-white/20 border-white/50 text-white font-semibold hover:bg-white/30 py-5 rounded-xl backdrop-blur-sm">
        <Stethoscope className="mr-2 h-4 w-4" /> Schedule Clinic Demo
      </Button>
    </div>
  </motion.div>
);

import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { X } from 'lucide-react';

interface MobilePromoSectionProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobilePromoSection = ({ isOpen, onClose }: MobilePromoSectionProps) => {
  const navigate = useNavigate();
  const [currentScene, setCurrentScene] = useState(0);
  const TOTAL = 7;

  // Reset on open
  React.useEffect(() => {
    if (isOpen) {
      setCurrentScene(0);
    }
  }, [isOpen]);

  const handleDragEnd = (_: any, info: PanInfo) => {
    const threshold = 50;
    if (info.offset.x < -threshold && currentScene < TOTAL - 1) {
      setCurrentScene(prev => prev + 1);
    } else if (info.offset.x > threshold && currentScene > 0) {
      setCurrentScene(prev => prev - 1);
    }
  };

  const scenes = [
    <MobileBrandIntro key="brand" />,
    <MobileProblem key="problem" />,
    <MobileConsumerFeatures key="consumer" />,
    <MobileClinicianFeatures key="clinician" />,
    <MobileClosedLoop key="loop" />,
    <MobileHowItWorks key="how" />,
    <MobileTrust key="trust" onCTA={() => { onClose(); navigate('/scan'); }} onClinicCTA={() => { onClose(); navigate('/schedule-demo'); }} />,
  ];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        className="max-w-full w-[95vw] h-[90vh] p-0 border border-white/10 rounded-xl bg-gradient-to-br from-neutral-950 via-neutral-900 to-neutral-950 overflow-hidden"
      >
        <DialogTitle className="sr-only">MediKno Demo Video</DialogTitle>
        <DialogDescription className="sr-only">Watch the MediKno product demo</DialogDescription>

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-50 w-10 h-10 rounded-full bg-white/20 border border-white/40 flex items-center justify-center text-white hover:bg-white/30 transition-colors shadow-lg"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Ambient */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-48 h-48 bg-primary/8 rounded-full blur-[80px]" />
          <div className="absolute bottom-1/4 right-1/4 w-40 h-40 bg-accent/8 rounded-full blur-[60px]" />
        </div>

        {/* Swipeable content */}
        <motion.div
          className="relative z-10 w-full h-full flex items-center justify-center touch-pan-y"
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.15}
          onDragEnd={handleDragEnd}
        >
          <AnimatePresence mode="wait">
            {scenes[currentScene]}
          </AnimatePresence>
        </motion.div>

        {/* Dot indicators */}
        <div className="absolute bottom-6 left-0 right-0 z-30 flex justify-center gap-2">
          {Array.from({ length: TOTAL }).map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentScene(i)}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === currentScene ? 'bg-primary w-6' : 'bg-white/30 w-2'
              }`}
            />
          ))}
        </div>

        {/* Swipe hint */}
        {currentScene === 0 && (
          <motion.p
            className="absolute bottom-12 left-0 right-0 text-center text-white/30 text-xs z-30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2 }}
          >
            Swipe to explore →
          </motion.p>
        )}
      </DialogContent>
    </Dialog>
  );
};
