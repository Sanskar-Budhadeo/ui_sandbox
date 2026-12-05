import { motion, type Variants } from "framer-motion";
import { PiStarFill, PiSealCheckFill, PiTrophyDuotone } from 'react-icons/pi';
import { TiltCard, TextReveal } from './animations';

interface Testimonial {
  name: string;
  role: string;
  company: string;
  content: string;
  rating: number;
  specialty: string;
  achievement: string;
  verified: boolean;
  initials: string;
}

export const TestimonialsSection = () => {
  const testimonials: Testimonial[] = [
    {
      name: "Dr. Sarah Johnson",
      role: "Dermatologist",
      company: "Advanced Skin Care Clinic",
      specialty: "Clinical Dermatology",
      achievement: "15+ years experience",
      content: "MediKno has transformed how I advise patients about skincare products. The detailed analysis helps me make more informed recommendations, and my patients love having scientific backing for their skincare choices.",
      rating: 5,
      initials: "SJ",
      verified: true
    },
    {
      name: "Michael Chen",
      role: "Senior Pharmacist",
      company: "HealthFirst Pharmacy",
      specialty: "Medication Safety",
      achievement: "PharmD, RPh",
      content: "An invaluable tool for checking medication compatibility and identifying potential issues. I recommend MediKno to patients who need to manage multiple prescriptions. The accuracy is remarkable.",
      rating: 5,
      initials: "MC",
      verified: true
    },
    {
      name: "Priya Patel",
      role: "Beauty Consultant",
      company: "Luxe Beauty Studio",
      specialty: "Product Analysis",
      achievement: "Certified Cosmetic Chemist",
      content: "The cosmetic analysis feature helps me provide personalized product recommendations based on scientific data rather than just marketing claims. My clients trust my advice more than ever.",
      rating: 5,
      initials: "PP",
      verified: true
    },
  ];

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.2, delayChildren: 0.3 } }
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 40 },
    visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 15 } }
  };

  return (
    <section className="py-12 md:py-16 bg-[#0a0a0a] relative overflow-hidden">
      <div className="container mx-auto px-4 relative z-10">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10"
        >
          <div className="inline-flex items-center bg-emerald-500/10 text-emerald-400 px-4 py-2 rounded-full text-sm font-medium mb-6 border border-emerald-500/30">
            <PiTrophyDuotone className="w-4 h-4 mr-2" />
            Trusted by Professionals
          </div>

          <h2 className="text-display-sm md:text-display-md font-bold mb-4 text-white leading-tight">
            <TextReveal variant="word">
              What Healthcare Experts
            </TextReveal>
            <br />
            <span className="text-emerald-400">
              Are Saying
            </span>
          </h2>
          <p className="text-body-lg text-white/60 max-w-3xl mx-auto">
            See what healthcare and beauty professionals are saying about our platform
          </p>
        </motion.div>

        <motion.div 
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto"
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-50px" }}
        >
          {testimonials.map((testimonial, index) => (
            <motion.div
              key={testimonial.name}
              variants={itemVariants}
              className={index === 1 ? 'lg:-translate-y-4' : ''}
            >
              <TiltCard intensity={5} glare={false}>
                <div className="rounded-2xl p-6 md:p-7 bg-white/[0.04] backdrop-blur-sm border border-white/10 hover:border-emerald-500/40 hover:bg-white/[0.06] transition-all duration-300 h-full relative overflow-hidden group">
                  <div className="absolute -top-4 -right-4 text-[120px] leading-none text-white/5 font-serif pointer-events-none select-none">
                    "
                  </div>

                  <div className="flex mb-4">
                    {[...Array(5)].map((_, i) => (
                      <PiStarFill key={i} className={`w-5 h-5 ${i < testimonial.rating ? 'text-emerald-400' : 'text-white/15'}`} />
                    ))}
                  </div>
                  
                  <blockquote className="text-white/75 mb-6 italic text-body-md leading-relaxed relative z-10">
                    "{testimonial.content}"
                  </blockquote>
                  
                  <div className="flex items-start relative z-10">
                    <div className="w-11 h-11 rounded-xl bg-emerald-600 flex items-center justify-center mr-3 shadow-sm flex-shrink-0">
                      <span className="text-white font-bold text-sm">{testimonial.initials}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <h4 className="font-bold text-body-md text-white truncate">
                          {testimonial.name}
                        </h4>
                        {testimonial.verified && (
                          <PiSealCheckFill className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-body-sm text-emerald-400 font-semibold">{testimonial.role}</p>
                      <p className="text-body-sm text-white/50">{testimonial.company}</p>
                      
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <span className="px-2 py-0.5 bg-emerald-500/15 text-emerald-300 text-[10px] font-medium rounded-full border border-emerald-500/30">
                          {testimonial.specialty}
                        </span>
                        <span className="px-2 py-0.5 bg-white/[0.06] text-white/70 text-[10px] font-medium rounded-full border border-white/10">
                          {testimonial.achievement}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </TiltCard>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};
