import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { SimplifiedCosmeticMetrics } from "@/components/reports/cosmetic/SimplifiedCosmeticMetrics";
import { SkinCompatibilityMatrix } from "@/components/reports/cosmetic/SkinCompatibilityMatrix";
import { PersonalizationTabContent } from "@/components/reports/cosmetic/PersonalizationTabContent";
import { ProductUsageDescription } from "@/components/reports/cosmetic/ProductUsageDescription";
import { AnalyticsCard } from "@/components/reports/analytics/AnalyticsCard";
import { IngredientsAndInfo } from "@/components/reports/IngredientsAndInfo";
import { SideEffectsContent } from "@/components/reports/SideEffectsContent";
import { 
  AgeSpecificSection,
  IngredientIntelligenceSection,
  AuthenticitySection,
  LifestyleIntegrationSection,
  ScientificAnalysisSection
} from "@/components/reports/cosmetic/EnhancedCosmeticSections";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { useReportLayout } from "@/hooks/useReportLayout";

import { 
  BarChart3, 
  Microscope, 
  Shield, 
  BookOpen, 
  AlertTriangle,
  User,
  Users,
  FlaskConical,
  Calendar,
  Award
} from "lucide-react";
import { CosmeticAnalysis } from "@/components/reports/types";
import { AskCosmeticButton } from "@/components/reports/cosmetic/AskCosmeticButton";
import { ReportErrorBoundary } from "@/components/reports/ReportErrorBoundary";

interface CosmeticReportProps {
  analysis: CosmeticAnalysis & {
    personalization_analysis?: any;
    user_profile_compatibility?: any;
    personalized_recommendations?: string[];
    personalized_warnings?: string[];
    product_category_type?: string;
    product_usage_description?: string;
    plain_english_explanations?: {
      skin_safety_explanation?: string;
      comedogenic_explanation?: string;
      environmental_explanation?: string;
      shelf_life_explanation?: string;
    };
    created_at?: string;
    id?: string;
  };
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
            <div className="flex items-center gap-2 mb-2 sm:mb-3 pb-1.5 sm:pb-2 border-b border-border">
                {Icon && <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />}
                <h2 className="text-base sm:text-lg font-bold text-foreground tracking-wide">{title}</h2>
            </div>
        )}
        {children}
    </motion.section>
);

export const CosmeticReport: React.FC<CosmeticReportProps> = ({ 
  analysis, 
  productName,
  imageUrl 
}) => {
  const { isSectionVisible, sectionLabel, setting } = useReportLayout('consumer', 'cosmetic');
  const { isMobile } = useMobileDetection();


  const safeAnalysis = {
    skin_safety_index: Math.max(analysis.skin_safety_index || 50, 1),
    comedogenic_rating: Math.max(analysis.comedogenic_rating || 2, 0),
    environmental_impact_score: Math.max(analysis.environmental_impact_score || 50, 1),
    shelf_life_stability: Math.max(analysis.shelf_life_stability || 12, 1),
    skin_type_compatibility: analysis.skin_type_compatibility || {
      dry: false, oily: false, sensitive: false, combination: false
    },
    ingredients: analysis.ingredients || [],
    warnings: analysis.warnings || [],
    usage_guidelines: analysis.usage_guidelines || "No specific usage guidelines available.",
    storage_requirements: analysis.storage_requirements || "Store in a cool, dry place.",
    ...analysis
  };

  const getComedogenicDescription = (rating: number) => {
    if (rating <= 1) return 'Very unlikely to clog pores - Safe for all skin types';
    if (rating <= 2) return 'Low chance of clogging pores - Generally safe for most skin types';
    if (rating <= 3) return 'May clog pores - Use with caution if you have oily or acne-prone skin';
    if (rating <= 4) return 'High chance of clogging pores - Not recommended for oily or acne-prone skin';
    return 'Very high risk of clogging pores - May cause breakouts';
  };

  const hasPersonalization = analysis.personalization_analysis || 
                           analysis.user_profile_compatibility ||
                           (analysis.personalized_recommendations && analysis.personalized_recommendations.length > 0) ||
                           (analysis.personalized_warnings && analysis.personalized_warnings.length > 0);

  return (
    <ReportErrorBoundary>
      <div className="bg-muted print:bg-white px-2 sm:px-4 pt-0 pb-3 sm:pt-0 sm:pb-6">
        <main className="w-full max-w-7xl mx-auto print:py-0">
          <div className="bg-card p-2 sm:p-4 md:p-6 shadow-lg rounded-xl print:shadow-none" id="analysis-report">
            
            {/* Product Usage Description - No duplicate header/image */}
            {isSectionVisible('header') && analysis.product_usage_description && (
              <ProductUsageDescription 
                description={analysis.product_usage_description}
                isInferred={false}
              />
            )}
            
            {isSectionVisible('scores') && (
              <div className="mt-2 sm:mt-3">
                <SimplifiedCosmeticMetrics
                  skinSafetyIndex={safeAnalysis.skin_safety_index}
                  comedogenicRating={safeAnalysis.comedogenic_rating}
                  environmentalScore={safeAnalysis.environmental_impact_score}
                  shelfLifeStability={safeAnalysis.shelf_life_stability}
                  explanations={safeAnalysis.plain_english_explanations}
                />
              </div>
            )}

            {/* Ask Medikno Button */}
            {setting('show_ask_medikno', true) && analysis.id && (
              <div className="mt-3 sm:mt-4 flex justify-center">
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
            )}

            <div className="space-y-3 sm:space-y-4 lg:space-y-5 mt-3 sm:mt-4">
              
              {isSectionVisible('compatibility') && (
                <>
                  <SectionWrapper title={sectionLabel('compatibility', 'Overview')} icon={BarChart3} delay={0.1}>
                    <SkinCompatibilityMatrix compatibility={safeAnalysis.skin_type_compatibility} />
                  </SectionWrapper>

                  <SectionWrapper title="Detailed Analysis" icon={Microscope} delay={0.2}>
                    <AnalyticsCard 
                      skinCompatibilityScore={75}
                      comedogenicRating={safeAnalysis.comedogenic_rating}
                      getComedogenicDescription={getComedogenicDescription}
                      irritationRisk={Math.max(100 - (safeAnalysis.skin_safety_index || 50), 10)}
                      stabilityScore={safeAnalysis.shelf_life_stability > 24 ? 100 : 
                        Math.max(((safeAnalysis.shelf_life_stability || 12) / 24) * 100, 25)}
                    />
                  </SectionWrapper>
                </>
              )}

              {isSectionVisible('personalized') && (
                <>
                  {hasPersonalization && (
                    <SectionWrapper title={sectionLabel('personalized', 'Personalized For You')} icon={User} delay={0.3}>
                      <PersonalizationTabContent 
                        personalizationData={{
                          personalization_analysis: analysis.personalization_analysis,
                          user_profile_compatibility: analysis.user_profile_compatibility,
                          personalized_recommendations: analysis.personalized_recommendations,
                          personalized_warnings: analysis.personalized_warnings,
                          product_category_type: analysis.product_category_type
                        }}
                        itemVariants={{
                          hidden: { opacity: 0, y: 20 },
                          show: { opacity: 1, y: 0 }
                        }}
                      />
                    </SectionWrapper>
                  )}

                  <SectionWrapper title="Age-Specific Guidance" icon={Users} delay={0.35}>
                    <AgeSpecificSection analysis={safeAnalysis} />
                  </SectionWrapper>

                  <SectionWrapper title="Lifestyle Integration" icon={Calendar} delay={0.5}>
                    <LifestyleIntegrationSection analysis={safeAnalysis} />
                  </SectionWrapper>
                </>
              )}

              {isSectionVisible('ingredients') && (
                <>
                  <SectionWrapper title={sectionLabel('ingredients', 'Ingredient Intelligence')} icon={FlaskConical} delay={0.4}>
                    <IngredientIntelligenceSection analysis={safeAnalysis} />
                  </SectionWrapper>

                  <SectionWrapper title="Authenticity Verification" icon={Shield} delay={0.45}>
                    <AuthenticitySection analysis={safeAnalysis} />
                  </SectionWrapper>

                  <SectionWrapper title="Scientific & Regulatory" icon={Award} delay={0.55}>
                    <ScientificAnalysisSection analysis={safeAnalysis} />
                  </SectionWrapper>

                  <SectionWrapper title="Ingredients" icon={BookOpen} delay={0.6}>
                    <IngredientsAndInfo 
                      ingredients={safeAnalysis.ingredients} 
                      reportId={undefined}
                      category="cosmetic"
                    />
                  </SectionWrapper>
                </>
              )}

              {isSectionVisible('warnings') && (
                <SectionWrapper title={sectionLabel('warnings', 'Warnings & Guidelines')} icon={AlertTriangle} delay={0.65}>
                  <Card className="border-border shadow-sm">
                    <CardContent className="p-3 sm:p-4 lg:p-4">
                      <SideEffectsContent warnings={safeAnalysis.warnings} />
                      
                      <div className="mt-4 sm:mt-5 space-y-3 sm:space-y-4">
                        <div>
                          <h3 className="text-base sm:text-lg font-semibold mb-2 sm:mb-3 text-foreground">Usage Guidelines</h3>
                          <p className="text-sm text-muted-foreground whitespace-pre-line bg-muted p-3 sm:p-4 rounded-lg">
                            {safeAnalysis.usage_guidelines}
                          </p>
                        </div>
                        
                        <div>
                          <h3 className="text-base sm:text-lg font-semibold mb-2 sm:mb-3 text-foreground">Storage Requirements</h3>
                          <p className="text-sm text-muted-foreground bg-muted p-3 sm:p-4 rounded-lg">
                            {safeAnalysis.storage_requirements}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </SectionWrapper>
              )}
            </div>

            {/* MediKno Disclaimer */}
            {isSectionVisible('disclaimer') && (
              <footer className="mt-8 pt-4 border-t border-border text-center text-xs text-muted-foreground print:mt-8">
                <p className="font-bold mb-2">{sectionLabel('disclaimer', 'Disclaimer')}</p>
                <p className="mb-4 max-w-4xl mx-auto leading-relaxed">
                  This report is generated by MediKno AI and is intended for informational purposes only. It is not a substitute for professional medical advice, diagnosis, or treatment.
                </p>
                <p>&copy; {new Date().getFullYear()} MediKno. All rights reserved.</p>
              </footer>
            )}
          </div>
        </main>
      </div>
    </ReportErrorBoundary>
  );
};

