import { motion, type Variants } from 'framer-motion';
import { Database, Zap, Globe, Activity } from 'lucide-react';
import { CountUpNumber, TiltCard, InfiniteMarquee } from './animations';

const stats = [
  { value: 2, suffix: 'M+', label: 'Ingredients Database', icon: Database, description: 'Comprehensive coverage' },
  { value: 8, suffix: '', label: 'Analysis Categories', icon: Activity, description: 'Medicine, skin, hair & more' },
  { value: 30, prefix: '<', suffix: 's', label: 'Analysis Speed', icon: Zap, description: 'Real-time results' },
  { value: 12, suffix: '+', label: 'Languages', icon: Globe, description: 'Global accessibility' },
];

const trustBadges = [
  { label: 'HIPAA Compliant' },
  { label: 'FDA Registered' },
  { label: 'SOC 2 Certified' },
  { label: 'ISO 27001' },
];

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.15, delayChildren: 0.2 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 30, scale: 0.95 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 100, damping: 15 } },
};

export const StatsSection = () => {
  return (
    <section className="py-12 md:py-16 bg-neutral-50 relative overflow-hidden">
      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10"
        >
          <h2 className="text-display-sm md:text-display-md font-bold mb-4 text-neutral-900">
            MediKno by the Numbers
          </h2>
          <p className="text-body-lg text-neutral-600 max-w-2xl mx-auto">
            Industry-leading technology powering your health decisions
          </p>
        </motion.div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-50px" }}
          className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10"
        >
          {stats.map((stat, index) => (
            <motion.div key={index} variants={itemVariants}>
              <TiltCard intensity={4} glare={false}>
                <div className="bg-white border border-neutral-200 rounded-2xl p-6 md:p-8 text-center h-full hover:border-emerald-300 hover:shadow-md transition-all duration-300 shadow-sm">
                  <div className="w-12 h-12 md:w-14 md:h-14 rounded-xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                    <stat.icon className="w-6 h-6 md:w-7 md:h-7 text-emerald-600" />
                  </div>
                  
                  <div className="mb-2">
                    <span className="text-3xl md:text-4xl lg:text-5xl font-bold text-neutral-900">
                      <CountUpNumber 
                        value={stat.value} 
                        prefix={stat.prefix}
                        suffix={stat.suffix} 
                        duration={2}
                      />
                    </span>
                  </div>
                  
                  <h3 className="text-heading-sm md:text-heading-md text-neutral-900 font-semibold mb-1">
                    {stat.label}
                  </h3>
                  
                  <p className="text-body-sm text-neutral-500">
                    {stat.description}
                  </p>
                </div>
              </TiltCard>
            </motion.div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
          className="relative"
        >
          <div className="text-center mb-6">
            <p className="text-body-sm text-neutral-500 uppercase tracking-wider font-medium">
              Certified & Compliant
            </p>
          </div>
          
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-20 h-full bg-gradient-to-r from-neutral-50 to-transparent z-10 pointer-events-none" />
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-20 h-full bg-gradient-to-l from-neutral-50 to-transparent z-10 pointer-events-none" />
          
          <InfiniteMarquee speed={20} pauseOnHover={true}>
            {trustBadges.map((badge, index) => (
              <motion.div
                key={index}
                className="flex items-center gap-2 px-6 py-3 bg-white border border-neutral-200 rounded-full shadow-sm"
                whileHover={{ scale: 1.05, y: -2 }}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                <span className="text-body-md font-medium text-neutral-700 whitespace-nowrap">
                  {badge.label}
                </span>
              </motion.div>
            ))}
          </InfiniteMarquee>
        </motion.div>
      </div>
    </section>
  );
};
