import React from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { 
  ArrowRight, CheckCircle2, Database, ClipboardList, FileText, Stethoscope
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const ProviderResultsDemo = () => {
  const navigate = useNavigate();
  
  const providerCards = [
    {
      title: "Bulk Analysis",
      icon: Database,
      before: "Manual verification",
      after: "Batch processing",
      features: ["100+ scans/day", "Export reports", "Priority queue"]
    },
    {
      title: "EHR Integration",
      icon: ClipboardList,
      before: "Separate systems",
      after: "Unified workflow",
      features: ["HL7 FHIR", "Auto-sync", "Patient records"]
    },
    {
      title: "Rx Verification",
      icon: FileText,
      before: "Manual drug checks",
      after: "AI-powered safety",
      features: ["Interactions", "Contraindications", "Dosage"]
    }
  ];

  return (
    <section className="py-8 md:py-10 bg-[#0a0a0a] relative overflow-hidden">
      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-8"
          >
            <div className="inline-flex items-center bg-emerald-500/10 text-emerald-400 px-3 py-1.5 rounded-full text-body-sm font-medium mb-3 border border-emerald-500/30">
              <Stethoscope className="w-4 h-4 mr-2" />
              Clinical Tools
            </div>
            <h3 className="text-heading-lg md:text-display-xs text-white mb-2 font-bold">
              Streamline Your <span className="text-emerald-400">Practice</span>
            </h3>
            <p className="text-body-md text-white/60 max-w-2xl mx-auto">
              AI-powered tools designed for healthcare workflows
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            {providerCards.map((product, index) => {
              const ProductIcon = product.icon;
              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                >
                  <div className="bg-white/[0.04] backdrop-blur-sm border border-white/10 rounded-xl hover:border-emerald-500/40 hover:bg-white/[0.06] transition-all duration-300 h-full">
                    <div className="p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="p-1.5 rounded-md bg-emerald-500/15">
                          <ProductIcon className="w-4 h-4 text-emerald-400" />
                        </div>
                        <h4 className="text-heading-sm text-white font-semibold">{product.title}</h4>
                      </div>
                      
                      <div className="flex items-center gap-2 mb-3 p-2.5 bg-white/[0.03] rounded-lg border border-white/10">
                        <span className="text-body-xs text-white/40 flex-1">{product.before}</span>
                        <ArrowRight className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                        <span className="text-body-xs text-white font-medium flex-1 text-right">{product.after}</span>
                      </div>
                      
                      <div className="flex flex-wrap gap-1.5">
                        {product.features.map((feature, featureIndex) => (
                          <span 
                            key={featureIndex} 
                            className="inline-flex items-center text-[10px] text-white/80 bg-white/[0.04] border border-white/10 px-2 py-0.5 rounded-full"
                          >
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 mr-1" />
                            {feature}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center"
          >
            <Button 
              size="lg" 
              onClick={() => navigate('/schedule-demo')}
              className="bg-emerald-600 hover:bg-emerald-700 text-white group"
            >
              <Stethoscope className="w-4 h-4 mr-2" />
              Schedule Clinic Demo
              <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
            </Button>
            <p className="text-body-xs text-white/50 mt-2">
              Free consultation • No commitment required
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
