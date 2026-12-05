
import { motion, useInView, AnimatePresence } from 'framer-motion';
import { useRef, useState } from 'react';
import { FloatingParticles } from './animations/FloatingParticles';
import { ScanLineEffect } from './animations/ScanLineEffect';
import { GlowPulse } from './animations/GlowPulse';
import { TiltCard } from './animations/TiltCard';
import { PiCameraDuotone, PiCpuDuotone, PiLightningDuotone, PiWifiHighDuotone, PiDeviceMobileDuotone } from 'react-icons/pi';
import { HiFingerPrint } from 'react-icons/hi2';
import mediknoDeviceImage from '@/assets/medikno-device.png';

const deviceFeatures = [
  {
    icon: PiCameraDuotone,
    title: '12MP Medical Camera',
    description: 'High-resolution imaging for precise skin analysis',
  },
  {
    icon: PiDeviceMobileDuotone,
    title: 'Portable Handy Device',
    description: 'Compact ergonomic design for clinic-wide mobility',
  },
  {
    icon: PiCpuDuotone,
    title: 'AI Processing Unit',
    description: 'On-device neural network for instant analysis',
  },
  {
    icon: HiFingerPrint,
    title: 'HIPAA Secure',
    description: 'End-to-end encryption for patient data',
  },
];

const specifications = [
  { label: 'Analysis Time', value: '<30s', icon: PiLightningDuotone, color: '#10b981' },
  { label: 'AI Engine', value: 'Advanced', icon: PiCameraDuotone, color: '#10b981' },
  { label: 'Connectivity', value: 'WiFi 6', icon: PiWifiHighDuotone, color: '#10b981' },
  { label: 'Compliance', value: 'HIPAA', icon: HiFingerPrint, color: '#10b981' },
];

const deviceImages = [
  { src: mediknoDeviceImage, label: 'Overview' },
  { src: mediknoDeviceImage, label: 'Front & Back' },
];

export const DeviceShowcaseSection = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: '-100px' });
  const [activeImage, setActiveImage] = useState(0);

  return (
    <section 
      ref={sectionRef}
      className="relative py-16 lg:py-24 overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, hsl(220 20% 6%) 0%, hsl(220 25% 9%) 50%, hsl(220 20% 6%) 100%)',
      }}
    >
      {/* Background effects */}
      <FloatingParticles count={30} variant="medical" />
      
      {/* Grid overlay */}
      <div className="absolute inset-0 opacity-[0.04]" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 20h40M20 0v40' stroke='%2388aaff' stroke-width='0.5' fill='none'/%3E%3C/svg%3E")`,
        backgroundSize: '40px 40px',
      }} />

      <div className="container mx-auto px-4 relative z-10">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="text-center mb-10 lg:mb-14"
        >
          <motion.span 
            className="inline-block px-4 py-2 rounded-full bg-emerald-500/10 text-emerald-400 text-sm font-semibold mb-4 border border-emerald-500/25"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={isInView ? { opacity: 1, scale: 1 } : {}}
            transition={{ delay: 0.2 }}
          >
            Medical-Grade Hardware
          </motion.span>
          <h2 className="text-display-lg lg:text-display-xl font-bold text-white mb-6">
            The MediKno{' '}
            <span className="text-emerald-400">Dermatology Scanner</span>
          </h2>
          <p className="text-body-lg text-white/60 max-w-3xl mx-auto">
            A revolutionary AI-powered imaging device designed for clinics and dermatology practices. 
            Precision diagnostics meet seamless integration.
          </p>
        </motion.div>

        {/* Main Device Display */}
        <div className="relative max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-[1fr_auto_1fr] gap-8 items-center">
            {/* Left Features */}
            <motion.div 
              className="hidden lg:flex flex-col gap-8"
              initial={{ opacity: 0, x: -50 }}
              animate={isInView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 0.8, delay: 0.3 }}
            >
              {deviceFeatures.slice(0, 2).map((feature, index) => (
                <FeatureCard key={feature.title} feature={feature} index={index} align="right" isInView={isInView} />
              ))}
            </motion.div>

            {/* Device Image with rotating gradient border */}
            <motion.div
              className="relative"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={isInView ? { opacity: 1, scale: 1 } : {}}
              transition={{ duration: 1, delay: 0.2, type: 'spring' }}
            >
              {/* Rotating gradient border */}
              <motion.div
                className="absolute -inset-2 rounded-[2rem] pointer-events-none z-0"
                style={{
                  background: 'conic-gradient(from 0deg, rgba(16,185,129,0.4), transparent 30%, rgba(16,185,129,0.2), transparent 60%, rgba(16,185,129,0.4))',
                }}
                animate={{ rotate: 360 }}
                transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
              />

              <GlowPulse color="primary" intensity="strong" className="mx-auto">
                <TiltCard intensity={6} glare>
                  <div className="relative w-[280px] h-[400px] sm:w-[320px] sm:h-[460px] lg:w-[400px] lg:h-[560px]">
                    {/* Enhanced scan effect overlay */}
                    <div className="absolute inset-0 z-10 rounded-3xl overflow-hidden">
                      <ScanLineEffect color="accent" speed="slow" />
                      {/* Extra bright horizontal scan */}
                      <motion.div
                        className="absolute left-0 right-0 h-[3px]"
                        style={{
                          background: 'linear-gradient(90deg, transparent, rgba(16,185,129,0.8), #10b981, rgba(16,185,129,0.8), transparent)',
                          boxShadow: '0 0 20px rgba(16,185,129,0.6), 0 0 40px rgba(16,185,129,0.3)',
                        }}
                        animate={{
                          top: ['0%', '100%', '0%'],
                          opacity: [0, 1, 0.8, 1, 0],
                        }}
                        transition={{
                          duration: 4,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                      />
                    </div>
                    
                    {/* Device image with crossfade */}
                    <AnimatePresence mode="wait">
                      <motion.img
                        key={activeImage}
                        src={deviceImages[activeImage].src}
                        alt={`MediKno Scanner - ${deviceImages[activeImage].label}`}
                        className="w-full h-full object-contain drop-shadow-2xl relative z-0"
                        loading="lazy"
                        width={768}
                        height={1024}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.05 }}
                        transition={{ duration: 0.4 }}
                      />
                    </AnimatePresence>
                  </div>
                </TiltCard>
              </GlowPulse>
              
              {/* Image selector */}
              <div className="flex justify-center gap-3 mt-6">
                {deviceImages.map((img, index) => (
                  <button
                    key={index}
                    onClick={() => setActiveImage(index)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-300 ${
                      activeImage === index 
                        ? 'bg-emerald-600 text-white shadow-[0_0_15px_rgba(16,185,129,0.4)]' 
                        : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white/70 border border-white/10'
                    }`}
                    aria-label={`View ${img.label}`}
                  >
                    {img.label}
                  </button>
                ))}
              </div>
            </motion.div>

            {/* Right Features */}
            <motion.div 
              className="hidden lg:flex flex-col gap-8"
              initial={{ opacity: 0, x: 50 }}
              animate={isInView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 0.8, delay: 0.3 }}
            >
              {deviceFeatures.slice(2, 4).map((feature, index) => (
                <FeatureCard key={feature.title} feature={feature} index={index + 2} align="left" isInView={isInView} />
              ))}
            </motion.div>
          </div>

          {/* Mobile Features Grid */}
          <div className="grid grid-cols-2 gap-4 mt-12 lg:hidden">
            {deviceFeatures.map((feature, index) => (
              <FeatureCard key={feature.title} feature={feature} index={index} align="center" isInView={isInView} />
            ))}
          </div>
        </div>

        {/* Specifications Bar with category-colored glow */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.6 }}
          className="mt-10 lg:mt-14"
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl mx-auto">
            {specifications.map((spec, index) => (
              <motion.div
                key={spec.label}
                className="relative group"
                initial={{ opacity: 0, y: 20 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ delay: 0.8 + index * 0.1 }}
                whileHover={{ y: -4 }}
              >
                {/* Hover glow */}
                <motion.div
                  className="absolute -inset-[1px] rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                  style={{
                    background: `linear-gradient(135deg, ${spec.color}40, transparent, ${spec.color}20)`,
                  }}
                />
                <div className="relative bg-white/[0.04] border border-white/10 rounded-2xl p-6 text-center group-hover:border-white/20 transition-all duration-300">
                  <spec.icon className="w-8 h-8 mx-auto mb-3" style={{ color: spec.color }} />
                  <div className="text-2xl lg:text-3xl font-bold text-white mb-1">
                    {spec.value}
                  </div>
                  <div className="text-sm text-white/50">
                    {spec.label}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
};

interface FeatureCardProps {
  feature: typeof deviceFeatures[0];
  index: number;
  align: 'left' | 'right' | 'center';
  isInView: boolean;
}

const FeatureCard = ({ feature, index, align, isInView }: FeatureCardProps) => {
  const alignClasses = {
    left: 'text-left',
    right: 'text-right',
    center: 'text-center',
  };

  return (
    <motion.div
      className={`group ${alignClasses[align]}`}
      initial={{ opacity: 0, x: align === 'right' ? -20 : align === 'left' ? 20 : 0, y: align === 'center' ? 20 : 0 }}
      animate={isInView ? { opacity: 1, x: 0, y: 0 } : {}}
      transition={{ delay: 0.5 + index * 0.15, duration: 0.5 }}
      whileHover={{ scale: 1.03 }}
    >
      <div className={`flex items-start gap-4 ${align === 'right' ? 'flex-row-reverse' : ''} ${align === 'center' ? 'flex-col items-center' : ''}`}>
        <motion.div 
          className="flex-shrink-0 w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500/20 transition-colors border border-emerald-500/20 group-hover:border-emerald-500/40 group-hover:shadow-[0_0_15px_rgba(16,185,129,0.2)]"
          whileHover={{ rotate: [0, -5, 5, 0] }}
          transition={{ duration: 0.4 }}
        >
          <feature.icon className="w-6 h-6 text-emerald-400" />
        </motion.div>
        <div>
          <h4 className="font-semibold text-white mb-1 group-hover:text-emerald-400 transition-colors">
            {feature.title}
          </h4>
          <p className="text-sm text-white/50">
            {feature.description}
          </p>
        </div>
      </div>
    </motion.div>
  );
};
