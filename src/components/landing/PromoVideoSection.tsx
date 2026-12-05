import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, type TargetAndTransition } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { FloatingParticles } from './animations/FloatingParticles';
import { GlowPulse } from './animations/GlowPulse';
import { CountUpNumber } from './animations/CountUpNumber';
import { 
  Pill, Brush, Droplets, Scissors, ArrowRight, 
  RotateCcw, AlertTriangle, ShieldCheck, Scan, 
  Brain, FileText, Skull, CheckCircle2,
  Stethoscope, ClipboardList, Share2,
  User, RefreshCw, Heart, Camera, Zap, Eye
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';

const SCENE_DURATION = 8000;
const TOTAL_SCENES = 7;

const textShadow = '0 2px 20px rgba(0,0,0,0.5)';

const sceneTransition: {
  initial: TargetAndTransition;
  animate: TargetAndTransition;
  exit: TargetAndTransition;
} = {
  initial: { opacity: 0, scale: 0.95, y: 20 },
  animate: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] } },
  exit: { opacity: 0, scale: 1.02, y: -20, transition: { duration: 0.5 } },
};

// Scene 1: Brand Intro with lens flare
const BrandIntroScene = () => (
  <motion.div className="flex flex-col items-center justify-center h-full gap-6 relative" {...sceneTransition}>
    <FloatingParticles count={30} variant="tech" />
    
    {/* Lens flare sweep */}
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <motion.div
        className="absolute top-1/2 -translate-y-1/2 w-[200px] h-[400px]"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.15), rgba(129,140,248,0.2), rgba(255,255,255,0.15), transparent)',
          filter: 'blur(30px)',
        }}
        initial={{ left: '-200px' }}
        animate={{ left: '110%' }}
        transition={{ delay: 0.5, duration: 2, ease: 'easeInOut' }}
      />
    </div>

    <GlowPulse color="primary" intensity="strong">
      <motion.img
        src={MEDIKNO_LOGO_URL}
        alt="Medikno Logo"
        className="w-24 h-24 md:w-32 md:h-32 rounded-3xl"
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ duration: 1.2, type: "spring", bounce: 0.4 }}
      />
    </GlowPulse>
    <motion.h2
      className="text-3xl md:text-6xl font-bold tracking-tight"
      style={{ textShadow }}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.6, duration: 0.8 }}
    >
      <motion.span
        className="text-white"
      >
        MediKno
      </motion.span>
    </motion.h2>
    <motion.p
      className="text-base md:text-2xl font-light tracking-wide"
      style={{ textShadow }}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1, duration: 0.6 }}
    >
      <motion.span
        className="text-emerald-400"
      >
        Know Before You Use
      </motion.span>
    </motion.p>
    <motion.div
      className="flex flex-wrap justify-center gap-2 mt-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 1.5 }}
    >
      {['AI-Powered', 'For Consumers', 'For Clinicians'].map((tag, i) => (
        <motion.span
          key={tag}
          className="px-3 py-1.5 rounded-full text-sm md:text-base border border-white/20 text-white/70 backdrop-blur-sm"
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 1.6 + i * 0.15 }}
          whileHover={{ borderColor: 'rgba(129,140,248,0.5)', color: 'rgba(255,255,255,0.9)' }}
        >
          {tag}
        </motion.span>
      ))}
    </motion.div>

    {/* Cinematic bars */}
    <div className="absolute top-0 left-0 right-0 h-12 bg-gradient-to-b from-black/60 to-transparent pointer-events-none" />
    <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
  </motion.div>
);

// Scene 2: Problem with X-ray reveal
const ProblemScene = () => {
  const dangers = [
    { icon: Skull, label: 'Harmful Chemicals', delay: 0.4 },
    { icon: AlertTriangle, label: 'Drug Interactions', delay: 0.7 },
    { icon: AlertTriangle, label: 'Counterfeits', delay: 1.0 },
  ];

  return (
    <motion.div className="flex flex-col items-center justify-center h-full gap-8 relative" {...sceneTransition}>
      <motion.h2
        className="text-2xl md:text-5xl font-bold text-white text-center leading-tight"
        style={{ textShadow }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        Hidden <span className="text-red-400">Dangers</span> in<br />Your Products
      </motion.h2>

      <div className="flex flex-wrap justify-center gap-6 md:gap-8 mt-4">
        {dangers.map((item, i) => (
          <motion.div
            key={i}
            className="flex flex-col items-center gap-3"
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: item.delay, type: 'spring' }}
          >
            <motion.div
              className="relative w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-red-500/20 border border-red-500/30 flex items-center justify-center overflow-hidden"
              animate={{ 
                boxShadow: [
                  '0 0 0px rgba(239,68,68,0)',
                  '0 0 30px rgba(239,68,68,0.4)',
                  '0 0 0px rgba(239,68,68,0)',
                ],
              }}
              transition={{ delay: item.delay + 0.5, duration: 1.5, repeat: Infinity }}
            >
              {/* X-ray scan line */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-b from-transparent via-red-400/30 to-transparent"
                initial={{ y: '-100%' }}
                animate={{ y: ['- 100%', '200%'] }}
                transition={{ delay: item.delay + 0.3, duration: 1.5, repeat: 2 }}
              />
              <item.icon className="w-7 h-7 md:w-8 md:h-8 text-[#fca5a5] drop-shadow-[0_0_8px_rgba(252,165,165,0.6)] relative z-10" />
            </motion.div>
            <span className="text-sm md:text-base text-white/70 font-medium" style={{ textShadow }}>{item.label}</span>
          </motion.div>
        ))}
      </div>

      {/* Heartbeat urgency line */}
      <motion.div
        className="w-full max-w-md h-12 mt-4 relative overflow-hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
      >
        <svg viewBox="0 0 400 50" className="w-full h-full" preserveAspectRatio="none">
          <motion.path
            d="M0,25 L80,25 L100,5 L120,45 L140,15 L160,35 L180,25 L400,25"
            fill="none"
            stroke="rgba(239,68,68,0.6)"
            strokeWidth="2"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: 1.8, duration: 1.5, ease: 'easeInOut' }}
          />
        </svg>
      </motion.div>

      <motion.div
        className="flex items-center gap-2 mt-2 text-emerald-400"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 3.5 }}
      >
        <ShieldCheck className="w-5 h-5" />
        <span className="text-base md:text-lg font-medium" style={{ textShadow }}>MediKno protects you</span>
      </motion.div>
    </motion.div>
  );
};

// Scene 3: Consumer Features with mock scan
const ConsumerFeaturesScene = () => {
  const features = [
    { name: 'Medicine Safety', icon: Pill, color: 'border-[#a78bfa]/50 bg-[#a78bfa]/20', iconColor: 'text-[#c4b5fd]', delay: 0.3 },
    { name: 'Cosmetic Analysis', icon: Brush, color: 'border-[#60a5fa]/50 bg-[#60a5fa]/20', iconColor: 'text-[#93c5fd]', delay: 0.5 },
    { name: 'Skin Health', icon: Droplets, color: 'border-[#34d399]/50 bg-[#34d399]/20', iconColor: 'text-[#6ee7b7]', delay: 0.7 },
    { name: 'Hair Analysis', icon: Scissors, color: 'border-[#fbbf24]/50 bg-[#fbbf24]/20', iconColor: 'text-[#fcd34d]', delay: 0.9 },
  ];

  return (
    <motion.div className="flex flex-col items-center justify-center h-full gap-6 md:gap-8" {...sceneTransition}>
      <motion.div className="text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <motion.span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-white/80 text-sm mb-4">
          <User className="w-4 h-4" /> For You & Your Family
        </motion.span>
      </motion.div>
      
      <motion.h2
        className="text-2xl md:text-5xl font-bold text-white text-center"
        style={{ textShadow }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        Scan Any Product
      </motion.h2>

      {/* Mock scan progress */}
      <motion.div
        className="relative w-32 h-32 md:w-40 md:h-40 mx-auto"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.3 }}
      >
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="4" />
          <motion.circle
            cx="50" cy="50" r="42" fill="none" stroke="url(#scanGrad)" strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={264}
            initial={{ strokeDashoffset: 264 }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ delay: 0.5, duration: 3, ease: 'easeInOut' }}
          />
          <defs>
            <linearGradient id="scanGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#a78bfa" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.div
            className="text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
          >
            <Scan className="w-8 h-8 md:w-10 md:h-10 mx-auto mb-1 text-[#a78bfa]" />
            <motion.span
              className="text-xs text-white/60 block text-center"
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              Scanning...
            </motion.span>
          </motion.div>
        </div>
      </motion.div>

      {/* Feature cards flip in after scan */}
      <div className="grid grid-cols-2 gap-3 md:gap-4 max-w-lg w-full px-4">
        {features.map((feat) => (
          <motion.div
            key={feat.name}
            className={`flex items-center gap-3 p-3 md:p-4 rounded-xl border backdrop-blur-sm ${feat.color}`}
            initial={{ opacity: 0, rotateY: 90 }}
            animate={{ opacity: 1, rotateY: 0 }}
            transition={{ delay: feat.delay + 2.5, duration: 0.6, type: 'spring' }}
          >
            <feat.icon className={`w-6 h-6 md:w-8 md:h-8 ${feat.iconColor} shrink-0`} />
            <span className="text-sm md:text-base font-semibold text-white" style={{ textShadow }}>{feat.name}</span>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
};

// Scene 4: Clinician Features with DermaSheet mockup
const ClinicianFeaturesScene = () => {
  const typewriterText = 'Priya Sharma, F, 28y';

  return (
    <motion.div className="flex flex-col items-center justify-center h-full gap-6 md:gap-8" {...sceneTransition}>
      <motion.div className="text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <motion.span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-white/80 text-sm mb-4">
          <Stethoscope className="w-4 h-4" /> For Healthcare Providers
        </motion.span>
      </motion.div>
      
      <motion.h2
        className="text-2xl md:text-5xl font-bold text-white text-center"
        style={{ textShadow }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        Clinical-Grade AI
      </motion.h2>

      {/* Mock DermaSheet UI */}
      <motion.div
        className="w-full max-w-lg bg-white/5 border border-white/15 rounded-2xl overflow-hidden backdrop-blur-sm"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        {/* Title bar */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/10 bg-white/5">
          <div className="flex gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-red-400/60" />
            <div className="w-2.5 h-2.5 rounded-full bg-yellow-400/60" />
            <div className="w-2.5 h-2.5 rounded-full bg-green-400/60" />
          </div>
          <span className="text-xs text-white/50 ml-2">DermaSheet — AI Clinical Notes</span>
        </div>

        <div className="p-4 space-y-3">
          {/* Typewriter patient name */}
          <div className="space-y-1">
            <span className="text-[10px] text-white/40 uppercase tracking-wider">Patient</span>
            <div className="h-8 bg-white/5 border border-white/10 rounded-lg flex items-center px-3">
              <motion.span className="text-sm text-white/80 font-mono">
                {typewriterText.split('').map((char, i) => (
                  <motion.span
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.6 + i * 0.06 }}
                  >
                    {char}
                  </motion.span>
                ))}
              </motion.span>
              <motion.span
                className="w-0.5 h-4 bg-[#818cf8] ml-0.5"
                animate={{ opacity: [1, 0] }}
                transition={{ duration: 0.5, repeat: Infinity }}
              />
            </div>
          </div>

          {/* Chart bars drawing in */}
          <div className="space-y-1">
            <span className="text-[10px] text-white/40 uppercase tracking-wider">AI Scores</span>
            <div className="space-y-2">
              {[
                { label: 'Hydration', value: 78, color: '#34d399' },
                { label: 'Elasticity', value: 65, color: '#60a5fa' },
                { label: 'Pigmentation', value: 42, color: '#fbbf24' },
              ].map((bar, i) => (
                <div key={bar.label} className="flex items-center gap-2">
                  <span className="text-[10px] text-white/50 w-16 shrink-0">{bar.label}</span>
                  <div className="flex-1 h-3 bg-white/5 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ backgroundColor: bar.color }}
                      initial={{ width: '0%' }}
                      animate={{ width: `${bar.value}%` }}
                      transition={{ delay: 2.5 + i * 0.3, duration: 1, ease: 'easeOut' }}
                    />
                  </div>
                  <motion.span
                    className="text-[10px] text-white/60 w-8 text-right font-mono"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 3 + i * 0.3 }}
                  >
                    {bar.value}%
                  </motion.span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

// Scene 5: Closed Loop with circular animation
const ClosedLoopScene = () => {
  const nodes = [
    { icon: Scan, label: 'Scan', angle: -90, color: '#34d399' },
    { icon: Brain, label: 'AI', angle: -30, color: '#818cf8' },
    { icon: FileText, label: 'Report', angle: 30, color: '#60a5fa' },
    { icon: Share2, label: 'Share', angle: 90, color: '#fbbf24' },
    { icon: ClipboardList, label: 'Doctor', angle: 150, color: '#93c5fd' },
    { icon: Heart, label: 'Treat', angle: 210, color: '#f472b6' },
  ];

  const radius = 120;

  return (
    <motion.div className="flex flex-col items-center justify-center h-full gap-6" {...sceneTransition}>
      <motion.h2
        className="text-2xl md:text-5xl font-bold text-white text-center"
        style={{ textShadow }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        One Connected <span className="text-primary">Ecosystem</span>
      </motion.h2>
      <motion.p className="text-white/70 text-base md:text-lg text-center" style={{ textShadow }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
        Consumer ↔ Clinician — seamlessly linked
      </motion.p>

      {/* Circular diagram */}
      <div className="relative w-[280px] h-[280px] md:w-[320px] md:h-[320px] mt-4">
        {/* Orbit ring */}
        <motion.div
          className="absolute inset-4 rounded-full border border-white/10"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.8 }}
        />

        {/* Center hub */}
        <motion.div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 md:w-16 md:h-16 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center z-10"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.5, type: 'spring' }}
        >
          <RefreshCw className="w-6 h-6 text-primary" />
        </motion.div>

        {/* Nodes */}
        {nodes.map((node, i) => {
          const rad = (node.angle * Math.PI) / 180;
          const x = Math.cos(rad) * radius;
          const y = Math.sin(rad) * radius;
          return (
            <motion.div
              key={i}
              className="absolute top-1/2 left-1/2 flex flex-col items-center gap-1"
              style={{ transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))` }}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5 + i * 0.2, type: 'spring' }}
            >
              <div
                className="w-10 h-10 md:w-12 md:h-12 rounded-xl flex items-center justify-center border"
                style={{ backgroundColor: `${node.color}20`, borderColor: `${node.color}40` }}
              >
                <node.icon className="w-5 h-5 md:w-6 md:h-6" style={{ color: node.color }} />
              </div>
              <span className="text-[10px] md:text-xs text-white/60 font-medium">{node.label}</span>
            </motion.div>
          );
        })}

        {/* Orbiting dot */}
        <motion.div
          className="absolute top-1/2 left-1/2 w-3 h-3 rounded-full bg-primary shadow-[0_0_12px_rgba(129,140,248,0.8)]"
          animate={{
            x: Array.from({ length: 37 }, (_, i) => Math.cos((i * 10 - 90) * Math.PI / 180) * radius),
            y: Array.from({ length: 37 }, (_, i) => Math.sin((i * 10 - 90) * Math.PI / 180) * radius),
          }}
          transition={{ duration: 6, repeat: Infinity, ease: 'linear', delay: 1.5 }}
          style={{ marginLeft: -6, marginTop: -6 }}
        />
      </div>
    </motion.div>
  );
};

// Scene 6: How It Works with phone mockup
const HowItWorksScene = () => (
  <motion.div className="flex flex-col items-center justify-center h-full gap-6 md:gap-8 relative" {...sceneTransition}>
    <motion.h2
      className="text-2xl md:text-5xl font-bold text-white"
      style={{ textShadow }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      How It Works
    </motion.h2>

    {/* Phone mockup */}
    <motion.div
      className="relative w-[200px] md:w-[240px] h-[380px] md:h-[440px] bg-neutral-900 rounded-[2rem] border-2 border-white/20 overflow-hidden shadow-2xl"
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
    >
      {/* Notch */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-20 h-5 bg-neutral-900 rounded-b-xl z-20" />

      {/* Camera viewfinder */}
      <motion.div
        className="absolute inset-3 top-8 rounded-xl bg-gradient-to-br from-neutral-800 to-neutral-900 flex items-center justify-center overflow-hidden"
      >
        {/* Crosshairs */}
        <motion.div
          className="relative w-24 h-24 md:w-28 md:h-28"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
        >
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[2px] h-6 bg-white/30" />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[2px] h-6 bg-white/30" />
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-6 h-[2px] bg-white/30" />
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-6 h-[2px] bg-white/30" />
          <div className="absolute inset-4 border-2 border-white/20 rounded-lg" />
          
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0.5 }}
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <Camera className="w-8 h-8 text-white/40" />
          </motion.div>
        </motion.div>

        {/* Flash effect */}
        <motion.div
          className="absolute inset-0 bg-white"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.8, 0] }}
          transition={{ delay: 2.5, duration: 0.3 }}
        />

        {/* Report sliding up */}
        <motion.div
          className="absolute inset-3 bg-gradient-to-b from-neutral-900/95 to-neutral-800/95 backdrop-blur rounded-lg p-3 flex flex-col gap-2"
          initial={{ y: '120%' }}
          animate={{ y: '0%' }}
          transition={{ delay: 3, duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
        >
          <div className="flex items-center gap-2 mb-1">
            <div className="w-5 h-5 rounded-full bg-scoring-excellent/20 flex items-center justify-center">
              <CheckCircle2 className="w-3 h-3 text-scoring-excellent" />
            </div>
            <span className="text-[10px] text-white/80 font-semibold">Analysis Complete</span>
          </div>
          {['Safety Score: 92%', 'No harmful ingredients', 'Suitable for your skin'].map((line, i) => (
            <motion.div
              key={i}
              className="flex items-center gap-2"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 3.5 + i * 0.2 }}
            >
              <CheckCircle2 className="w-3 h-3 text-scoring-excellent shrink-0" />
              <span className="text-[9px] md:text-[10px] text-white/70">{line}</span>
            </motion.div>
          ))}
        </motion.div>
      </motion.div>
    </motion.div>

    <motion.div
      className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-6 py-3"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 4.5 }}
    >
      <span className="text-2xl md:text-3xl font-bold text-primary">
        <CountUpNumber value={30} prefix="<" suffix="s" />
      </span>
      <span className="text-white/60 text-sm md:text-base">Complete Analysis</span>
    </motion.div>
  </motion.div>
);

// Scene 7: Trust & CTA with trust badges
const TrustScene = ({ onCTA, onClinicCTA }: { onCTA: () => void; onClinicCTA: () => void }) => {
  const trustBadges = [
    { icon: ShieldCheck, label: 'HIPAA Compliant' },
    { icon: Eye, label: 'Clinically Validated' },
    { icon: Zap, label: 'Real-Time Analysis' },
  ];

  return (
    <motion.div className="flex flex-col items-center justify-center h-full gap-6 md:gap-8" {...sceneTransition}>
      <motion.h2
        className="text-2xl md:text-5xl font-bold text-white text-center"
        style={{ textShadow }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        Trusted by <span className="text-[#6ee7b7] drop-shadow-[0_0_10px_rgba(110,231,183,0.5)]">Everyone</span>
      </motion.h2>

      {/* Animated trust badges */}
      <div className="flex flex-wrap justify-center gap-4 mt-2">
        {trustBadges.map((badge, i) => (
          <motion.div
            key={badge.label}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 backdrop-blur-sm"
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.3 + i * 0.2, type: 'spring' }}
          >
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ delay: 1 + i * 0.3, duration: 0.5 }}
            >
              <badge.icon className="w-5 h-5 text-[#6ee7b7]" />
            </motion.div>
            <span className="text-sm text-white/80 font-medium">{badge.label}</span>
          </motion.div>
        ))}
      </div>

      {/* Dual stat rows */}
      <div className="flex flex-col md:flex-row gap-6 md:gap-12 mt-4 w-full max-w-2xl px-4">
        <div className="flex-1">
          <motion.div className="flex items-center gap-2 mb-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
            <User className="w-4 h-4 text-[#6ee7b7]" />
            <span className="text-sm text-[#6ee7b7] font-medium">Consumer</span>
          </motion.div>
          <div className="flex gap-6">
            {[
              { value: 100, suffix: 'K+', label: 'Scans Done' },
              { value: 50, suffix: '+', label: 'AI Models' },
            ].map((stat, i) => (
              <motion.div key={stat.label} className="flex flex-col" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 + i * 0.2 }}>
                <span className="text-2xl md:text-4xl font-bold text-white"><CountUpNumber value={stat.value} suffix={stat.suffix} decimals={0} /></span>
                <span className="text-white/50 text-xs md:text-sm">{stat.label}</span>
              </motion.div>
            ))}
          </div>
        </div>
        <div className="flex-1">
          <motion.div className="flex items-center gap-2 mb-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}>
            <Stethoscope className="w-4 h-4 text-[#93c5fd]" />
            <span className="text-sm text-[#93c5fd] font-medium">Clinician</span>
          </motion.div>
          <div className="flex gap-6">
            {[
              { value: 50, suffix: '+', label: 'Clinics' },
              { value: 1, suffix: '', label: 'AI DermaSheet', display: 'AI' },
            ].map((stat, i) => (
              <motion.div key={stat.label} className="flex flex-col" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4 + i * 0.2 }}>
                <span className="text-2xl md:text-4xl font-bold text-white">
                  {stat.display || <CountUpNumber value={stat.value} suffix={stat.suffix} decimals={0} />}
                </span>
                <span className="text-white/50 text-xs md:text-sm">{stat.label}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <motion.div
        className="flex flex-col sm:flex-row gap-3"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2 }}
      >
        <Button
          size="lg"
          onClick={onCTA}
          className="bg-[#10b981] hover:bg-[#059669] text-white font-semibold px-6 md:px-8 py-5 md:py-6 text-base md:text-lg rounded-xl shadow-lg shadow-emerald-500/25 hover:shadow-2xl transition-all group"
        >
          Start Free Analysis
          <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
        </Button>
        <Button
          size="lg"
          variant="outline"
          onClick={onClinicCTA}
          className="bg-white/20 border-white/50 text-white font-semibold hover:bg-white/30 px-6 md:px-8 py-5 md:py-6 text-base md:text-lg rounded-xl backdrop-blur-sm"
        >
          <Stethoscope className="mr-2 h-5 w-5" />
          Schedule Clinic Demo
        </Button>
      </motion.div>
    </motion.div>
  );
};

import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

interface PromoVideoSectionProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PromoVideoSection = ({ isOpen, onClose }: PromoVideoSectionProps) => {
  const navigate = useNavigate();
  const [currentScene, setCurrentScene] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentScene(0);
      setProgress(0);
      setIsComplete(false);
      setIsPaused(false);
    }
  }, [isOpen]);

  const advanceScene = useCallback(() => {
    if (currentScene < TOTAL_SCENES - 1) {
      setCurrentScene((prev) => prev + 1);
      setProgress(0);
    } else {
      setIsComplete(true);
    }
  }, [currentScene]);

  useEffect(() => {
    if (isPaused || isComplete || !isOpen) return;

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        const next = prev + (100 / (SCENE_DURATION / 50));
        if (next >= 100) {
          advanceScene();
          return 0;
        }
        return next;
      });
    }, 50);

    return () => clearInterval(progressInterval);
  }, [isPaused, isComplete, isOpen, advanceScene]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        if (currentScene < TOTAL_SCENES - 1) {
          setCurrentScene(prev => prev + 1);
          setProgress(0);
          setIsComplete(false);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentScene > 0) {
          setCurrentScene(prev => prev - 1);
          setProgress(0);
          setIsComplete(false);
        }
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, currentScene, onClose]);

  const jumpToScene = (index: number) => {
    setCurrentScene(index);
    setProgress(0);
    setIsComplete(false);
  };

  const replay = () => {
    setCurrentScene(0);
    setProgress(0);
    setIsComplete(false);
  };

  const scenes = [
    <BrandIntroScene key="brand" />,
    <ProblemScene key="problem" />,
    <ConsumerFeaturesScene key="consumer" />,
    <ClinicianFeaturesScene key="clinician" />,
    <ClosedLoopScene key="closedloop" />,
    <HowItWorksScene key="howitworks" />,
    <TrustScene key="trust" onCTA={() => { onClose(); navigate('/scan'); }} onClinicCTA={() => { onClose(); navigate('/schedule-demo'); }} />,
  ];

  const sceneLabels = ['Intro', 'Problem', 'Consumer', 'Clinician', 'Ecosystem', 'How', 'Trust'];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        className="max-w-6xl w-[95vw] h-[85vh] p-0 border border-white/10 rounded-2xl bg-gradient-to-br from-neutral-950 via-neutral-900 to-neutral-950 overflow-hidden"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <DialogTitle className="sr-only">MediKno Demo Video</DialogTitle>
        <DialogDescription className="sr-only">Watch the MediKno product demo showcasing AI-powered health analysis features</DialogDescription>

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-50 w-10 h-10 rounded-full bg-white/20 border border-white/40 flex items-center justify-center text-white hover:bg-white/30 transition-colors shadow-lg"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Nav arrows */}
        {currentScene > 0 && (
          <button
            onClick={() => jumpToScene(currentScene - 1)}
            className="absolute left-4 top-1/2 -translate-y-1/2 z-50 w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        {currentScene < TOTAL_SCENES - 1 && !isComplete && (
          <button
            onClick={() => jumpToScene(currentScene + 1)}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-50 w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* Ambient glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-[120px]" />
          <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-accent/5 rounded-full blur-[100px]" />
          <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.4) 0%, transparent 70%)' }} />
        </div>

        {/* Music visualizer bars */}
        <div className="absolute bottom-20 left-6 z-20 flex items-end gap-1 opacity-30 pointer-events-none">
          {Array.from({ length: 5 }).map((_, i) => (
            <motion.div
              key={i}
              className="w-1 bg-primary/60 rounded-full"
              animate={{ height: [8, 16 + Math.random() * 12, 8] }}
              transition={{ duration: 0.8 + Math.random() * 0.4, repeat: Infinity, delay: i * 0.1 }}
            />
          ))}
        </div>

        {/* Scene content */}
        <div className="relative z-10 w-full h-full flex items-center justify-center px-4 md:px-8 py-12 md:py-16">
          <AnimatePresence mode="wait">
            {scenes[currentScene]}
          </AnimatePresence>
        </div>

        {/* Replay overlay */}
        <AnimatePresence>
          {isComplete && (
            <motion.div
              className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.button
                onClick={replay}
                className="flex items-center gap-3 px-6 py-3 rounded-xl bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-colors"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <RotateCcw className="w-5 h-5" />
                <span className="font-medium">Replay</span>
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom controls */}
        <div className="absolute bottom-0 left-0 right-0 z-30 p-4 md:p-6">
          <div className="flex gap-1.5 md:gap-2 mb-3 md:mb-4 max-w-lg mx-auto">
            {Array.from({ length: TOTAL_SCENES }).map((_, i) => (
              <div
                key={i}
                className="flex-1 h-1 rounded-full bg-white/10 cursor-pointer overflow-hidden"
                onClick={() => jumpToScene(i)}
              >
                <motion.div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: i < currentScene ? '100%' : i === currentScene ? `${progress}%` : '0%',
                  }}
                  transition={{ duration: 0.1 }}
                />
              </div>
            ))}
          </div>

          <div className="flex justify-center gap-1 md:gap-2">
            {sceneLabels.map((label, i) => (
              <button
                key={i}
                onClick={() => jumpToScene(i)}
                className={`px-2 py-1 rounded-full text-xs transition-all duration-300 ${
                  i === currentScene ? 'bg-primary text-white' : 'text-white/40 hover:text-white/60'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {isPaused && !isComplete && (
            <motion.p
              className="text-center text-white/30 text-xs mt-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              Paused — move cursor away to resume • Use ← → to navigate
            </motion.p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
