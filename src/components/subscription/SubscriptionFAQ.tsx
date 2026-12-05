import { motion } from "framer-motion";
import { Plus, Minus } from "lucide-react";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { cn } from "@/lib/utils";

interface FAQItem {
  question: string;
  answer: string;
}

export const SubscriptionFAQ = () => {
  const [openItems, setOpenItems] = useState<number[]>([]);
  const { isMobile } = useMobileDetection();

  const faqItems: FAQItem[] = [
    {
      question: "Is the first scan really free?",
      answer: "Yes! Your very first analysis (medicine, cosmetic, skin, or hair) is completely free with no strings attached. You can try our AI-powered analysis before committing to any plan."
    },
    {
      question: "What happens if I exceed my monthly limits?",
      answer: "If you reach your monthly scan limits, you'll be notified and can either wait until the next billing cycle or upgrade to a higher tier plan. We'll never charge you unexpectedly."
    },
    {
      question: "Can I change my plan anytime?",
      answer: "Absolutely! You can upgrade or downgrade your plan at any time. Changes take effect immediately for upgrades, or at the next billing cycle for downgrades."
    },
    {
      question: "What's included in the 14-day trial?",
      answer: "During your trial, you get full access to your chosen plan's features and scan limits. No credit card required upfront, and you can cancel anytime during the trial."
    },
    {
      question: "How accurate are the AI analyses?",
      answer: "Our AI models achieve 99.9% accuracy and are trained on extensive medical and cosmetic databases. However, our analyses are for informational purposes and should not replace professional medical advice."
    },
    {
      question: "Do you offer refunds?",
      answer: "Yes, we offer a 30-day money-back guarantee. If you're not satisfied with our service, contact our support team for a full refund."
    },
    {
      question: "Is my data secure and private?",
      answer: "Absolutely. We use enterprise-grade encryption, are HIPAA compliant, and never sell your personal health data. Your privacy and security are our top priorities."
    },
    {
      question: "Can I use this for my business?",
      answer: "Yes! Our Premium plan includes API access and white-label options. For larger organizations, we offer custom Enterprise solutions with dedicated support."
    }
  ];

  const toggleItem = (index: number) => {
    setOpenItems(prev => 
      prev.includes(index) 
        ? prev.filter(i => i !== index)
        : [...prev, index]
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8 }}
      className="max-w-4xl mx-auto"
    >
      <Card className="glass-card border-skin-primary/20">
        <CardHeader className={cn("text-center", isMobile ? "pb-3" : "")}>
          <CardTitle className={cn(
            "font-bold bg-gradient-to-r from-skin-primary to-hair-primary bg-clip-text text-transparent",
            isMobile ? "text-xl" : "text-3xl"
          )}>
            Frequently Asked Questions
          </CardTitle>
        </CardHeader>
        
        <CardContent className={cn("space-y-3 md:space-y-4", isMobile ? "px-3" : "")}>
          {faqItems.map((item, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.05 }}
              className="border border-gray-200 rounded-lg overflow-hidden"
            >
              <button
                onClick={() => toggleItem(index)}
                className={cn(
                  "w-full text-left bg-white/50 hover:bg-white/70 transition-colors duration-200 flex items-center justify-between",
                  isMobile ? "px-3 py-3" : "px-6 py-4"
                )}
              >
                <span className={cn("font-semibold text-gray-900 pr-2", isMobile ? "text-sm" : "")}>
                  {item.question}
                </span>
                {openItems.includes(index) ? (
                  <Minus className={cn("text-skin-primary flex-shrink-0", isMobile ? "w-4 h-4" : "w-5 h-5")} />
                ) : (
                  <Plus className={cn("text-skin-primary flex-shrink-0", isMobile ? "w-4 h-4" : "w-5 h-5")} />
                )}
              </button>
              
              {openItems.includes(index) && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className={cn(
                    "bg-white/30 border-t border-gray-200",
                    isMobile ? "px-3 py-3" : "px-6 py-4"
                  )}
                >
                  <p className={cn("text-gray-700", isMobile ? "text-xs leading-relaxed" : "")}>{item.answer}</p>
                </motion.div>
              )}
            </motion.div>
          ))}
        </CardContent>
      </Card>
    </motion.div>
  );
};
