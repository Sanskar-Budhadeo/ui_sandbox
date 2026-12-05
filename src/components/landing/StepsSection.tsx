import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ArrowRight, Camera, Search, FileText, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

export const StepsSection = () => {
  const navigate = useNavigate();
  
  const steps = [
    { number: "01", title: "Scan Any Product", description: "Simply take a photo of your product or enter its name to begin the analysis process.", icon: <Camera className="w-7 h-7 text-emerald-600" />, delay: 0.1 },
    { number: "02", title: "Get Instant Analysis", description: "Our AI analyzes ingredients, identifies potential risks, and assesses overall safety.", icon: <Search className="w-7 h-7 text-emerald-600" />, delay: 0.3 },
    { number: "03", title: "Review Detailed Report", description: "Access comprehensive reports with safety scores, ingredient information, and personalized recommendations.", icon: <FileText className="w-7 h-7 text-emerald-600" />, delay: 0.5 },
    { number: "04", title: "Make Informed Decisions", description: "Use our insights to make better health and beauty choices suited to your specific needs.", icon: <CheckCircle2 className="w-7 h-7 text-emerald-600" />, delay: 0.7 }
  ];

  return (
    <section className="py-20 bg-neutral-50 relative">
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl md:text-4xl font-bold mb-4 text-neutral-900">
            How It Works
          </h2>
          <p className="text-lg text-neutral-600 max-w-2xl mx-auto">
            A simple process to give you complete product insights in seconds
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-6xl mx-auto relative">
          <div className="absolute top-16 left-0 right-0 h-px bg-emerald-200 hidden lg:block" />
          
          {steps.map((step) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: step.delay }}
              className="relative"
            >
              <div className="bg-white border border-neutral-200 shadow-sm rounded-xl p-6 h-full hover:border-emerald-300 hover:shadow-md transition-all">
                <div className="flex items-center justify-center w-16 h-16 rounded-full bg-emerald-50 mb-6 mx-auto relative">
                  {step.icon}
                  <div className="absolute -top-2 -right-2 w-8 h-8 bg-emerald-600 text-white rounded-full flex items-center justify-center text-sm font-bold">
                    {step.number}
                  </div>
                </div>
                <h3 className="text-xl font-bold mb-3 text-center text-neutral-900">{step.title}</h3>
                <p className="text-neutral-600 text-center">{step.description}</p>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="text-center mt-12">
          <Button
            onClick={() => navigate("/scan")}
            size="lg"
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-lg rounded-full transition-all transform hover:scale-105 shadow-md hover:shadow-lg flex items-center gap-2 group px-8 py-6 mx-auto"
          >
            Start Your First Analysis
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Button>
        </div>
      </div>
    </section>
  );
};
