import { motion, useInView } from 'framer-motion';
import { useRef, useEffect, useState } from 'react';
import { Building2, Brain, Users, Activity, Shield, Sparkles, Zap, ArrowRight } from 'lucide-react';

const flowMessages = [
  { text: "Providers prescribe with confidence", icon: Building2 },
  { text: "AI analyzes with precision", icon: Brain },
  { text: "Consumers verify with clarity", icon: Users },
  { text: "Feedback improves outcomes", icon: Activity }
];

// Animated dot that travels between two points
const FlowDot = ({ startX, startY, endX, endY, delay, color, size = 6 }: {
  startX: number; startY: number; endX: number; endY: number;
  delay: number; color: string; size?: number;
}) => (
  <motion.div
    className="absolute rounded-full z-20 pointer-events-none"
    style={{
      width: size,
      height: size,
      background: color,
      boxShadow: `0 0 12px ${color}, 0 0 24px ${color}`,
      left: startX,
      top: startY,
    }}
    animate={{
      left: [startX, endX],
      top: [startY, endY],
      opacity: [0, 1, 1, 0],
      scale: [0.5, 1.2, 1, 0.5],
    }}
    transition={{
      duration: 2.5,
      repeat: Infinity,
      ease: "easeInOut",
      delay,
    }}
  />
);


export const EcosystemDiagram = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: "-100px" });
  const [activeFlow, setActiveFlow] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    const interval = setInterval(() => {
      setActiveFlow(prev => (prev + 1) % 4);
    }, 2500);
    return () => clearInterval(interval);
  }, [isInView]);

  return (
    <section
      ref={sectionRef}
      className="relative py-20 md:py-28 overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, hsl(220 20% 6%) 0%, hsl(220 25% 10%) 50%, hsl(220 20% 6%) 100%)',
      }}
    >
      {/* Animated mesh grid overlay */}
      <div className="absolute inset-0 opacity-[0.06]" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 30h60M30 0v60' stroke='%2388aaff' stroke-width='0.5' fill='none'/%3E%3C/svg%3E")`,
        backgroundSize: '60px 60px',
      }} />

      {/* Radial glow behind center */}
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(16,185,129,0.15) 0%, transparent 70%)',
        }}
        animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
        transition={{ duration: 6, repeat: Infinity }}
      />

      <div className="container mx-auto px-4 relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <div className="inline-flex items-center bg-emerald-500/10 text-emerald-400 px-4 py-2 rounded-full text-body-sm font-medium mb-4 border border-emerald-500/25">
            <Activity className="w-4 h-4 mr-2" />
            Connected Health Ecosystem
          </div>
          <h2 className="text-display-sm md:text-display-md text-white mb-4">
            The <span className="text-emerald-400">MediKno</span> Ecosystem
          </h2>
          <p className="text-body-md text-white/70 max-w-2xl mx-auto">
            A closed-loop system connecting healthcare providers and consumers through AI-powered analysis
          </p>
        </motion.div>

        {/* Horizontal Card Layout with Glowing Beams */}
        <div className="relative max-w-5xl mx-auto">
          {/* Connection beams (desktop) */}
          <div className="hidden md:block absolute inset-0 top-1/2 -translate-y-1/2 pointer-events-none">
            {/* Provider → AI beam */}
            <motion.div
              className="absolute h-[3px] rounded-full"
              style={{
                left: '22%',
                right: '55%',
                top: '50%',
                background: 'linear-gradient(90deg, rgba(16,185,129,0.4), rgba(16,185,129,0.8))',
                boxShadow: '0 0 15px rgba(16,185,129,0.4), 0 0 30px rgba(16,185,129,0.2)',
              }}
              initial={{ scaleX: 0, opacity: 0 }}
              animate={isInView ? { scaleX: 1, opacity: 1 } : {}}
              transition={{ duration: 1, delay: 0.8, ease: 'easeOut' }}
            />
            {/* AI → Consumer beam */}
            <motion.div
              className="absolute h-[3px] rounded-full"
              style={{
                left: '55%',
                right: '22%',
                top: '50%',
                background: 'linear-gradient(90deg, rgba(16,185,129,0.8), rgba(16,185,129,0.4))',
                boxShadow: '0 0 15px rgba(16,185,129,0.4), 0 0 30px rgba(16,185,129,0.2)',
              }}
              initial={{ scaleX: 0, opacity: 0 }}
              animate={isInView ? { scaleX: 1, opacity: 1 } : {}}
              transition={{ duration: 1, delay: 1.2, ease: 'easeOut' }}
            />
          </div>

          {/* Traveling data dots */}
          {isInView && (
            <>
              {/* Provider → AI dots */}
              <FlowDot startX={200} startY={200} endX={450} endY={200} delay={0} color="#10b981" />
              <FlowDot startX={200} startY={200} endX={450} endY={200} delay={1.2} color="#10b981" />
              {/* AI → Consumer dots */}
              <FlowDot startX={500} startY={200} endX={750} endY={200} delay={0.6} color="#10b981" />
              <FlowDot startX={500} startY={200} endX={750} endY={200} delay={1.8} color="#10b981" />
            </>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-10 relative z-10">
            {/* Provider Card */}
            <motion.div
              initial={{ opacity: 0, x: -60, filter: 'blur(12px)' }}
              animate={isInView ? { opacity: 1, x: 0, filter: 'blur(0px)' } : {}}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative group"
            >
              {/* Outer glow */}
              <motion.div
                className="absolute -inset-1 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.3), transparent)' }}
              />
              <div className="relative bg-white/[0.04] backdrop-blur-xl border border-white/10 rounded-2xl p-8 hover:border-white/20 transition-all duration-500">
                {/* Gradient icon container */}
                <motion.div
                  className="relative w-20 h-20 rounded-2xl mx-auto mb-6 flex items-center justify-center"
                  style={{
                    background: 'linear-gradient(135deg, #10b981, rgba(16,185,129,0.7))',
                    boxShadow: '0 0 30px rgba(16,185,129,0.3), inset 0 1px 0 rgba(255,255,255,0.2)',
                  }}
                  animate={activeFlow === 0 ? {
                    scale: [1, 1.12, 1],
                    boxShadow: [
                      '0 0 30px rgba(16,185,129,0.3)',
                      '0 0 60px rgba(16,185,129,0.6)',
                      '0 0 30px rgba(16,185,129,0.3)',
                    ]
                  } : {}}
                  transition={{ duration: 0.8 }}
                >
                  <Building2 className="w-10 h-10 text-white" />
                  <motion.div
                    className="absolute -bottom-1 -right-1 w-7 h-7 bg-emerald-500 rounded-full flex items-center justify-center shadow-lg border-2 border-white/20"
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    <Shield className="w-3.5 h-3.5 text-white" />
                  </motion.div>
                </motion.div>

                <h3 className="text-heading-md text-white text-center mb-2">Healthcare Providers</h3>
                <p className="text-body-sm text-white/60 text-center mb-4">
                  Clinics, Doctors & Pharmacies
                </p>
                <div className="flex flex-wrap gap-2 justify-center">
                  <span className="text-label-xs bg-white/5 text-white/80 px-3 py-1 rounded-full border border-white/10">
                    EHR Integration
                  </span>
                  <span className="text-label-xs bg-white/5 text-white/80 px-3 py-1 rounded-full border border-white/10">
                    Bulk Analysis
                  </span>
                </div>
              </div>
            </motion.div>

            {/* AI Hub Card */}
            <motion.div
              initial={{ opacity: 0, y: 60, filter: 'blur(12px)' }}
              animate={isInView ? { opacity: 1, y: 0, filter: 'blur(0px)' } : {}}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="relative group"
            >
              {/* Pulsing ring behind card */}
              <motion.div
                className="absolute -inset-3 rounded-3xl"
                style={{
                  background: 'linear-gradient(135deg, rgba(16,185,129,0.2), rgba(16,185,129,0.05), rgba(16,185,129,0.2))',
                  backgroundSize: '200% 200%',
                }}
                animate={{
                  backgroundPosition: ['0% 0%', '100% 100%', '0% 0%'],
                  scale: [1, 1.02, 1],
                }}
                transition={{ duration: 4, repeat: Infinity }}
              />
              {/* Outer rotating border */}
              <motion.div
                className="absolute -inset-[2px] rounded-2xl"
                style={{
                  background: 'conic-gradient(from 0deg, rgba(16,185,129,0.6), transparent, rgba(16,185,129,0.3), transparent, rgba(16,185,129,0.6))',
                }}
                animate={{ rotate: 360 }}
                transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
              />
              <div className="relative bg-white/[0.06] backdrop-blur-xl border border-emerald-500/25 rounded-2xl p-8 hover:border-emerald-500/40 transition-all duration-500">
                {/* Central AI orb */}
                <div className="relative mx-auto mb-6 w-28 h-28">
                  {/* Rotating rings */}
                  <motion.div
                    className="absolute inset-0 rounded-full border-2 border-dashed border-emerald-500/30"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
                  />
                  <motion.div
                    className="absolute -inset-3 rounded-full border border-dashed border-emerald-500/15"
                    animate={{ rotate: -360 }}
                    transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
                  />
                  {/* Pulsing rings */}
                  {[0, 1, 2].map(i => (
                    <motion.div
                      key={i}
                      className="absolute inset-0 rounded-full border border-emerald-500/20"
                      animate={{
                        scale: [1, 1.5 + i * 0.3, 1],
                        opacity: [0.3, 0, 0.3],
                      }}
                      transition={{ duration: 3, repeat: Infinity, delay: i * 1 }}
                    />
                  ))}
                  {/* Central orb */}
                  <motion.div
                    className="absolute inset-2 rounded-full flex items-center justify-center"
                    style={{
                      background: 'linear-gradient(135deg, #10b981, rgba(16,185,129,0.8))',
                      boxShadow: '0 0 40px rgba(16,185,129,0.5), inset 0 2px 0 rgba(255,255,255,0.2)',
                    }}
                    animate={{
                      boxShadow: [
                        '0 0 40px rgba(16,185,129,0.3)',
                        '0 0 80px rgba(16,185,129,0.6)',
                        '0 0 40px rgba(16,185,129,0.3)',
                      ]
                    }}
                    transition={{ duration: 2.5, repeat: Infinity }}
                  >
                    <Brain className="w-12 h-12 text-white" />
                  </motion.div>
                  {/* Orbiting dots */}
                  {[0, 1, 2, 3].map(i => (
                    <motion.div
                      key={i}
                      className="absolute w-2.5 h-2.5 rounded-full"
                      style={{
                        background: '#10b981',
                        boxShadow: '0 0 8px #10b981',
                        top: '50%',
                        left: '50%',
                      }}
                      animate={{
                        x: [0, Math.cos((i * 2 * Math.PI) / 4) * 50, 0],
                        y: [0, Math.sin((i * 2 * Math.PI) / 4) * 50, 0],
                        opacity: [0.4, 1, 0.4],
                      }}
                      transition={{ duration: 3.5, repeat: Infinity, delay: i * 0.8 }}
                    />
                  ))}
                </div>

                <h3 className="text-heading-lg text-emerald-400 text-center mb-2 font-bold">MediKno AI</h3>
                <p className="text-body-sm text-white/60 text-center mb-3">
                  Made in India • Medical-Grade
                </p>
                <div className="flex items-center justify-center gap-2">
                  <motion.div animate={{ rotate: [0, 360] }} transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}>
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                  </motion.div>
                  <span className="text-body-xs text-white/50">Processing 50K+ scans daily</span>
                </div>
              </div>
            </motion.div>

            {/* Consumer Card */}
            <motion.div
              initial={{ opacity: 0, x: 60, filter: 'blur(12px)' }}
              animate={isInView ? { opacity: 1, x: 0, filter: 'blur(0px)' } : {}}
              transition={{ duration: 0.8, delay: 0.6 }}
              className="relative group"
            >
              <motion.div
                className="absolute -inset-1 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.3), transparent)' }}
              />
              <div className="relative bg-white/[0.04] backdrop-blur-xl border border-white/10 rounded-2xl p-8 hover:border-white/20 transition-all duration-500">
                <motion.div
                  className="relative w-20 h-20 rounded-2xl mx-auto mb-6 flex items-center justify-center"
                  style={{
                    background: 'linear-gradient(135deg, #10b981, rgba(16,185,129,0.7))',
                    boxShadow: '0 0 30px rgba(16,185,129,0.3), inset 0 1px 0 rgba(255,255,255,0.2)',
                  }}
                  animate={activeFlow === 2 ? {
                    scale: [1, 1.12, 1],
                    boxShadow: [
                      '0 0 30px rgba(16,185,129,0.3)',
                      '0 0 60px rgba(16,185,129,0.6)',
                      '0 0 30px rgba(16,185,129,0.3)',
                    ]
                  } : {}}
                  transition={{ duration: 0.8 }}
                >
                  <Users className="w-10 h-10 text-white" />
                  <motion.div
                    className="absolute -bottom-1 -right-1 w-7 h-7 bg-emerald-600 rounded-full flex items-center justify-center shadow-lg border-2 border-white/20"
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                  >
                    <Zap className="w-3.5 h-3.5 text-white" />
                  </motion.div>
                </motion.div>

                <h3 className="text-heading-md text-white text-center mb-2">Consumers</h3>
                <p className="text-body-sm text-white/60 text-center mb-4">
                  Individuals, Families & Patients
                </p>
                <div className="flex flex-wrap gap-2 justify-center">
                  <span className="text-label-xs bg-white/5 text-white/80 px-3 py-1 rounded-full border border-white/10">
                    Free Analysis
                  </span>
                  <span className="text-label-xs bg-white/5 text-white/80 px-3 py-1 rounded-full border border-white/10">
                    Instant Results
                  </span>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Flow arrows (mobile) */}
          <div className="flex flex-col items-center gap-2 my-4 md:hidden">
            <ArrowRight className="w-5 h-5 text-emerald-400/40 rotate-90" />
          </div>
        </div>

        {/* Animated Message Banner */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 1.5 }}
          className="mt-14 max-w-4xl mx-auto"
        >
          <div
            className="rounded-2xl p-5 border border-white/10"
            style={{
              background: 'linear-gradient(135deg, rgba(16,185,129,0.08), rgba(16,185,129,0.02))',
            }}
          >
            <div className="flex items-center justify-center gap-3 md:gap-6">
              {flowMessages.map((message, index) => {
                const Icon = message.icon;
                const isActive = activeFlow === index;
                return (
                  <motion.div
                    key={index}
                    className={`flex items-center gap-2 px-3 md:px-5 py-2.5 rounded-xl transition-all duration-300 ${
                      isActive
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                        : 'text-white/40'
                    }`}
                    animate={{
                      scale: isActive ? 1.05 : 1,
                      y: isActive ? -3 : 0,
                    }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  >
                    <motion.div
                      animate={isActive ? { rotate: [0, 10, -10, 0] } : {}}
                      transition={{ duration: 0.5 }}
                    >
                      <Icon className="w-4 h-4" />
                    </motion.div>
                    <span className={`text-body-sm font-medium hidden sm:inline ${
                      isActive ? '' : 'hidden lg:inline'
                    }`}>
                      {message.text}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
