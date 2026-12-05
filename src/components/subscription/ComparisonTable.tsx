import { motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PricingPlan } from "@/consumer/pages/Subscription";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { cn } from "@/lib/utils";

interface ComparisonTableProps {
  plans: PricingPlan[];
}

export const ComparisonTable = ({ plans }: ComparisonTableProps) => {
  const { isMobile } = useMobileDetection();

  const features = [
    { name: "First scan free", starter: true, professional: true, premium: true },
    { name: "Medicine analysis", starter: "5/month", professional: "15/month", premium: "Unlimited" },
    { name: "Cosmetic analysis", starter: "5/month", professional: "15/month", premium: "Unlimited" },
    { name: "Hair analysis", starter: "1/month", professional: "3/month", premium: "10/month" },
    { name: "Skin analysis", starter: "1/month", professional: "3/month", premium: "10/month" },
    { name: "Basic AI insights", starter: true, professional: true, premium: true },
    { name: "Advanced AI insights", starter: false, professional: true, premium: true },
    { name: "Premium AI insights", starter: false, professional: false, premium: true },
    { name: "Personalized recommendations", starter: false, professional: true, premium: true },
    { name: "Custom health profiles", starter: false, professional: false, premium: true },
    { name: "Historical data tracking", starter: false, professional: true, premium: true },
    { name: "Advanced analytics dashboard", starter: false, professional: false, premium: true },
    { name: "Export reports (PDF)", starter: false, professional: true, premium: true },
    { name: "API access", starter: false, professional: false, premium: true },
    { name: "White-label options", starter: false, professional: false, premium: true },
    { name: "Email support", starter: true, professional: true, premium: true },
    { name: "Priority email support", starter: false, professional: true, premium: true },
    { name: "Priority phone support", starter: false, professional: false, premium: true },
    { name: "Mobile app access", starter: true, professional: true, premium: true },
  ];

  const renderCell = (value: boolean | string) => {
    if (typeof value === 'boolean') {
      return value ? (
        <Check className={cn("text-scoring-excellent mx-auto", isMobile ? "w-4 h-4" : "w-5 h-5")} strokeWidth={2.5} />
      ) : (
        <X className={cn("text-muted-foreground/30 mx-auto", isMobile ? "w-4 h-4" : "w-5 h-5")} />
      );
    }
    return <span className={cn("font-medium text-foreground", isMobile ? "text-xs" : "text-sm")}>{value}</span>;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      <Card>
        <CardHeader className={cn("text-center", isMobile ? "pb-3 px-3" : "pb-6")}>
          <CardTitle className={cn("font-bold mb-1 md:mb-2", isMobile ? "text-xl" : "text-3xl")}>
            Compare Plans
          </CardTitle>
          <p className={cn("text-muted-foreground", isMobile ? "text-xs" : "text-base")}>
            Find the perfect plan for your health journey
          </p>
        </CardHeader>
        <CardContent className={isMobile ? "px-0" : ""}>
          <div className="overflow-x-auto">
            <table className="w-full" style={{ minWidth: isMobile ? '500px' : 'auto' }}>
              <thead>
                <tr className="border-b border-border">
                  <th className={cn(
                    "text-left font-semibold text-foreground bg-background sticky left-0 z-10",
                    isMobile ? "py-2 px-3 text-xs min-w-[120px]" : "py-4 px-4"
                  )}>
                    Features
                  </th>
                  {plans.map((plan) => (
                    <th key={plan.id} className={cn(
                      "text-center",
                      isMobile ? "py-2 px-2 min-w-[80px]" : "py-4 px-4 min-w-[120px]"
                    )}>
                      <div className="space-y-1">
                        <div className={cn("font-bold text-foreground", isMobile ? "text-xs" : "text-lg")}>{plan.name}</div>
                        {plan.popular && (
                          <Badge className={cn(
                            "bg-gradient-to-r from-primary to-accent text-white border-none",
                            isMobile ? "text-[10px] px-1.5 py-0.5" : ""
                          )}>
                            Popular
                          </Badge>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {features.map((feature, index) => (
                  <motion.tr
                    key={feature.name}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: index * 0.02 }}
                    className="border-b border-border/50 hover:bg-muted/30 transition-colors"
                  >
                    <td className={cn(
                      "text-foreground/80 bg-background sticky left-0 z-10",
                      isMobile ? "py-2 px-3 text-xs" : "py-4 px-4 text-sm"
                    )}>
                      {feature.name}
                    </td>
                    <td className={cn("text-center", isMobile ? "py-2 px-2" : "py-4 px-4")}>
                      {renderCell(feature.starter)}
                    </td>
                    <td className={cn("text-center", isMobile ? "py-2 px-2" : "py-4 px-4")}>
                      {renderCell(feature.professional)}
                    </td>
                    <td className={cn("text-center", isMobile ? "py-2 px-2" : "py-4 px-4")}>
                      {renderCell(feature.premium)}
                    </td>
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
