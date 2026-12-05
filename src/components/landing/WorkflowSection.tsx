
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { ScanIllustration } from "./illustrations/ScanIllustration";
import { AnalysisIllustration } from "./illustrations/AnalysisIllustration";
import { ReportIllustration } from "./illustrations/ReportIllustration";
import { ShieldCheck, Heart, Stethoscope } from "lucide-react";

const workflowSteps = [
  {
    title: "Your Health Matters",
    description: "We help you make informed decisions about medicines and cosmetics, ensuring your well-being comes first.",
    icon: <Heart className="w-8 h-8" />,
    illustration: <ScanIllustration />
  },
  {
    title: "Peace of Mind",
    description: "Know exactly what you're using with our comprehensive safety analysis and authenticity verification.",
    icon: <ShieldCheck className="w-8 h-8" />,
    illustration: <AnalysisIllustration />
  },
  {
    title: "Expert Care",
    description: "Get professional-grade insights customized to your health profile and specific needs.",
    icon: <Stethoscope className="w-8 h-8" />,
    illustration: <ReportIllustration />
  }
];

export const WorkflowSection = () => {
  return (
    <div className="py-8 md:py-10 bg-[#0f0f0f]">
      <div className="container mx-auto px-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="max-w-2xl mx-auto text-center mb-8"
        >
          <h2 className="text-3xl md:text-4xl font-bold mb-4 text-white">
            Why Choose MediKno?
          </h2>
          <p className="text-lg text-white/60">
            We're here to protect your health and give you confidence in your daily choices
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {workflowSteps.map((step, index) => (
            <motion.div
              key={step.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.2 }}
            >
              <Card className="relative p-6 h-full bg-white/[0.04] backdrop-blur-sm border-white/10 hover:border-white/20 transition-colors">
                <motion.div
                  className="w-16 h-16 mb-6 rounded-full bg-[#8b5cf6]/15 flex items-center justify-center text-[#a78bfa]"
                  whileHover={{ scale: 1.05 }}
                  transition={{ type: "spring", stiffness: 300 }}
                >
                  {step.icon}
                </motion.div>
                <h3 className="text-xl font-semibold mb-3 text-white">{step.title}</h3>
                <p className="text-white/60 mb-4">{step.description}</p>
                
                <motion.div 
                  className="relative h-48 rounded-lg overflow-hidden bg-white/[0.04] flex items-center justify-center border border-white/5"
                  whileHover={{ scale: 1.02 }}
                  transition={{ type: "spring", stiffness: 300 }}
                >
                  {step.illustration}
                </motion.div>

                <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#8b5cf6]/15 flex items-center justify-center text-[#a78bfa] font-semibold text-sm">
                  {index + 1}
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};
