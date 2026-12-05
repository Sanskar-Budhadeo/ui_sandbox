
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Activity, CheckCircle, Calendar } from "lucide-react";

interface ProfileStatsProps {
  totalScans: number;
  recentScans: number;
  completionRate: number;
}

export const ProfileStats = ({ totalScans, recentScans, completionRate }: ProfileStatsProps) => {
  // Calculate improvement percentage based on recent activity and completion rate
  const calculateImprovement = () => {
    if (totalScans === 0) return "0%";
    
    // Base improvement on completion rate and recent activity
    const baseImprovement = Math.min(completionRate / 10, 15); // Max 15% from completion
    const activityBonus = Math.min(recentScans * 2, 10); // Max 10% from recent activity
    const totalImprovement = Math.round(baseImprovement + activityBonus);
    
    return `${totalImprovement}%`;
  };

  const stats = [
    {
      title: "Total Analyses",
      value: totalScans,
      icon: Activity,
      color: "medicine",
      change: "+12%",
      description: "All time scans"
    },
    {
      title: "Recent Activity",
      value: recentScans,
      icon: Calendar,
      color: "cosmetic",
      change: "+5",
      description: "Last 30 days"
    },
    {
      title: "Success Rate",
      value: `${completionRate}%`,
      icon: CheckCircle,
      color: "skin",
      change: "+8%",
      description: "Completed analyses"
    },
    {
      title: "Improvement",
      value: calculateImprovement(),
      icon: TrendingUp,
      color: "hair",
      change: "+3%",
      description: "Health score trend"
    }
  ];

  const getColorClasses = (color: string) => {
    const colors = {
      medicine: "from-medicine-primary/20 to-medicine-primary/5 border-medicine-primary/20",
      cosmetic: "from-cosmetic-primary/20 to-cosmetic-primary/5 border-cosmetic-primary/20",
      skin: "from-skin-primary/20 to-skin-primary/5 border-skin-primary/20",
      hair: "from-hair-primary/20 to-hair-primary/5 border-hair-primary/20"
    };
    return colors[color as keyof typeof colors];
  };

  const getIconColor = (color: string) => {
    const colors = {
      medicine: "text-medicine-primary",
      cosmetic: "text-cosmetic-primary",
      skin: "text-skin-primary",
      hair: "text-hair-primary"
    };
    return colors[color as keyof typeof colors];
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 w-full">
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            className="w-full"
          >
            <Card className={`relative overflow-hidden bg-gradient-to-br ${getColorClasses(stat.color)} border backdrop-blur-sm hover:shadow-md transition-all duration-300 h-full`}>
              <CardContent className="p-3">
                <div className="flex items-start justify-between mb-2">
                  <div className="space-y-0.5 flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-600 line-clamp-1">{stat.title}</p>
                    <p className="text-lg font-bold text-gray-900 truncate">{stat.value}</p>
                    <p className="text-xs text-gray-500 line-clamp-1">{stat.description}</p>
                  </div>
                  <div className={`p-1.5 rounded-lg bg-white/50 ${getIconColor(stat.color)} flex-shrink-0`}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Badge variant="secondary" className="text-xs bg-white/80 text-gray-800 border border-gray-200 font-medium px-1.5 py-0">
                    {stat.change}
                  </Badge>
                  <span className="text-xs text-gray-500 truncate">vs last month</span>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
};
