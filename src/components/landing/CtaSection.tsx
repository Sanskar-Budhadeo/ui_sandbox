import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { FloatingParticles } from "./animations/FloatingParticles";
import { MagneticButton } from "./animations";
import { PiSparkle, PiUserCircleDuotone } from 'react-icons/pi';
import { HiCalendarDays } from 'react-icons/hi2';
import { useRegionContent } from '@/contexts/RegionContext';

export const CtaSection = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: "-100px" });
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();
  const content = useRegionContent();

  return (
    <section ref={sectionRef} className="relative overflow-hidden">
      <div className="relative py-12 lg:py-16 bg-[#0a0a0a] overflow-hidden">
        {/* Background image layer */}
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25"
          style={{ backgroundImage: "url('https://images.unsplash.com/photo-1530026405186-ed1f139313f8?auto=format&fit=crop&w=1920&q=60')" }}
          aria-hidden
        />
        {/* Dark overlay for contrast */}
        <div className="absolute inset-0 bg-[#0a0a0a]/75" aria-hidden />
        <motion.div 
          className="absolute inset-0"
          animate={{
            background: [
              'radial-gradient(ellipse 60% 50% at 20% 30%, rgba(5,150,105,0.12) 0%, transparent 70%)',
              'radial-gradient(ellipse 60% 50% at 80% 70%, rgba(5,150,105,0.10) 0%, transparent 70%)',
              'radial-gradient(ellipse 60% 50% at 50% 40%, rgba(5,150,105,0.12) 0%, transparent 70%)',
            ]
          }}
          transition={{ duration: 15, repeat: Infinity, ease: 'linear' }}
        />
        
        <FloatingParticles count={20} variant="default" className="opacity-20" />

        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-5xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8 }}
              className="text-center mb-10"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 backdrop-blur-sm text-white/90 text-sm font-medium mb-5 border border-white/10">
                <PiSparkle className="w-4 h-4 text-emerald-400" />
                {content.cta.eyebrow}
              </div>
              
              <h2 className="text-3xl lg:text-5xl font-bold text-white mb-5">
                {content.cta.title}{' '}
                <span className="text-emerald-400">{content.cta.titleAccent}</span>
              </h2>
              <p className="text-base lg:text-lg text-white/85 max-w-3xl mx-auto">
                {content.cta.subtitle}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="grid md:grid-cols-2 gap-6 mb-8"
            >
              <motion.div 
                className="bg-white/[0.04] backdrop-blur-sm border border-white/10 rounded-2xl p-6 md:p-8 text-center hover:border-emerald-500/40 hover:bg-white/[0.06] transition-all duration-300 group cursor-pointer"
                whileHover={{ scale: 1.02, y: -4 }}
                onClick={() => navigate('/schedule-demo')}
              >
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 flex items-center justify-center mx-auto mb-4">
                  <HiCalendarDays className="w-7 h-7 text-emerald-400" />
                </div>
                <div className="inline-flex items-center bg-white/10 px-3 py-1 rounded-full text-xs text-white/80 mb-3">
                  For Clinics & Doctors
                </div>
                <h3 className="text-xl font-bold text-white mb-2">I'm a Healthcare Provider</h3>
                <p className="text-white/70 mb-5 text-sm">
                  Transform your practice with AI-powered diagnostics, EHR integration, and clinical workflows.
                </p>
                <MagneticButton intensity={0.2}>
                  <Button 
                    size="lg" 
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all"
                  >
                    {content.cta.providerCta}
                    <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </MagneticButton>
                <p className="text-white/50 text-xs mt-3">{content.cta.providerNote}</p>
              </motion.div>

              <motion.div 
                className="bg-white/[0.04] backdrop-blur-sm border border-white/10 rounded-2xl p-6 md:p-8 text-center hover:border-emerald-500/40 hover:bg-white/[0.06] transition-all duration-300 group cursor-pointer"
                whileHover={{ scale: 1.02, y: -4 }}
                onClick={() => navigate('/scan')}
              >
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 flex items-center justify-center mx-auto mb-4">
                  <PiUserCircleDuotone className="w-7 h-7 text-emerald-400" />
                </div>
                <div className="inline-flex items-center bg-white/10 px-3 py-1 rounded-full text-xs text-white/80 mb-3">
                  For Individuals & Families
                </div>
                <h3 className="text-xl font-bold text-white mb-2">I'm a Consumer</h3>
                <p className="text-white/70 mb-5 text-sm">
                  Scan products, check ingredients, and get personalized health insights — completely free.
                </p>
                <MagneticButton intensity={0.2}>
                  <Button 
                    size="lg" 
                    className="w-full bg-white text-[#0a0a0a] hover:bg-white/90 font-semibold transition-all"
                  >
                    Try Free Analysis
                    <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </MagneticButton>
                <p className="text-white/50 text-xs mt-3">No signup • Results in 30 seconds</p>
              </motion.div>
            </motion.div>

            <p className="text-center text-white/50 text-sm">
              Secure • Private • AI-Powered
            </p>
          </div>
        </div>
      </div>

      <div className="py-6 bg-black relative overflow-hidden">
        <div className="container mx-auto px-4 relative z-10">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="text-center md:text-left">
              <h3 className="text-lg font-bold text-white mb-1">MediKno</h3>
              <p className="text-sm text-white/50">AI-Powered Health Analysis Platform</p>
            </div>
            
            <div className="text-center">
              <p className="text-sm text-white/50">
                © {currentYear} MediKno. All rights reserved.
              </p>
            </div>

            <div className="text-center md:text-right">
              <p className="text-xs text-white/40 max-w-sm">
                This platform is for informational purposes only and does not constitute medical advice.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
