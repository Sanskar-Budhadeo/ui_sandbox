import React from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { 
  ArrowRight, CheckCircle2, Pill, Sparkles, Scissors, Clock, User
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const ConsumerResultsDemo = () => {
  const navigate = useNavigate();
  
  const consumerCards = [
    {
      title: "Medicine Safety",
      icon: Pill,
      before: "Generic drug name",
      after: "Full safety analysis",
      features: ["FDA verified", "Interactions", "Dosage"],
      span: "md:col-span-2 md:row-span-1"
    },
    {
      title: "Skin Care",
      icon: Sparkles,
      before: "Marketing claims",
      after: "Ingredient safety",
      features: ["Skin safe", "Allergens", "pH level"],
      span: "md:col-span-1 md:row-span-2"
    },
    {
      title: "Hair Products",
      icon: Scissors,
      before: "Product promises",
      after: "Chemical analysis",
      features: ["Scalp safe", "Proteins", "Damage risk"],
      span: "md:col-span-2 md:row-span-1"
    }
  ];

  return (
    <section className="py-12 md:py-16 bg-[#0a0a0a] relative overflow-hidden">
      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-10"
          >
            <div className="inline-flex items-center bg-emerald-500/10 text-emerald-400 px-3 py-1.5 rounded-full text-body-sm font-medium mb-3 border border-emerald-500/30">
              <User className="w-4 h-4 mr-2" />
              Personal Analysis
            </div>
            <h3 className="text-heading-lg md:text-display-xs text-white mb-2 font-bold">
              Know What's <span className="text-emerald-400">Really In</span> Your Products
            </h3>
            <p className="text-body-md text-white/60 max-w-2xl mx-auto">
              Get instant, AI-powered analysis of any health or beauty product
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
            {consumerCards.map((product, index) => {
              const ProductIcon = product.icon;
              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                  className={product.span}
                >
                  <div className="bg-white/[0.04] backdrop-blur-sm border border-white/10 rounded-2xl p-5 md:p-6 h-full hover:border-emerald-500/40 hover:bg-white/[0.06] transition-all duration-300">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-2.5 rounded-xl bg-emerald-500/15">
                        <ProductIcon className="w-5 h-5 text-emerald-400" />
                      </div>
                      <h4 className="text-heading-sm text-white font-semibold">{product.title}</h4>
                    </div>
                    
                    <div className="flex items-center gap-3 mb-4 p-3 bg-white/[0.03] rounded-xl border border-white/10">
                      <div className="flex-1">
                        <span className="text-[10px] uppercase tracking-wider text-white/40 block mb-0.5">Before</span>
                        <span className="text-body-sm text-white/50">{product.before}</span>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-emerald-500/15 flex items-center justify-center flex-shrink-0">
                        <ArrowRight className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div className="flex-1 text-right">
                        <span className="text-[10px] uppercase tracking-wider text-white/40 block mb-0.5">After</span>
                        <span className="text-body-sm text-white font-medium">{product.after}</span>
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-2">
                      {product.features.map((feature, featureIndex) => (
                        <span 
                          key={featureIndex} 
                          className="inline-flex items-center text-[11px] text-white/80 bg-white/[0.04] border border-white/10 px-2.5 py-1 rounded-full font-medium"
                        >
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 mr-1.5" />
                          {feature}
                        </span>
                      ))}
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
              onClick={() => navigate('/scan')}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 group"
            >
              <Clock className="w-4 h-4 mr-2" />
              Get Your Free Analysis
              <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
            </Button>
            <p className="text-body-xs text-white/50 mt-3">
              No signup required • Results in 30 seconds • 100% free
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
