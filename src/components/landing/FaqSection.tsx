import { motion } from "framer-motion";
import { 
  Accordion, 
  AccordionContent, 
  AccordionItem, 
  AccordionTrigger 
} from "@/components/ui/accordion";

export const FaqSection = () => {
  const faqs = [
    { question: "How accurate is MediKno's analysis?", answer: "Our platform uses advanced AI technology to provide over 99% accuracy in identifying ingredients and potential interactions in medicines and cosmetics." },
    { question: "Is my health data secure and private?", answer: "Yes, all your health data is HIPAA compliant and encrypted. We never share your personal information with third parties without your explicit consent." },
    { question: "Can MediKno analyze any type of medicine?", answer: "MediKno can analyze most prescription medications, over-the-counter drugs, and supplements available in the market. Our database is continuously updated with the latest pharmaceutical information." },
    { question: "How does the skin analysis work?", answer: "Simply upload a clear photo of your skin, and our AI will analyze factors like texture, hydration, pigmentation, and more to provide personalized recommendations." },
    { question: "Can I use MediKno on multiple devices?", answer: "Yes, MediKno works on smartphones, tablets, and desktop computers. Your account and history will sync across all your devices." }
  ];

  const containerVariants = { hidden: {}, visible: { transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.6 } } };

  return (
    <section className="py-6 bg-[#0a0a0a]">
      <div className="container mx-auto px-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-8"
        >
          <span className="bg-emerald-500/10 text-emerald-400 text-sm font-medium py-2 px-4 rounded-full mb-4 inline-block border border-emerald-500/30">
            Common Questions
          </span>
          
          <h2 className="text-2xl md:text-3xl font-bold mb-4 text-white">
            Frequently Asked Questions
          </h2>
          
          <p className="text-base md:text-lg text-white/60 max-w-3xl mx-auto">
            Get answers to the most common questions about MediKno's AI-powered analysis
          </p>
        </motion.div>

        <div className="max-w-3xl mx-auto">
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="bg-white/[0.04] backdrop-blur-sm rounded-xl border border-white/10 overflow-hidden"
          >
            <Accordion type="single" collapsible className="divide-y divide-white/10">
              {faqs.map((faq, index) => (
                <motion.div key={index} variants={itemVariants} className="overflow-hidden">
                  <AccordionItem value={`item-${index}`} className="border-b-0 last:border-b-0 overflow-hidden">
                    <AccordionTrigger className="py-4 px-5 hover:bg-white/[0.04] text-white font-medium text-left text-base [&>svg]:text-white/40">
                      {faq.question}
                    </AccordionTrigger>
                    <AccordionContent className="py-3 px-5 text-white/70 bg-white/[0.02]">
                      <p className="text-sm leading-relaxed">{faq.answer}</p>
                    </AccordionContent>
                  </AccordionItem>
                </motion.div>
              ))}
            </Accordion>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
