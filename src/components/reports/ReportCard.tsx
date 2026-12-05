import { motion } from "framer-motion";
import { FileText, Pill, Heart, Shield, Sparkles, ChevronRight } from "lucide-react";
import { format, isToday, isThisWeek } from "date-fns";
import { cn } from "@/lib/utils";
import { MobileCard } from "@/components/ui/mobile-card";
import { getScoringTextColor, getScoringLabel, getScoringBgColor } from "@/components/ui/scoring-colors";

type ReportItem = {
  id: string;
  type: "product" | "analysis";
  category: string;
  name: string;
  imageUrl: string | null;
  createdAt: string;
  score: number;
  reportId: string | undefined;
};

interface ReportCardProps {
  report: ReportItem;
  onClick: (report: ReportItem) => void;
  viewMode: 'desktop' | 'mobile';
  index: number;
}

const getCategoryConfig = (category: string) => {
  switch (category) {
    case "medicine":
      return {
        icon: Pill,
        label: "Medicine",
        emoji: "💊",
        borderColor: "border-l-category-medicine",
        accentBg: "bg-category-medicine",
        bgLight: "bg-category-medicine-light",
        textColor: "text-category-medicine",
        activeBg: "bg-category-medicine"
      };
    case "cosmetic":
      return {
        icon: Heart,
        label: "Cosmetic",
        emoji: "💄",
        borderColor: "border-l-category-cosmetic",
        accentBg: "bg-category-cosmetic",
        bgLight: "bg-category-cosmetic-light",
        textColor: "text-category-cosmetic",
        activeBg: "bg-category-cosmetic"
      };
    case "skin":
      return {
        icon: Shield,
        label: "Skin",
        emoji: "🧴",
        borderColor: "border-l-category-skin",
        accentBg: "bg-category-skin",
        bgLight: "bg-category-skin-light",
        textColor: "text-category-skin",
        activeBg: "bg-category-skin"
      };
    case "hair":
      return {
        icon: Sparkles,
        label: "Hair",
        emoji: "💇‍♀️",
        borderColor: "border-l-category-hair",
        accentBg: "bg-category-hair",
        bgLight: "bg-category-hair-light",
        textColor: "text-category-hair",
        activeBg: "bg-category-hair"
      };
    case "hair_product":
      return {
        icon: Heart,
        label: "Hair Care",
        emoji: "🧴",
        borderColor: "border-l-category-hair",
        accentBg: "bg-category-hair",
        bgLight: "bg-category-hair-light",
        textColor: "text-category-hair",
        activeBg: "bg-category-hair"
      };
    default:
      return {
        icon: FileText,
        label: "Report",
        emoji: "📄",
        borderColor: "border-l-muted-foreground",
        accentBg: "bg-muted-foreground",
        bgLight: "bg-muted",
        textColor: "text-muted-foreground",
        activeBg: "bg-muted"
      };
  }
};

export const ReportCard = ({ report, onClick, viewMode, index }: ReportCardProps) => {
  const categoryConfig = getCategoryConfig(report.category);
  const CategoryIcon = categoryConfig.icon;
  const scoreLabel = getScoringLabel(report.score);
  const scoreTextColor = getScoringTextColor(report.score);
  const scoreBgColor = getScoringBgColor(report.score);

  if (viewMode === 'mobile') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.03 }}
        onClick={() => onClick(report)}
        className="w-full"
      >
        <MobileCard 
          variant="interactive" 
          className={cn("border-l-4", categoryConfig.borderColor)}
        >
          <div className="flex items-center gap-3">
            {/* Image/Icon Section with category color */}
            <div className={cn(
              "w-12 h-12 flex-shrink-0 rounded-xl flex items-center justify-center",
              categoryConfig.bgLight
            )}>
              {report.imageUrl ? (
                <img loading="lazy" decoding="async"
                  src={report.imageUrl} 
                  alt={report.name} 
                  className="w-full h-full object-cover rounded-xl" 
                />
              ) : (
                <CategoryIcon className={cn("h-6 w-6", categoryConfig.textColor)} />
              )}
            </div>
            
            {/* Content Section */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 mb-1">
                <h3 className="font-semibold text-foreground text-sm truncate flex-1">
                  {report.name}
                </h3>
                {/* Score Badge */}
                <span className={cn(
                  "text-xs font-semibold px-2 py-0.5 rounded-full shrink-0",
                  scoreBgColor + "/15",
                  scoreTextColor
                )}>
                  {scoreLabel}
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {/* Category Badge with color */}
                  <span className={cn(
                    "text-xs px-2 py-0.5 rounded-full",
                    categoryConfig.bgLight,
                    categoryConfig.textColor
                  )}>
                    {categoryConfig.emoji} {categoryConfig.label}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(report.createdAt), "MMM d")}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={cn("text-xs font-medium", scoreTextColor)}>
                    {report.score}
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
            </div>
          </div>
        </MobileCard>
      </motion.div>
    );
  }

  // Desktop Card — compact, image-led tile
  const hasScore = report.score > 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 12) * 0.025, duration: 0.22 }}
      whileHover={{ y: -2 }}
      onClick={() => onClick(report)}
      className="w-full h-full"
    >
      <div className={cn(
        "relative cursor-pointer group rounded-xl overflow-hidden h-full flex flex-col",
        "border border-border/70 bg-card transition-all duration-200",
        "hover:shadow-lg hover:border-border"
      )}>
        {/* Image — fills top of tile, 5:4 */}
        <div className={cn(
          "relative w-full overflow-hidden",
          categoryConfig.bgLight
        )}
          style={{ aspectRatio: "5 / 4" }}
        >
          {report.imageUrl ? (
            <img loading="lazy" decoding="async"
              src={report.imageUrl}
              alt={report.name}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <CategoryIcon className={cn("h-8 w-8 opacity-70", categoryConfig.textColor)} />
            </div>
          )}

          {/* Glass category pill — top-left */}
          <span className={cn(
            "absolute top-2 left-2 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full",
            "bg-card/85 backdrop-blur-md ring-1 ring-border/40 shadow-sm",
            categoryConfig.textColor
          )}>
            <span>{categoryConfig.emoji}</span>
            <span className="uppercase tracking-wider">{categoryConfig.label}</span>
          </span>

          {/* Solid score badge — bottom-right */}
          {hasScore && (
            <span className={cn(
              "absolute bottom-2 right-2 inline-flex items-center justify-center min-w-[2rem] h-6 px-2 rounded-full",
              "text-[11px] font-bold text-background shadow-md",
              scoreBgColor
            )}>
              {report.score}
            </span>
          )}
        </div>

        {/* Compact footer */}
        <div className="px-3 py-2.5 flex flex-col gap-0.5">
          <h3 className="font-semibold text-[13px] leading-tight text-foreground truncate group-hover:text-primary transition-colors">
            {report.name}
          </h3>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] text-muted-foreground truncate">
              {format(new Date(report.createdAt), "MMM d, yyyy")}
            </span>
            {hasScore && (
              <span className={cn("text-[10.5px] font-medium shrink-0", scoreTextColor)}>
                {scoreLabel}
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
