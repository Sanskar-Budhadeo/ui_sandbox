import React from 'react';
import { motion, type Variants } from 'framer-motion';
import { PiWarningDuotone, PiSealWarningDuotone } from 'react-icons/pi';
import { RiHeartPulseLine } from 'react-icons/ri';
import { CountUpNumber, TiltCard, TextReveal } from './animations';

export const WhyThisMatters = () => {
  const risks = [
    {
      icon: <PiWarningDuotone className="w-7 h-7" />,
      title: "Hidden Dangerous Ingredients",
      description: "of products contain unlisted harmful chemicals that can cause allergic reactions, skin damage, or worse",
      stat: 78,
      suffix: "%",
    },
    {
      icon: <RiHeartPulseLine className="w-7 h-7" />,
      title: "Drug Interactions",
      description: "of medication errors could be prevented with proper ingredient analysis and interaction checking",
      stat: 50,
      suffix: "%+",
    },
    {
      icon: <PiSealWarningDuotone className="w-7 h-7" />,
      title: "Counterfeit Products",
      description: "products sold online are counterfeit, containing dangerous substitutes or no active ingredients",
      stat: 1,
      prefix: "1 in ",
      suffix: "0",
    }
  ];

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.15, delayChildren: 0.2 } },
  };

  const cardVariants: Variants = {
    hidden: { opacity: 0, y: 40 },
    visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 15 } },
  };

  return (
    <section className="py-12 md:py-16 bg-white relative overflow-hidden">
      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-6xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-10"
          >
            <div className="inline-flex items-center bg-emerald-50 text-emerald-700 px-4 py-2 rounded-full text-body-sm font-medium mb-6 border border-emerald-200">
              <PiWarningDuotone className="w-4 h-4 mr-2" />
              Critical Health Alert
            </div>
            
            <h2 className="text-display-sm md:text-display-md lg:text-display-lg mb-6 text-neutral-900 px-4 font-bold">
              <TextReveal variant="word">
                Your Products Could Be
              </TextReveal>
              <span className="text-emerald-600 font-bold"> Dangerous</span>
            </h2>
            
            <p className="text-body-lg text-neutral-600 max-w-3xl mx-auto px-4 leading-relaxed">
              Most people unknowingly use products with harmful ingredients daily. 
              Don't let pretty packaging and marketing claims put your health at risk.
            </p>
          </motion.div>

          <motion.div 
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6 px-4"
          >
            {risks.map((risk, index) => (
              <motion.div key={index} variants={cardVariants}>
                <TiltCard intensity={6} glare={false}>
                  <div className="bg-white shadow-sm border border-neutral-200 rounded-2xl p-6 md:p-8 text-center h-full hover:border-emerald-300 hover:shadow-md transition-all duration-300 relative">
                    <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5 bg-emerald-50">
                      <div className="text-emerald-600">
                        {risk.icon}
                      </div>
                    </div>
                    
                    <div className="text-5xl md:text-6xl font-bold mb-3 text-neutral-900">
                      <CountUpNumber 
                        value={risk.stat} 
                        prefix={risk.prefix}
                        suffix={risk.suffix}
                        duration={2}
                      />
                    </div>
                    
                    <div className="w-full h-1.5 bg-neutral-100 rounded-full mb-4 overflow-hidden">
                      <motion.div
                        className="h-full rounded-full bg-emerald-600"
                        initial={{ width: 0 }}
                        whileInView={{ width: `${risk.stat === 1 ? 10 : risk.stat}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 1.5, delay: 0.5 + index * 0.2, ease: 'easeOut' }}
                      />
                    </div>
                    
                    <h3 className="text-heading-md md:text-heading-lg text-neutral-900 mb-3 font-semibold">
                      {risk.title}
                    </h3>
                    
                    <p className="text-body-md text-neutral-600 leading-relaxed">
                      {risk.description}
                    </p>
                  </div>
                </TiltCard>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
};
