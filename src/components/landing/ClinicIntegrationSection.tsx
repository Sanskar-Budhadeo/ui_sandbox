import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

import { PiUsersFourDuotone, PiStethoscopeDuotone, PiClipboardTextDuotone, PiFileTextDuotone, PiSealCheckDuotone, PiBuildingsDuotone } from 'react-icons/pi';
import { HiCalendarDays, HiLockClosed } from 'react-icons/hi2';

const workflowSteps = [
  { step: '01', icon: PiUsersFourDuotone, title: 'Patient Check-in', description: 'Seamless patient registration with digital intake forms' },
  { step: '02', icon: PiStethoscopeDuotone, title: 'AI Skin Scan', description: 'Capture high-resolution images with the MediKno device' },
  { step: '03', icon: PiClipboardTextDuotone, title: 'Instant Analysis', description: 'AI processes images and generates clinical insights' },
  { step: '04', icon: PiFileTextDuotone, title: 'Doctor Review', description: 'Physicians review AI findings and treatment plans' },
];

const clinicBenefits = [
  'Reduce diagnosis time by 70%',
  'Increase patient throughput',
  'Generate detailed clinical reports',
  'Seamless EHR integration',
  'HIPAA compliant workflow',
  'Multi-location support',
];

export const ClinicIntegrationSection = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: '-100px' });
  const navigate = useNavigate();

  return (
    <section ref={sectionRef} className="relative py-8 lg:py-10 overflow-hidden bg-neutral-50">
      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="text-center mb-8"
        >
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 text-emerald-700 text-sm font-semibold mb-4 border border-emerald-200">
            <PiBuildingsDuotone className="w-4 h-4" />
            For Healthcare Providers
          </span>
          <h2 className="text-2xl md:text-3xl font-bold text-neutral-900 mb-4">
            Seamless <span className="text-emerald-600">Clinic Integration</span>
          </h2>
          <p className="text-base text-neutral-600 max-w-3xl mx-auto">
            Transform your dermatology practice with AI-powered diagnostics. 
            From patient check-in to treatment planning, MediKno streamlines every step.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center mb-10">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="relative"
          >
            <div className="relative rounded-3xl overflow-hidden shadow-md border border-neutral-200">
              <img
                src="/marketing/images/doctor-dashboard.jpg"
                alt="MediKno device in use at clinic"
                className="w-full h-auto"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
              <motion.div
                className="absolute bottom-6 left-6 right-6 bg-white/95 backdrop-blur-md rounded-xl p-4 border border-neutral-200 shadow-md"
                initial={{ opacity: 0, y: 20 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ delay: 0.8 }}
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center">
                    <HiLockClosed className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <div className="font-semibold text-neutral-900">HIPAA Compliant</div>
                    <div className="text-sm text-neutral-500">End-to-end encrypted patient data</div>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.3 }}
          >
            <h3 className="text-xl font-bold text-neutral-900 mb-6">
              Streamlined Clinical Workflow
            </h3>
            
            <div className="space-y-5">
              {workflowSteps.map((step, index) => (
                <motion.div
                  key={step.step}
                  initial={{ opacity: 0, x: 30 }}
                  animate={isInView ? { opacity: 1, x: 0 } : {}}
                  transition={{ delay: 0.5 + index * 0.15 }}
                  className="flex gap-4 group"
                >
                  <div className="flex-shrink-0">
                    <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center group-hover:bg-emerald-100 transition-colors border border-emerald-200">
                      <step.icon className="w-5 h-5 text-emerald-600" />
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-emerald-700">{step.step}</span>
                      <h4 className="font-semibold text-neutral-900 group-hover:text-emerald-700 transition-colors">
                        {step.title}
                      </h4>
                    </div>
                    <p className="text-sm text-neutral-600">
                      {step.description}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.6 }}
          className="bg-white border border-neutral-200 rounded-2xl p-6 lg:p-8 shadow-sm"
        >
          <div className="grid md:grid-cols-2 gap-6 items-center">
            <div>
              <h3 className="text-xl font-bold text-neutral-900 mb-4">
                Why Clinics Choose MediKno
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {clinicBenefits.map((benefit, index) => (
                  <motion.div
                    key={benefit}
                    initial={{ opacity: 0, x: -20 }}
                    animate={isInView ? { opacity: 1, x: 0 } : {}}
                    transition={{ delay: 0.8 + index * 0.1 }}
                    className="flex items-center gap-2"
                  >
                    <PiSealCheckDuotone className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span className="text-sm text-neutral-700">{benefit}</span>
                  </motion.div>
                ))}
              </div>
            </div>
            
            <div className="text-center lg:text-right">
              <img
                src="/marketing/images/clinic-integration.jpg"
                alt="Doctor reviewing MediKno analysis"
                className="rounded-2xl shadow-md inline-block max-w-sm w-full border border-neutral-200"
              />
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-neutral-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <div className="text-base font-semibold text-neutral-900">Ready to transform your practice?</div>
              <div className="text-sm text-neutral-500">Schedule a demo and see MediKno in action</div>
            </div>
            <Button 
              size="lg" 
              onClick={() => navigate('/schedule-demo')}
              className="group bg-emerald-600 hover:bg-emerald-700 text-white px-8"
            >
              <HiCalendarDays className="mr-2 h-5 w-5" />
              Schedule Demo
              <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
