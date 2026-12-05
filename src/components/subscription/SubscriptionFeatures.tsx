
import { motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PricingPlan } from "@/consumer/pages/Subscription";

interface SubscriptionFeaturesProps {
  plans: PricingPlan[];
}

export const SubscriptionFeatures = ({ plans }: SubscriptionFeaturesProps) => {
  const allFeatures = [
    'First scan completely free',
    'Medicine analyses per month',
    'Cosmetic analyses per month',
    'Hair analyses per month',
    'Skin analyses per month',
    'Basic AI insights',
    'Advanced AI insights',
    'Premium AI insights',
    'Email support',
    'Priority email support',
    'Priority phone support',
    'Mobile app access',
    'Historical data tracking',
    'Export reports (PDF)',
    'Personalized recommendations',
    'Custom health profiles',
    'Advanced analytics dashboard',
    'API access',
    'White-label options'
  ];

  const getFeatureValue = (plan: PricingPlan, feature: string) => {
    if (feature === 'Medicine analyses per month') {
      return plan.limits.medicine === -1 ? 'Unlimited' : plan.limits.medicine.toString();
    }
    if (feature === 'Cosmetic analyses per month') {
      return plan.limits.cosmetic === -1 ? 'Unlimited' : plan.limits.cosmetic.toString();
    }
    if (feature === 'Hair analyses per month') {
      return plan.limits.hair.toString();
    }
    if (feature === 'Skin analyses per month') {
      return plan.limits.skin.toString();
    }
    
    return plan.features.some(f => f.toLowerCase().includes(feature.toLowerCase()));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8 }}
      className="max-w-6xl mx-auto"
    >
      <Card className="glass-card border-cosmetic-primary/20">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold bg-gradient-to-r from-medicine-primary to-cosmetic-primary bg-clip-text text-transparent">
            Compare Plans & Features
          </CardTitle>
        </CardHeader>
        
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-4 px-6 font-semibold text-gray-900">Features</th>
                  {plans.map((plan) => (
                    <th key={plan.id} className="text-center py-4 px-6 font-semibold text-gray-900">
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {allFeatures.map((feature, index) => (
                  <motion.tr
                    key={feature}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.05 }}
                    className="border-b border-gray-100 hover:bg-gray-50/50"
                  >
                    <td className="py-4 px-6 text-gray-700">{feature}</td>
                    {plans.map((plan) => {
                      const value = getFeatureValue(plan, feature);
                      return (
                        <td key={`${plan.id}-${feature}`} className="py-4 px-6 text-center">
                          {typeof value === 'boolean' ? (
                            value ? (
                              <Check className="w-5 h-5 text-green-500 mx-auto" />
                            ) : (
                              <X className="w-5 h-5 text-gray-300 mx-auto" />
                            )
                          ) : (
                            <span className="font-medium text-gray-900">{value}</span>
                          )}
                        </td>
                      );
                    })}
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
