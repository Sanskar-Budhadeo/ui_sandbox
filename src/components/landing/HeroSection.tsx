import React from 'react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/consumer/hooks/useAuth';
import { ArrowRight, Play, Star, Pill, Brush, Droplets, Scissors } from 'lucide-react';
import { motion, type Variants } from 'framer-motion';
import { FloatingParticles } from './animations/FloatingParticles';
import { GlowPulse } from './animations/GlowPulse';
import { ScanLineEffect } from './animations/ScanLineEffect';
import { PiSparkle, PiCheckCircleFill, PiShieldCheckDuotone, PiLightningDuotone, PiChartLineUpDuotone } from 'react-icons/pi';
import { RiMedicineBottleLine } from 'react-icons/ri';
import { HiFingerPrint } from 'react-icons/hi2';
import { useRegionContent } from '@/contexts/RegionContext';

interface HeroSectionProps {
  onWatchDemo?: () => void;
}

export const HeroSection = ({ onWatchDemo }: HeroSectionProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const content = useRegionContent();

  const handleGetStarted = () => navigate('/scan');
  const handleWatchDemo = () => onWatchDemo?.();

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.1 } }
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
  };

  const analysisTypes = [
    { name: "Medicine", icon: <Pill className="w-5 h-5" /> },
    { name: "Cosmetics", icon: <Brush className="w-5 h-5" /> },
    { name: "Skin", icon: <Droplets className="w-5 h-5" /> },
    { name: "Hair", icon: <Scissors className="w-5 h-5" /> }
  ];

  return (
    <section className="relative py-10 lg:py-16 overflow-hidden bg-[#0a0a0a]">
      {/* Subtle dark backdrop with single emerald accent */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-[#0a0a0a]" />
        <motion.div
          className="absolute inset-0"
          animate={{
            background: [
              'radial-gradient(ellipse 70% 50% at 30% 40%, rgba(5,150,105,0.10) 0%, transparent 70%)',
              'radial-gradient(ellipse 70% 50% at 60% 60%, rgba(5,150,105,0.08) 0%, transparent 70%)',
              'radial-gradient(ellipse 70% 50% at 30% 40%, rgba(5,150,105,0.10) 0%, transparent 70%)',
            ]
          }}
          transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
        />
        <div className="absolute inset-0 opacity-[0.04]" style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)`,
          backgroundSize: '60px 60px'
        }} />
      </div>

      <FloatingParticles count={20} variant="medical" />

      <div className="container mx-auto px-4 relative z-10">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center max-w-7xl mx-auto">
          
          {/* Left Column */}
          <motion.div 
            className="text-center lg:text-left order-2 lg:order-1"
            initial="hidden" 
            animate="visible" 
            variants={containerVariants}
          >
            <motion.div 
              className="inline-flex items-center bg-white/5 backdrop-blur-md border border-white/10 px-4 py-2 rounded-full mb-5"
              variants={itemVariants}
            >
              <div className="flex items-center gap-0.5 mr-3">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                ))}
              </div>
              <span className="text-sm font-medium text-white/90">{content.hero.badge}</span>
              <PiCheckCircleFill className="w-4 h-4 text-emerald-400 ml-2" />
            </motion.div>

            <motion.div variants={itemVariants} className="mb-4">
              <a
                href="#announcement"
                onClick={(e) => e.preventDefault()}
                className="inline-flex items-center gap-2 pl-2.5 pr-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-50 rounded-full text-xs font-semibold leading-snug transition-colors border border-white/10"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
                  <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 0-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" />
                  <path d="M18 14h-8" />
                  <path d="M15 18h-5" />
                  <path d="M10 6h8v4h-8z" />
                </svg>
                <span className="max-w-[260px] sm:max-w-none truncate sm:whitespace-normal">
                  MediKno Secures Pre-Seed Funding from build3 to Advance AI-Powered Dermatology Solutions
                </span>
                <span className="bg-orange-500 text-white rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">PR</span>
              </a>
            </motion.div>

            <motion.div variants={itemVariants} className="mb-5">
              <h1 className="text-4xl lg:text-5xl xl:text-6xl font-bold tracking-tight mb-3 text-white">
                <span className="block">{content.hero.headlineTop}</span>
                <span className="block">
                  {content.hero.headlineMain} <span className="text-emerald-400">{content.hero.headlineAccent}</span>
                </span>
              </h1>
            </motion.div>

            <motion.p 
              className="text-base lg:text-lg text-white/85 mb-6 max-w-xl mx-auto lg:mx-0 leading-relaxed"
              variants={itemVariants}
            >
              {content.hero.subheading}
            </motion.p>

            <motion.div 
              className="flex flex-wrap justify-center lg:justify-start gap-2 mb-7"
              variants={itemVariants}
            >
              {analysisTypes.map((type, index) => (
                <motion.button
                  key={type.name}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5 + index * 0.1 }}
                  whileHover={{ scale: 1.05, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => navigate('/scan')}
                  className="flex items-center gap-2 px-3 py-2 rounded-full border border-white/15 bg-white/5 text-white/90 hover:bg-emerald-500/10 hover:border-emerald-500/40 hover:text-emerald-400 font-medium text-sm transition-all duration-300"
                >
                  {type.icon}
                  <span>{type.name}</span>
                </motion.button>
              ))}
            </motion.div>

            <motion.div 
              className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start mb-6"
              variants={itemVariants}
            >
              <Button 
                size="lg" 
                onClick={handleGetStarted}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-6 text-base rounded-xl shadow-lg shadow-emerald-900/40 transition-all duration-300 group"
              >
                <PiLightningDuotone className="mr-2 h-5 w-5" />
                {content.hero.primaryCta}
                <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
              </Button>
              
              <Button 
                variant="outline" 
                size="lg" 
                onClick={handleWatchDemo}
                className="group relative px-6 py-6 text-base rounded-xl border border-white/20 text-white hover:bg-white/10 hover:border-white/30 bg-transparent overflow-hidden"
              >
                <Play className="mr-2 h-4 w-4 fill-white" />
                Watch Demo
                <span className="ml-2 text-xs text-white/50 font-normal">2 min</span>
              </Button>
            </motion.div>

            <motion.div 
              className="flex flex-wrap justify-center lg:justify-start gap-4 text-sm"
              variants={itemVariants}
            >
              {content.hero.badges.map((badge, index) => (
                <div key={index} className="flex items-center gap-2">
                  <PiCheckCircleFill className="w-4 h-4 text-emerald-400" />
                  <span className="font-medium text-white/70">{badge}</span>
                </div>
              ))}
            </motion.div>
          </motion.div>

          {/* Right Column - Device */}
          <motion.div 
            className="relative order-1 lg:order-2"
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
          >
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <motion.div 
                className="w-[120%] h-[120%] rounded-full bg-emerald-500/10 blur-3xl"
                animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.5, 0.3] }}
                transition={{ duration: 6, repeat: Infinity }}
              />
            </div>

            <GlowPulse color="primary" intensity="strong" className="mx-auto max-w-md lg:max-w-lg">
              <div className="relative">
                <div className="relative rounded-3xl overflow-hidden">
                  <ScanLineEffect color="accent" speed="slow" />
                  <motion.img
                    src="/marketing/images/medikno-device-angle.png"
                    alt="MediKno AI Scanner Device"
                    className="w-full h-auto drop-shadow-2xl"
                    animate={{ y: [0, -8, 0] }}
                    transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                  />
                </div>

                {[
                  { pos: '-left-4 lg:-left-8 top-1/4', icon: <PiChartLineUpDuotone className="w-4 h-4 text-emerald-400" />, label: 'AI', sub: 'Powered', delay: 0.8, x: -20 },
                  { pos: '-right-4 lg:-right-8 top-1/2', icon: <PiLightningDuotone className="w-4 h-4 text-emerald-400" />, label: '<30s', sub: 'Analysis', delay: 1, x: 20 },
                  { pos: '-left-4 lg:-left-8 bottom-1/4', icon: <HiFingerPrint className="w-4 h-4 text-emerald-400" />, label: 'HIPAA', sub: 'Certified', delay: 1.2, x: -20 },
                ].map((card, i) => (
                  <motion.div
                    key={i}
                    className={`absolute ${card.pos} bg-neutral-900/90 backdrop-blur-xl border border-emerald-500/40 rounded-xl p-3 shadow-2xl shadow-emerald-500/10`}
                    initial={{ opacity: 0, x: card.x }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: card.delay }}
                    whileHover={{ scale: 1.05 }}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
                        {card.icon}
                      </div>
                      <div>
                        <div className="text-lg font-bold text-white leading-tight">{card.label}</div>
                        <div className="text-xs text-white/80 leading-tight">{card.sub}</div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </GlowPulse>
          </motion.div>
        </div>

        {/* Feature highlights */}
        <motion.div 
          className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-5xl mx-auto mt-10 lg:mt-14"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 0.8 }}
        >
          {[
            { icon: <PiSparkle className="h-6 w-6" />, title: "AI Safety Analysis", description: "Detect hidden dangers and harmful ingredients instantly" },
            { icon: <PiShieldCheckDuotone className="h-6 w-6" />, title: "Counterfeit Detection", description: "Verify product authenticity with AI-powered analysis" },
            { icon: <RiMedicineBottleLine className="h-6 w-6" />, title: "Drug Interactions", description: "Prevent dangerous combinations in real-time" }
          ].map((feature, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1 + index * 0.15 }}
              whileHover={{ y: -4 }}
              className="group"
            >
              <div className="relative bg-white/[0.04] backdrop-blur-sm border border-white/10 rounded-xl p-5 hover:border-emerald-500/30 hover:bg-white/[0.06] transition-all duration-300">
                <div className="w-11 h-11 rounded-lg bg-emerald-500/15 flex items-center justify-center mb-3 text-emerald-400 group-hover:scale-110 transition-transform">
                  {feature.icon}
                </div>
                <h3 className="text-base font-semibold text-white mb-1 group-hover:text-emerald-400 transition-colors">
                  {feature.title}
                </h3>
                <p className="text-sm text-white/70">
                  {feature.description}
                </p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};
