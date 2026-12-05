
import { motion } from "framer-motion";
import { Check, Star, Zap, Shield, Clock, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const SubscriptionBenefits = () => {
  const benefits = [
    {
      icon: Zap,
      title: "Unlimited Analysis",
      description: "Scan unlimited products across all categories",
      color: "text-yellow-600 bg-yellow-100"
    },
    {
      icon: Shield,
      title: "Premium AI Insights",
      description: "Advanced AI-powered health recommendations",
      color: "text-blue-600 bg-blue-100"
    },
    {
      icon: Clock,
      title: "Priority Support",
      description: "Get help when you need it most",
      color: "text-green-600 bg-green-100"
    },
    {
      icon: Users,
      title: "Family Sharing",
      description: "Share your subscription with family members",
      color: "text-purple-600 bg-purple-100"
    },
    {
      icon: Star,
      title: "Early Access",
      description: "Be first to try new features and improvements",
      color: "text-pink-600 bg-pink-100"
    }
  ];

  return (
    <Card className="mb-8">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-center bg-gradient-to-r from-medicine-primary to-cosmetic-primary bg-clip-text text-transparent">
          Why Choose Premium?
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {benefits.map((benefit, index) => {
            const Icon = benefit.icon;
            return (
              <motion.div
                key={benefit.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="text-center space-y-3"
              >
                <div className={`mx-auto w-12 h-12 rounded-full ${benefit.color} flex items-center justify-center`}>
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-gray-900">{benefit.title}</h3>
                <p className="text-sm text-gray-600">{benefit.description}</p>
              </motion.div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
