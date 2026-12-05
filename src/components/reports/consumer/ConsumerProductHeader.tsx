import React from "react";
import { motion } from "framer-motion";
import { Calendar, Clock, Pill, Package, Building2, Thermometer } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { ExpandableText } from "@/components/ui/expandable-text";

interface ConsumerProductHeaderProps {
  productName: string;
  imageUrl: string | null;
  category: "cosmetic" | "medicine";
  categoryType?: "skin" | "hair" | "both";
  dosageForm?: string;
  expiryDate?: string | null;
  description?: string;
  analysisDate?: string;
  manufacturer?: string;
  shelfLife?: string;
  storageRequirements?: string;
}

const getCategoryBadge = (category: "cosmetic" | "medicine", categoryType?: string) => {
  if (category === "medicine") {
    return {
      label: "Medicine",
      emoji: "💊",
      bgClass: "bg-category-medicine-light",
      textClass: "text-category-medicine"
    };
  }
  
  switch (categoryType) {
    case "hair":
      return {
        label: "Hair Care",
        emoji: "💇",
        bgClass: "bg-category-hair-light",
        textClass: "text-category-hair"
      };
    case "both":
      return {
        label: "Hair & Skin",
        emoji: "✨",
        bgClass: "bg-category-cosmetic-light",
        textClass: "text-category-cosmetic"
      };
    default:
      return {
        label: "Skin Care",
        emoji: "🧴",
        bgClass: "bg-category-skin-light",
        textClass: "text-category-skin"
      };
  }
};

export const ConsumerProductHeader: React.FC<ConsumerProductHeaderProps> = ({
  productName,
  imageUrl,
  category,
  categoryType,
  dosageForm,
  expiryDate,
  description,
  analysisDate,
  manufacturer,
  shelfLife,
  storageRequirements
}) => {
  const badge = getCategoryBadge(category, categoryType);

  const formatExpiryDate = (date: string) => {
    try {
      return format(new Date(date), "MMM yyyy");
    } catch {
      return date;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl overflow-hidden shadow-sm border border-border"
    >
      {/* Image */}
      {imageUrl && (
        <div className="relative h-44 bg-muted">
          <img
            src={imageUrl}
            alt={productName}
            className="w-full h-full object-cover"
          />
          {/* Category Badge Overlay */}
          <div className="absolute top-3 left-3">
            <span className={cn(
              "px-2.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 shadow-sm",
              badge.bgClass, badge.textClass
            )}>
              {badge.emoji} {badge.label}
            </span>
          </div>
          {/* Expiry Badge for Medicine */}
          {category === "medicine" && expiryDate && (
            <div className="absolute top-3 right-3">
              <span className="px-2 py-1 rounded-full text-xs font-medium bg-background/90 text-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Exp: {formatExpiryDate(expiryDate)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Content */}
      <div className="p-4">
        {/* Category badge if no image */}
        {!imageUrl && (
          <div className="mb-2 flex items-center justify-between">
            <span className={cn(
              "px-2.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5",
              badge.bgClass, badge.textClass
            )}>
              {badge.emoji} {badge.label}
            </span>
            {category === "medicine" && expiryDate && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Exp: {formatExpiryDate(expiryDate)}
              </span>
            )}
          </div>
        )}

        {/* Product Name */}
        <h1 className="text-xl font-bold text-foreground mb-1 line-clamp-2">
          {productName && productName !== 'Medicine Analysis' && productName !== 'Unnamed Product' 
            ? productName 
            : (dosageForm ? `${dosageForm} Analysis` : 'Medicine Analysis')}
        </h1>

        {/* Manufacturer for Medicine */}
        {category === "medicine" && manufacturer && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
            <Building2 className="h-3 w-3" />
            <span>{manufacturer}</span>
          </div>
        )}

        {/* Dosage Form for Medicine */}
        {category === "medicine" && dosageForm && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
            <Pill className="h-3 w-3" />
            <span>{dosageForm}</span>
          </div>
        )}

        {/* Description */}
        {description && (
          <ExpandableText 
            text={description}
            maxLines={2}
            className="mb-3"
            textClassName="text-sm"
          />
        )}

        {/* Meta Info Row */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {/* Shelf Life for Cosmetics */}
          {category === "cosmetic" && shelfLife && (
            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-muted/50">
              <Package className="h-3 w-3" />
              <span>Shelf: {shelfLife}</span>
            </div>
          )}

          {/* Storage Hint */}
          {storageRequirements && (
            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-muted/50">
              <Thermometer className="h-3 w-3" />
              <ExpandableText 
                text={storageRequirements}
                maxLines={1}
                textClassName="text-xs"
              />
            </div>
          )}
          
          {/* Analysis Date */}
          {analysisDate && (
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <span>Analyzed: {format(new Date(analysisDate), "dd MMM yyyy")}</span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};