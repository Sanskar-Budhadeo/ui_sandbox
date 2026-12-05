import { motion } from "framer-motion";
import { Star, Quote } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { cn } from "@/lib/utils";

export const TestimonialsSection = () => {
  const { isMobile } = useMobileDetection();

  const testimonials = [
    {
      name: "Dr. Priya Sharma",
      role: "Dermatologist",
      content: "Medikno has transformed how I analyze skincare products for my patients. The AI insights are incredibly accurate and save me hours of research.",
      rating: 5,
      avatar: "PS"
    },
    {
      name: "Rahul Verma",
      role: "Fitness Enthusiast",
      content: "I've been using Medikno for 6 months now. The hair and skin analysis features are game-changers. Highly recommend the Professional plan!",
      rating: 5,
      avatar: "RV"
    },
    {
      name: "Ananya Patel",
      role: "Health Blogger",
      content: "The medicine analysis feature gives me peace of mind. I can now make informed decisions about what I'm putting in my body. Worth every rupee!",
      rating: 5,
      avatar: "AP"
    }
  ];

  if (isMobile) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="space-y-4"
      >
        <div className="text-center space-y-2">
          <h2 className="text-xl font-bold text-foreground">
            Loved by Health Enthusiasts
          </h2>
          <p className="text-xs text-muted-foreground">
            Join thousands who trust Medikno
          </p>
        </div>

        <div className="overflow-x-auto -mx-4 px-4 scrollbar-hide">
          <div className="flex gap-3 pb-2" style={{ minWidth: 'max-content' }}>
            {testimonials.map((testimonial, index) => (
              <motion.div
                key={testimonial.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="w-[280px] flex-shrink-0"
              >
                <Card className="h-full">
                  <CardContent className="pt-4 pb-4 px-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex gap-0.5">
                        {[...Array(testimonial.rating)].map((_, i) => (
                          <Star key={i} className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                        ))}
                      </div>
                      <Quote className="w-5 h-5 text-primary/20" />
                    </div>
                    
                    <p className="text-xs text-foreground/80 leading-relaxed line-clamp-4">
                      "{testimonial.content}"
                    </p>

                    <div className="flex items-center gap-2 pt-2 border-t border-border">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-primary/10 text-primary font-semibold text-xs">
                          {testimonial.avatar}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold text-xs text-foreground">{testimonial.name}</p>
                        <p className="text-[10px] text-muted-foreground">{testimonial.role}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="space-y-8"
    >
      <div className="text-center space-y-4">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground">
          Loved by Health Enthusiasts
        </h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Join thousands of users who trust Medikno for their health analysis needs
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {testimonials.map((testimonial, index) => (
          <motion.div
            key={testimonial.name}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="h-full hover:shadow-lg transition-shadow">
              <CardContent className="pt-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    {[...Array(testimonial.rating)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    ))}
                  </div>
                  <Quote className="w-8 h-8 text-primary/20" />
                </div>
                
                <p className="text-sm text-foreground/80 leading-relaxed">
                  "{testimonial.content}"
                </p>

                <div className="flex items-center gap-3 pt-4 border-t border-border">
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                      {testimonial.avatar}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-semibold text-sm text-foreground">{testimonial.name}</p>
                    <p className="text-xs text-muted-foreground">{testimonial.role}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
};
