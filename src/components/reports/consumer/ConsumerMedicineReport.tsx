import React from "react";
import { ConsumerProductHeader } from "./ConsumerProductHeader";
import { ConsumerQuickVerdict } from "./ConsumerQuickVerdict";
import { ConsumerUsageGuide } from "./ConsumerUsageGuide";
import { ConsumerSideEffects } from "./ConsumerSideEffects";
import { ConsumerFoodRestrictions } from "./ConsumerFoodRestrictions";
import { ConsumerWarningsCard } from "./ConsumerWarningsCard";
import { ConsumerGenericAlternatives } from "./ConsumerGenericAlternatives";
import { ConsumerCommonUses } from "./ConsumerCommonUses";
import { ConsumerWhenToSeeDoctor } from "./ConsumerWhenToSeeDoctor";
import { MedicineAnalysis } from "@/integrations/supabase/types/analysis-types";

interface ConsumerMedicineReportProps {
  analysis: MedicineAnalysis;
  productName: string;
  imageUrl: string | null;
}

export const ConsumerMedicineReport: React.FC<ConsumerMedicineReportProps> = ({
  analysis,
  productName,
  imageUrl
}) => {
  // Safe defaults
  const safetyScore = analysis.safety_score || 0;
  const authenticityScore = analysis.authenticity_score || 0;
  const isAuthentic = authenticityScore >= 70;

  return (
    <div className="min-h-screen bg-background">
      <main className="max-w-lg mx-auto px-3 py-4 pb-24 space-y-4">
        
        {/* 1. Product Header (Enhanced) */}
        <ConsumerProductHeader
          productName={productName}
          imageUrl={imageUrl}
          category="medicine"
          dosageForm={analysis.dosage_form || undefined}
          expiryDate={analysis.expiry_date}
          analysisDate={analysis.created_at}
          storageRequirements={analysis.storage_requirements || undefined}
        />

        {/* 2. Safety at a Glance - Hero Section */}
        <ConsumerQuickVerdict
          type="medicine"
          safetyScore={safetyScore}
          isAuthentic={isAuthentic}
          authenticityConfidence={authenticityScore}
        />

        {/* 6. Important Warnings */}
        <ConsumerWarningsCard
          type="medicine"
          warnings={analysis.warnings || []}
          specialConsiderations={analysis.special_considerations}
          drugInteractions={analysis.comprehensive_drug_interactions?.slice(0, 3).map(i => ({
            drug_name: i.interacting_substance,
            severity: i.severity_level,
            description: i.mechanism
          }))}
        />

        {/* 3. Common Use Cases (NEW - Knowledge-based) */}
        {analysis.common_use_cases && (analysis.common_use_cases as string[]).length > 0 && (
          <ConsumerCommonUses
            uses={analysis.common_use_cases as string[]}
            medicineName={productName}
          />
        )}

        {/* 4. How to Take (Enhanced) */}
        <ConsumerUsageGuide
          type="medicine"
          timingGuidance={analysis.timing_guidance}
          storageRequirements={analysis.storage_requirements || undefined}
        />

        {/* 4. Side Effects (NEW) */}
        {analysis.side_effects && (
          <ConsumerSideEffects
            sideEffects={analysis.side_effects}
          />
        )}

        {/* 5. Avoid Mixing (Food/Drug Restrictions) */}
        {analysis.special_considerations && analysis.special_considerations.length > 0 && (
          <ConsumerFoodRestrictions
            specialConsiderations={{
              pregnancy_warning: analysis.special_considerations.find(c => c.type === "pregnancy")?.message,
              breastfeeding_warning: analysis.special_considerations.find(c => c.type === "breastfeeding")?.message,
              driving_warning: analysis.special_considerations.find(c => c.type === "driving")?.message,
              alcohol_warning: analysis.special_considerations.find(c => c.type === "alcohol")?.message,
              children_warning: analysis.special_considerations.find(c => c.type === "children")?.message,
              elderly_warning: analysis.special_considerations.find(c => c.type === "elderly")?.message,
            }}
          />
        )}

        {/* 8. When to See Doctor (NEW - Knowledge-based) */}
        {analysis.side_effects?.severe_warning_signs && analysis.side_effects.severe_warning_signs.length > 0 && (
          <ConsumerWhenToSeeDoctor
            warningSignsToWatch={analysis.side_effects.severe_warning_signs}
            medicineName={productName}
          />
        )}

        {/* 9. Save Money with Generics */}
        <ConsumerGenericAlternatives
          alternatives={analysis.generic_alternatives?.map(g => ({
            name: g.brand_name,
            manufacturer: g.manufacturer,
            price_inr: g.price_range_inr,
            availability: g.availability
          })) || []}
          currentMedicineName={productName}
        />

        {/* Disclaimer */}
        <footer className="mt-8 pt-4 border-t border-border text-center text-xs text-muted-foreground">
          <p className="font-medium mb-1">Disclaimer</p>
          <p className="leading-relaxed">
            This analysis is for informational purposes only. Always consult a doctor or pharmacist before taking medication.
          </p>
          <p className="mt-2">&copy; {new Date().getFullYear()} Medikno</p>
        </footer>
      </main>
    </div>
  );
};