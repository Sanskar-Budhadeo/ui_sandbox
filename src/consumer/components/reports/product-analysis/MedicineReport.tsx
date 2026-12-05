import React from "react";
import { motion } from "framer-motion";
import { MedicineMetricsCard } from "@/components/reports/medicine/MedicineMetricsCard";
import { SafetyMatrix } from "@/components/reports/medicine/SafetyMatrix";
import { MedicineRadarChart } from "@/components/reports/medicine/MedicineRadarChart";
import { ProductAttributesCard } from "@/components/reports/medicine/ProductAttributesCard";
import { CounterfeitAnalysisCard } from "@/components/reports/medicine/CounterfeitAnalysisCard";
import { UserFriendlyScoreCard } from "@/components/reports/medicine/UserFriendlyScoreCard";
import { ConsolidatedWarningsCard } from "@/components/reports/medicine/ConsolidatedWarningsCard";
import { CostBreakdownCard } from "@/components/reports/medicine/CostBreakdownCard";
import { LifestyleImpactCard } from "@/components/reports/medicine/LifestyleImpactCard";
import { AskAIButton } from "@/components/reports/medicine/AskAIButton";
import { MedicineComparisonCard } from "@/components/reports/medicine/MedicineComparisonCard";
import { MedicalTooltip } from "@/components/reports/medicine/MedicalTooltip";
import { IngredientsAndInfo } from "@/components/reports/IngredientsAndInfo";
import { DrugInteractionCard } from "@/components/reports/medicine/DrugInteractionCard";
import { DrugInteractionCard as EnhancedDrugInteractionCard } from "@/components/reports/medicine/EnhancedTimingGuidance";
import { CompactScoreBar } from "@/components/reports/medicine/CompactScoreBar";
import { GenericAlternativesCard } from "@/components/reports/medicine/GenericAlternativesCard";
import { ReportErrorBoundary } from "@/components/reports/ReportErrorBoundary";
import { 
  BarChart3, 
  Package, 
  BookOpen, 
  AlertTriangle,
  Clock,
  Shield,
  Heart,
  CheckCircle,
  TrendingUp,
  HelpCircle,
  Lightbulb,
  DollarSign,
  Zap,
  Briefcase
} from "lucide-react";
import { MedicineAnalysis } from "@/integrations/supabase/types/analysis-types";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { useReportLayout } from "@/hooks/useReportLayout";


interface MedicineReportProps {
  analysis: MedicineAnalysis;
  productName: string;
  imageUrl: string | null;
}

const SectionWrapper: React.FC<{ children: React.ReactNode, title?: string, icon?: React.ElementType, delay?: number }> = ({ children, title, icon: Icon, delay = 0.1 }) => (
    <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.5, delay }}
        className="w-full"
    >
        {title && (
            <div className="flex items-center gap-3 mb-4 sm:mb-6 pb-2 border-b border-border">
                {Icon && <Icon className="h-5 w-5 sm:h-6 sm:w-6 text-muted-foreground" />}
                <h2 className="text-lg sm:text-xl font-bold text-foreground tracking-wide">{title}</h2>
            </div>
        )}
        {children}
    </motion.section>
);

export const MedicineReport: React.FC<MedicineReportProps> = ({
  analysis,
  productName,
  imageUrl,
}) => {
  const { isSectionVisible, sectionLabel, setting } = useReportLayout('consumer', 'medicine');
  const { isMobile } = useMobileDetection();

  const safetyScore = analysis.safety_score || 0;
  const authenticityScore = analysis.authenticity_score || 0;
  const usageComplexityScore = analysis.usage_complexity_score || 0;
  const riskFactorRating = analysis.risk_factor_rating || 0;

  return (
    <ReportErrorBoundary>
      <div className="min-h-screen bg-muted print:bg-white">
        <main className={`w-full max-w-5xl mx-auto print:py-0 ${isMobile ? 'px-3 pt-0 pb-4' : 'px-4 py-6'}`}>
          <div className={`bg-card shadow-lg print:shadow-none ${isMobile ? 'rounded-2xl p-4 mb-6' : 'rounded-xl p-6 md:p-8'}`}>
            
            {/* Compact Score Overview - No duplicate header */}
            {isSectionVisible('scores') && (
              <SectionWrapper title={sectionLabel('scores', 'Medicine Safety Overview')} icon={HelpCircle} delay={0}>
                <div className="flex justify-between items-center mb-3">
                  <p className="text-sm text-muted-foreground">
                    Quick overview of safety and usage scores
                  </p>
                  {setting('show_ask_medikno', true) && (
                    <AskAIButton 
                      productName={productName}
                      medicineAnalysisId={analysis.id}
                      category="medicine"
                      context={{
                        ingredients: analysis.ingredients || [],
                        warnings: analysis.warnings || [],
                        dosageForm: analysis.dosage_form,
                        safetyScore: safetyScore,
                        hasInteractions: (analysis.comprehensive_drug_interactions?.length || 0) > 0,
                        hasGenerics: (analysis.generic_alternatives?.length || 0) > 0
                      }}
                    />
                  )}
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <CompactScoreBar
                    title="Safety Score"
                    score={safetyScore}
                    icon={<Shield className="h-4 w-4 text-scoring-excellent" />}
                    explanation={analysis.plain_english_explanations?.safety_explanation}
                  />
                  <CompactScoreBar
                    title="Authenticity"
                    score={authenticityScore}
                    icon={<CheckCircle className="h-4 w-4 text-primary" />}
                    explanation={analysis.plain_english_explanations?.authenticity_explanation}
                  />
                  <CompactScoreBar
                    title="Usage Complexity"
                    score={usageComplexityScore}
                    icon={<TrendingUp className="h-4 w-4 text-category-medicine" />}
                    explanation={analysis.plain_english_explanations?.complexity_explanation}
                  />
                  <CompactScoreBar
                    title="Risk Factor"
                    score={riskFactorRating}
                    icon={<Heart className="h-4 w-4 text-scoring-poor" />}
                    explanation={analysis.plain_english_explanations?.risk_explanation}
                  />
                </div>
              </SectionWrapper>
            )}

            {/* Safety Guide */}
            {isSectionVisible('usage') && (
              <SectionWrapper title={sectionLabel('usage', '⚠️ Safety Guide')} icon={Shield} delay={0.1}>
                <ConsolidatedWarningsCard
                  warnings={analysis.warnings || []}
                  drugInteractions={analysis.drug_interactions || []}
                  usageGuidelines={analysis.usage_guidelines}
                  storageRequirements={analysis.storage_requirements}
                  specialConsiderations={analysis.special_considerations}
                  timingGuidance={analysis.timing_guidance}
                  medicineName={productName}
                />
              </SectionWrapper>
            )}

            {/* Enhanced Drug Interactions */}
            {isSectionVisible('interactions') && (
              <SectionWrapper title={sectionLabel('interactions', '⚠️ Drug Interactions')} icon={AlertTriangle} delay={0.2}>
                <EnhancedDrugInteractionCard
                  interactions={analysis.comprehensive_drug_interactions || []}
                  medicineName={productName}
                />
              </SectionWrapper>
            )}

            <div className={`${isMobile ? 'space-y-4' : 'space-y-6'} ${isMobile ? 'mt-4' : 'mt-6'}`}>
              
              {/* Generic Alternatives */}
              {isSectionVisible('alternatives') && (
                <SectionWrapper title={sectionLabel('alternatives', '💰 Save Money with Generics')} icon={DollarSign} delay={0.3}>
                  <GenericAlternativesCard
                    alternatives={analysis.generic_alternatives || []}
                    currentMedicine={productName}
                  />
                </SectionWrapper>
              )}

              {/* Compact Information Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Cost Information */}
                <SectionWrapper title="💰 Cost Information" icon={DollarSign} delay={0.4}>
                  <CostBreakdownCard
                    medicineName={productName}
                    costInformation={analysis.cost_information}
                    ingredients={analysis.ingredients}
                  />
                </SectionWrapper>

                {/* Lifestyle Impact */}
                <SectionWrapper title="🌟 Daily Life Impact" icon={Briefcase} delay={0.5}>
                  <LifestyleImpactCard
                    lifestyleImpact={analysis.lifestyle_impact}
                    drugInteractions={analysis.drug_interactions}
                    medicineName={productName}
                  />
                </SectionWrapper>
              </div>

              {/* Product Verification */}
              {isSectionVisible('side_effects') && (
                <SectionWrapper title={sectionLabel('side_effects', '🔍 Product Verification')} icon={Package} delay={0.6}>
                  <div className={`grid grid-cols-1 ${isMobile ? 'gap-3' : 'lg:grid-cols-2 gap-4'}`}>
                    <ProductAttributesCard 
                      productAttributes={analysis.product_attributes || { positive: [], negative: [] }}
                    />
                    <CounterfeitAnalysisCard
                      counterfeitIndicators={analysis.counterfeit_indicators || {}}
                      authenticityScore={authenticityScore}
                    />
                  </div>
                </SectionWrapper>
              )}

              {/* Ingredients */}
              {isSectionVisible('storage') && (
                <SectionWrapper title={sectionLabel('storage', '📋 Ingredients')} icon={BookOpen} delay={0.7}>
                  <IngredientsAndInfo 
                    ingredients={analysis.ingredients || []} 
                    reportId={undefined}
                    category="medicine"
                  />
                </SectionWrapper>
              )}
            </div>

            {/* Medikno Disclaimer */}
            {isSectionVisible('disclaimer') && (
              <footer className={`${isMobile ? 'mt-8 pt-4' : 'mt-16 pt-6'} border-t border-border text-center text-xs text-muted-foreground print:mt-8`}>
                <p className="font-bold mb-2">{sectionLabel('disclaimer', 'Disclaimer')}</p>
                <p className={`mb-4 max-w-4xl mx-auto leading-relaxed ${isMobile ? 'text-left' : ''}`}>
                  This report is generated by Medikno AI and is intended for informational purposes only. It is not a substitute for professional medical advice, diagnosis, or treatment.
                </p>
                <p>&copy; {new Date().getFullYear()} Medikno. All rights reserved.</p>
              </footer>
            )}
          </div>
        </main>
      </div>
    </ReportErrorBoundary>
  );
};

