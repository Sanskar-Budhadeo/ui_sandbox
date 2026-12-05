import { motion } from "framer-motion";
import { Building2, Users, Phone, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { cn } from "@/lib/utils";

export const EnterpriseContact = () => {
  const { isMobile } = useMobileDetection();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8 }}
      className="max-w-4xl mx-auto"
    >
      <Card className="glass-card border-hair-primary/20 bg-gradient-to-r from-hair-light to-medicine-light/30 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 bg-gradient-to-r from-hair-primary/5 to-medicine-primary/5" />
        
        <CardContent className={cn(
          "relative z-10",
          isMobile ? "p-4" : "p-8 md:p-12"
        )}>
          <div className={cn(
            "gap-6 md:gap-8",
            isMobile ? "space-y-6" : "grid md:grid-cols-2 items-center"
          )}>
            {/* Left content */}
            <div className="space-y-4 md:space-y-6">
              <div className="flex items-center gap-2 md:gap-3">
                <div className={cn(
                  "bg-gradient-to-r from-hair-primary to-medicine-primary rounded-full",
                  isMobile ? "p-2" : "p-3"
                )}>
                  <Building2 className={cn("text-white", isMobile ? "w-5 h-5" : "w-6 h-6")} />
                </div>
                <h3 className={cn(
                  "font-bold text-gray-900",
                  isMobile ? "text-lg" : "text-2xl md:text-3xl"
                )}>
                  Enterprise Solutions
                </h3>
              </div>
              
              <p className={cn(
                "text-gray-700",
                isMobile ? "text-sm" : "text-lg"
              )}>
                Need custom solutions for your organization? We offer tailored plans for healthcare providers, 
                research institutions, and large organizations.
              </p>

              <div className={cn("space-y-2 md:space-y-4", isMobile ? "text-sm" : "")}>
                <div className="flex items-center gap-2 md:gap-3">
                  <Users className={cn("text-hair-primary", isMobile ? "w-4 h-4" : "w-5 h-5")} />
                  <span className="text-gray-700">Unlimited team members</span>
                </div>
                <div className="flex items-center gap-2 md:gap-3">
                  <Building2 className={cn("text-hair-primary", isMobile ? "w-4 h-4" : "w-5 h-5")} />
                  <span className="text-gray-700">Custom integrations & API access</span>
                </div>
                <div className="flex items-center gap-2 md:gap-3">
                  <Phone className={cn("text-hair-primary", isMobile ? "w-4 h-4" : "w-5 h-5")} />
                  <span className="text-gray-700">Dedicated support & training</span>
                </div>
              </div>
            </div>

            {/* Right content */}
            <div className="space-y-4 md:space-y-6">
              <div className={cn(
                "bg-white/70 rounded-2xl space-y-3 md:space-y-4",
                isMobile ? "p-4" : "p-6"
              )}>
                <h4 className={cn("font-semibold text-gray-900", isMobile ? "text-base" : "text-lg")}>Get in Touch</h4>
                <p className={cn("text-gray-600", isMobile ? "text-xs" : "text-base")}>
                  Our enterprise team will work with you to create a custom solution that meets your specific needs.
                </p>
                
                <div className="space-y-2 md:space-y-3">
                  <Button
                    className="w-full bg-gradient-to-r from-hair-primary to-medicine-primary hover:opacity-90 text-white shadow-lg"
                    size={isMobile ? "default" : "lg"}
                  >
                    <Mail className="w-4 h-4 mr-2" />
                    Contact Sales Team
                  </Button>
                  
                  <Button
                    variant="outline"
                    className="w-full border-hair-primary text-hair-primary hover:bg-hair-primary hover:text-white"
                    size={isMobile ? "default" : "lg"}
                  >
                    <Phone className="w-4 h-4 mr-2" />
                    Schedule a Demo
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
