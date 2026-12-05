import { motion } from "framer-motion";
import { PiBrainDuotone, PiDatabaseDuotone, PiLightningDuotone, PiFlagBannerFill } from 'react-icons/pi';
import { RiServerLine } from 'react-icons/ri';
import { HiLockClosed } from 'react-icons/hi2';

export const IndiaInnovationSection = () => {
  const features = [
    { icon: PiBrainDuotone, title: "Indigenous AI Model", description: "Trained specifically on Indian skin types and dermatology cases" },
    { icon: RiServerLine, title: "Airawat Supercomputer", description: "Powered by India's fastest AI supercomputing infrastructure" },
    { icon: PiDatabaseDuotone, title: "100K+ Clinical Cases", description: "Trained on extensive Indian hospital dermatology data" },
    { icon: HiLockClosed, title: "Data Sovereignty", description: "All data processed and stored within India" }
  ];

  return (
    <section className="py-8 lg:py-10 bg-white relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-px bg-emerald-200" />

      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-6"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 mb-4">
            <PiFlagBannerFill className="w-4 h-4 text-emerald-600" />
            <span className="text-sm font-semibold text-neutral-900">Made in India</span>
            <PiLightningDuotone className="w-4 h-4 text-emerald-600" />
          </div>

          <h2 className="text-2xl md:text-3xl font-bold text-neutral-900 mb-2">
            India's First Dermatology-Trained LLM
          </h2>
          <p className="text-base text-neutral-600 max-w-2xl mx-auto">
            Powered by <span className="font-semibold text-emerald-700">Airawat Supercomputer</span> — 
            Indigenous AI technology built for Indian healthcare
          </p>
        </motion.div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-4xl mx-auto">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className="bg-neutral-50 rounded-lg p-4 border border-neutral-200 hover:border-emerald-300 hover:shadow-sm transition-all"
            >
              <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center mb-3">
                <feature.icon className="w-5 h-5 text-emerald-600" />
              </div>
              <h3 className="font-semibold text-neutral-900 text-sm mb-1">{feature.title}</h3>
              <p className="text-xs text-neutral-600">{feature.description}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="flex flex-wrap justify-center gap-6 mt-6 pt-6 border-t border-neutral-200"
        >
          {[
            { value: "8.7 PFLOPS", label: "Computing Power" },
            { value: "100K+", label: "Training Cases" },
            { value: "AI", label: "Powered Engine" },
            { value: "100%", label: "Indian Data" },
          ].map((stat, i) => (
            <div key={i} className="text-center">
              <div className="text-xl font-bold text-neutral-900">{stat.value}</div>
              <div className="text-xs text-neutral-500">{stat.label}</div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};
