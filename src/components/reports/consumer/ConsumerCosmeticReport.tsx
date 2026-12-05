import React from "react";
import { motion } from "framer-motion";
import { ConsumerProductHeader } from "./ConsumerProductHeader";
import { ConsumerQuickVerdict } from "./ConsumerQuickVerdict";
import { ConsumerPersonalization } from "./ConsumerPersonalization";
import { ConsumerKeyIngredients } from "./ConsumerKeyIngredients";
import { ConsumerUsageGuide } from "./ConsumerUsageGuide";
import { ConsumerWarningsCard } from "./ConsumerWarningsCard";
import { ConsumerBestFor } from "./ConsumerBestFor";
import { ConsumerResultsTimeline } from "./ConsumerResultsTimeline";
import { ConsumerLayeringGuide } from "./ConsumerLayeringGuide";
import { AskCosmeticButton } from "../cosmetic/AskCosmeticButton";
import { CosmeticAnalysis } from "../types";

interface ConsumerCosmeticReportProps {
  analysis: CosmeticAnalysis & {
    personalization_analysis?: any;
    user_profile_compatibility?: any;
    personalized_recommendations?: string[];
    personalized_warnings?: string[];
    product_category_type?: "skin" | "hair" | "both";
    product_usage_description?: string;
    created_at?: string;
    id?: string;
    storage_requirements?: string;
    product_attributes?: {
      positive_attributes?: Array<{ code: string; label: string }>;
      negative_attributes?: Array<{ code: string; label: string }>;
    };
    lifestyle_integration?: {
      routine_integration?: {
        morning_routine?: string;
        evening_routine?: string;
        frequency_recommendations?: string;
      };
      layering?: {
        apply_before?: string[];
        apply_after?: string[];
        wait_time?: string;
      };
    };
    results_timeline?: {
      immediate?: string;
      short_term?: string;
      medium_term?: string;
      long_term?: string;
    };
    ingredient_intelligence?: {
      active_ingredients?: Array<{ name: string; benefits?: string; concentration?: string }>;
      allergen_warnings?: string[];
    };
    environmental_impact_score?: number;
  };
  productName: string;
  imageUrl: string | null;
}

export const ConsumerCosmeticReport: React.FC<ConsumerCosmeticReportProps> = ({
  analysis,
  productName,
  imageUrl
}) => {
  // Safe defaults
  const safeAnalysis = {
    skin_safety_index: analysis.skin_safety_index || 50,
    comedogenic_rating: analysis.comedogenic_rating || 2,
    skin_type_compatibility: analysis.skin_type_compatibility || {
      dry: false, oily: false, sensitive: false, combination: false
    },
    warnings: analysis.warnings || [],
    usage_guidelines: analysis.usage_guidelines || "",
    ingredients: analysis.ingredients || [],
    ...analysis
  };

  // Convert comedogenic rating (0-5) to pore clogging risk
  const getPoreCloggingRisk = (rating: number): "low" | "medium" | "high" => {
    if (rating <= 1) return "low";
    if (rating <= 3) return "medium";
    return "high";
  };

  // Extract active ingredients with benefits
  const activeIngredients = safeAnalysis.ingredient_intelligence?.active_ingredients || 
    safeAnalysis.ingredients?.slice(0, 5).map(i => ({ name: i, benefits: undefined })) || [];

  // Check for personalization
  const hasPersonalization = 
    (analysis.personalized_recommendations?.length || 0) > 0 ||
    (analysis.personalized_warnings?.length || 0) > 0;

  return (
    <div className="min-h-screen bg-background">
      <main className="max-w-lg mx-auto px-3 py-4 pb-24 space-y-4">
        
        {/* 1. Product Header (Enhanced) */}
        <ConsumerProductHeader
          productName={productName}
          imageUrl={imageUrl}
          category="cosmetic"
          categoryType={safeAnalysis.product_category_type}
          description={safeAnalysis.product_usage_description}
          analysisDate={safeAnalysis.created_at}
          storageRequirements={safeAnalysis.storage_requirements}
        />

        {/* 2. Quick Verdict - Hero Section */}
        <ConsumerQuickVerdict
          type="cosmetic"
          skinSafetyScore={safeAnalysis.skin_safety_index}
          poreCloggingRisk={getPoreCloggingRisk(safeAnalysis.comedogenic_rating)}
          skinTypeCompatibility={safeAnalysis.skin_type_compatibility}
        />

        {/* 3. For You (if personalization exists) */}
        {hasPersonalization && (
          <ConsumerPersonalization
            recommendations={analysis.personalized_recommendations || []}
            warnings={analysis.personalized_warnings || []}
          />
        )}

        {/* 4. Key Ingredients (NEW) */}
        <ConsumerKeyIngredients
          ingredients={activeIngredients}
          environmentalImpactScore={safeAnalysis.environmental_impact_score}
        />

        {/* 5. Results Timeline (NEW) */}
        {safeAnalysis.results_timeline && (
          <ConsumerResultsTimeline
            timeline={{
              immediate: safeAnalysis.results_timeline.immediate,
              shortTerm: safeAnalysis.results_timeline.short_term,
              mediumTerm: safeAnalysis.results_timeline.medium_term,
              longTerm: safeAnalysis.results_timeline.long_term
            }}
            productType={safeAnalysis.product_category_type}
          />
        )}

        {/* 6. Layering Guide (NEW) */}
        {safeAnalysis.lifestyle_integration?.layering && (
          <ConsumerLayeringGuide
            layering={{
              applyBefore: safeAnalysis.lifestyle_integration.layering.apply_before,
              applyAfter: safeAnalysis.lifestyle_integration.layering.apply_after,
              waitTime: safeAnalysis.lifestyle_integration.layering.wait_time
            }}
            productName={productName}
          />
        )}

        {/* 7. How to Use (Enhanced) */}
        <ConsumerUsageGuide
          type="cosmetic"
          usageGuidelines={safeAnalysis.usage_guidelines}
          routineIntegration={safeAnalysis.lifestyle_integration?.routine_integration}
          storageRequirements={safeAnalysis.storage_requirements}
        />

        {/* 6. Watch Out */}
        <ConsumerWarningsCard
          type="cosmetic"
          warnings={safeAnalysis.warnings}
          allergenWarnings={safeAnalysis.ingredient_intelligence?.allergen_warnings}
        />

        {/* 7. Best For / Not For (NEW) */}
        <ConsumerBestFor
          skinTypeCompatibility={safeAnalysis.skin_type_compatibility}
          categoryType={safeAnalysis.product_category_type}
          productAttributes={safeAnalysis.product_attributes}
          comedogenicRating={safeAnalysis.comedogenic_rating}
        />

        {/* Ask Medikno Button */}
        {analysis.id && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="fixed bottom-20 left-0 right-0 px-4 z-10"
          >
            <div className="max-w-lg mx-auto">
              <AskCosmeticButton
                cosmeticName={productName}
                cosmeticAnalysisId={analysis.id}
                context={{
                  ingredients: safeAnalysis.ingredients,
                  warnings: safeAnalysis.warnings,
                  skinSafetyIndex: safeAnalysis.skin_safety_index,
                  comedogenicRating: safeAnalysis.comedogenic_rating,
                  skinCompatibility: safeAnalysis.skin_type_compatibility
                }}
              />
            </div>
          </motion.div>
        )}

        {/* Disclaimer */}
        <footer className="mt-8 pt-4 border-t border-border text-center text-xs text-muted-foreground">
          <p className="font-medium mb-1">Disclaimer</p>
          <p className="leading-relaxed">
            This analysis is for informational purposes only. Consult a dermatologist for personalized advice.
          </p>
          <p className="mt-2">&copy; {new Date().getFullYear()} Medikno</p>
        </footer>
      </main>
    </div>
  );
};