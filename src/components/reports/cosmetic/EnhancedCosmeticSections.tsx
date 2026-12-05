import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Users, 
  Microscope, 
  Shield, 
  Calendar,
  Lightbulb,
  AlertTriangle,
  FlaskConical,
  Target,
  Star,
  CheckCircle,
  Clock
} from "lucide-react";

interface SectionWrapperProps {
  title: string;
  icon: React.ComponentType<any>;
  children: React.ReactNode;
  delay?: number;
}

const SectionWrapper: React.FC<SectionWrapperProps> = ({ title, icon: Icon, children, delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.5 }}
    className="mb-8"
  >
    <div className="flex items-center gap-3 mb-4">
      <div className="p-2 bg-gradient-to-br from-primary/10 to-primary/5 rounded-lg">
        <Icon className="h-6 w-6 text-primary" />
      </div>
      <h3 className="text-xl font-bold text-gray-900">{title}</h3>
    </div>
    {children}
  </motion.div>
);

interface AgeSpecificSectionProps {
  analysis: any;
}

export const AgeSpecificSection: React.FC<AgeSpecificSectionProps> = ({ analysis }) => {
  const ageAnalysis = analysis?.age_specific_analysis;
  if (!ageAnalysis || typeof ageAnalysis !== 'object') {
    return null;
  }

  const ageGroups = [
    { key: 'teens', label: 'Teens (13-19)', icon: Users },
    { key: 'young_adults', label: 'Young Adults (20-30)', icon: Users },
    { key: 'mature_adults', label: 'Mature Adults (31-50)', icon: Users },
    { key: 'seniors', label: 'Seniors (50+)', icon: Users }
  ];

  return (
    <SectionWrapper title="Age-Specific Guidance" icon={Calendar}>
      <div className="grid gap-4">
        {ageGroups.map(({ key, label, icon: GroupIcon }) => {
          const guidance = ageAnalysis[key];
          if (!guidance) return null;

          return (
            <Card key={key} className="border-none shadow-sm bg-gradient-to-r from-blue-50 to-indigo-50">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <GroupIcon className="h-5 w-5 text-blue-600 mt-1 flex-shrink-0" />
                  <div>
                    <h4 className="font-semibold text-blue-900 mb-1">{label}</h4>
                    {guidance.recommendations && guidance.recommendations.length > 0 && (
                      <div className="mb-2">
                        <p className="text-xs font-medium text-blue-700 mb-1">Recommendations:</p>
                        {guidance.recommendations.map((rec: string, idx: number) => (
                          <p key={idx} className="text-sm text-blue-800">• {rec}</p>
                        ))}
                      </div>
                    )}
                    {guidance.warnings && guidance.warnings.length > 0 && (
                      <div className="mb-2">
                        <p className="text-xs font-medium text-orange-700 mb-1">Warnings:</p>
                        {guidance.warnings.map((warning: string, idx: number) => (
                          <p key={idx} className="text-sm text-orange-800">⚠ {warning}</p>
                        ))}
                      </div>
                    )}
                    {guidance.suitability_score && (
                      <p className="text-xs text-blue-600 font-medium">
                        Suitability Score: {guidance.suitability_score}%
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
        
        {/* Pregnancy Safety Section */}
        {ageAnalysis.pregnancy_safety && (
          <Card className="border-none shadow-sm bg-gradient-to-r from-pink-50 to-rose-50">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-pink-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-pink-900 mb-1">Pregnancy & Breastfeeding</h4>
                  <p className="text-sm text-pink-800 mb-2">
                    {ageAnalysis.pregnancy_safety.safe ? 'Generally safe during pregnancy' : 'Consult healthcare provider'}
                  </p>
                  {ageAnalysis.pregnancy_safety.warnings && ageAnalysis.pregnancy_safety.warnings.length > 0 && (
                    <div>
                      {ageAnalysis.pregnancy_safety.warnings.map((warning: string, idx: number) => (
                        <p key={idx} className="text-sm text-pink-800">⚠ {warning}</p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </SectionWrapper>
  );
};

interface IngredientIntelligenceSectionProps {
  analysis: any;
}

export const IngredientIntelligenceSection: React.FC<IngredientIntelligenceSectionProps> = ({ analysis }) => {
  const ingredientData = analysis?.ingredient_intelligence;
  if (!ingredientData || typeof ingredientData !== 'object') {
    return null;
  }

  return (
    <SectionWrapper title="Ingredient Intelligence" icon={Microscope}>
      <div className="space-y-4">
        {ingredientData.active_ingredients && Array.isArray(ingredientData.active_ingredients) && (
          <Card className="border-none shadow-sm bg-gradient-to-r from-green-50 to-emerald-50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Star className="h-5 w-5 text-emerald-600" />
                Active Ingredients
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {ingredientData.active_ingredients.map((ingredient: any, index: number) => (
                  <div key={index} className="bg-white p-3 rounded-lg border border-emerald-100">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 font-medium">
                        {ingredient.name}
                      </Badge>
                      {ingredient.concentration && (
                        <span className="text-xs text-emerald-600">({ingredient.concentration})</span>
                      )}
                    </div>
                    {ingredient.benefits && Array.isArray(ingredient.benefits) && (
                      <div className="text-xs text-gray-600">
                        Benefits: {ingredient.benefits.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {ingredientData.allergen_warnings && Array.isArray(ingredientData.allergen_warnings) && ingredientData.allergen_warnings.length > 0 && (
          <Card className="border-none shadow-sm bg-gradient-to-r from-orange-50 to-red-50">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-orange-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-orange-900 mb-2">Allergen Warnings</h4>
                  <div className="flex flex-wrap gap-2">
                    {ingredientData.allergen_warnings.map((allergen: string, index: number) => (
                      <Badge key={index} variant="destructive" className="bg-orange-100 text-orange-800">
                        {allergen}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {ingredientData.clean_beauty_score && (
          <Card className="border-none shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">Clean Beauty Score</h4>
                  <p className="text-sm text-gray-700">{ingredientData.clean_beauty_score}/100</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {ingredientData.potential_sensitizers && Array.isArray(ingredientData.potential_sensitizers) && ingredientData.potential_sensitizers.length > 0 && (
          <Card className="border-none shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <FlaskConical className="h-5 w-5 text-purple-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">Potential Sensitizers</h4>
                  <div className="flex flex-wrap gap-2">
                    {ingredientData.potential_sensitizers.map((sensitizer: string, index: number) => (
                      <Badge key={index} variant="secondary" className="bg-purple-100 text-purple-800">
                        {sensitizer}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </SectionWrapper>
  );
};

interface AuthenticitySectionProps {
  analysis: any;
}

export const AuthenticitySection: React.FC<AuthenticitySectionProps> = ({ analysis }) => {
  const authenticityData = analysis?.authenticity_verification;
  if (!authenticityData || typeof authenticityData !== 'object') {
    return null;
  }

  const confidenceScore = authenticityData.confidence_score || 75;
  const getConfidenceColor = (score: number) => {
    if (score >= 80) return 'text-green-600 bg-green-50';
    if (score >= 60) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  return (
    <SectionWrapper title="Authenticity Verification" icon={Shield}>
      <div className="space-y-4">
        <Card className="border-none shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-gray-900">Authenticity Confidence</h4>
              <Badge className={`${getConfidenceColor(confidenceScore)} border-0`}>
                {confidenceScore}% Confidence
              </Badge>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-gradient-to-r from-blue-500 to-green-500 h-2 rounded-full" 
                style={{ width: `${confidenceScore}%` }}
              ></div>
            </div>
          </CardContent>
        </Card>

        {authenticityData.packaging_quality && (
          <Card className="border-none shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Shield className="h-5 w-5 text-blue-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">Packaging Quality</h4>
                  <p className="text-sm text-gray-700">{authenticityData.packaging_quality}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {authenticityData.security_features && (
          <Card className="border-none shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">Security Features</h4>
                  <p className="text-sm text-gray-700">{authenticityData.security_features}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </SectionWrapper>
  );
};

interface LifestyleIntegrationSectionProps {
  analysis: any;
}

export const LifestyleIntegrationSection: React.FC<LifestyleIntegrationSectionProps> = ({ analysis }) => {
  const lifestyleData = analysis?.lifestyle_integration;
  if (!lifestyleData || typeof lifestyleData !== 'object') {
    return null;
  }

  return (
    <SectionWrapper title="Lifestyle Integration" icon={Target}>
      <div className="space-y-4">
        {lifestyleData.routine_integration && (
          <Card className="border-none shadow-sm bg-gradient-to-r from-purple-50 to-pink-50">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Clock className="h-5 w-5 text-purple-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-purple-900 mb-1">Routine Integration</h4>
                  {lifestyleData.routine_integration.morning && lifestyleData.routine_integration.morning.length > 0 && (
                    <div className="mb-2">
                      <p className="text-xs font-medium text-purple-700">Morning:</p>
                      {lifestyleData.routine_integration.morning.map((item: string, idx: number) => (
                        <p key={idx} className="text-sm text-purple-800">• {item}</p>
                      ))}
                    </div>
                  )}
                  {lifestyleData.routine_integration.evening && lifestyleData.routine_integration.evening.length > 0 && (
                    <div className="mb-2">
                      <p className="text-xs font-medium text-purple-700">Evening:</p>
                      {lifestyleData.routine_integration.evening.map((item: string, idx: number) => (
                        <p key={idx} className="text-sm text-purple-800">• {item}</p>
                      ))}
                    </div>
                  )}
                  {lifestyleData.routine_integration.frequency && (
                    <p className="text-sm text-purple-800">
                      <span className="font-medium">Frequency:</span> {lifestyleData.routine_integration.frequency}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {lifestyleData.seasonal_usage && (
          <Card className="border-none shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Target className="h-5 w-5 text-indigo-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">Seasonal Usage</h4>
                  {lifestyleData.seasonal_usage.summer && lifestyleData.seasonal_usage.summer.length > 0 && (
                    <div className="mb-2">
                      <p className="text-xs font-medium text-gray-700">Summer:</p>
                      {lifestyleData.seasonal_usage.summer.map((item: string, idx: number) => (
                        <p key={idx} className="text-sm text-gray-600">☀️ {item}</p>
                      ))}
                    </div>
                  )}
                  {lifestyleData.seasonal_usage.winter && lifestyleData.seasonal_usage.winter.length > 0 && (
                    <div className="mb-2">
                      <p className="text-xs font-medium text-gray-700">Winter:</p>
                      {lifestyleData.seasonal_usage.winter.map((item: string, idx: number) => (
                        <p key={idx} className="text-sm text-gray-600">❄️ {item}</p>
                      ))}
                    </div>
                  )}
                  {lifestyleData.seasonal_usage.year_round && lifestyleData.seasonal_usage.year_round.length > 0 && (
                    <div className="mb-2">
                      <p className="text-xs font-medium text-gray-700">Year Round:</p>
                      {lifestyleData.seasonal_usage.year_round.map((item: string, idx: number) => (
                        <p key={idx} className="text-sm text-gray-600">🌿 {item}</p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {lifestyleData.makeup_compatibility && (
          <Card className="border-none shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Lightbulb className="h-5 w-5 text-amber-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">Makeup Compatibility</h4>
                  {lifestyleData.makeup_compatibility.wait_times && (
                    <p className="text-sm text-gray-700 mb-1">
                      <span className="font-medium">Wait Time:</span> {lifestyleData.makeup_compatibility.wait_times}
                    </p>
                  )}
                  {lifestyleData.makeup_compatibility.layering_order && (
                    <p className="text-sm text-gray-700 mb-1">
                      <span className="font-medium">Layering:</span> {lifestyleData.makeup_compatibility.layering_order}
                    </p>
                  )}
                  {lifestyleData.makeup_compatibility.primer_effects && (
                    <p className="text-sm text-gray-700">
                      <span className="font-medium">Primer Effects:</span> {lifestyleData.makeup_compatibility.primer_effects}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </SectionWrapper>
  );
};

interface ScientificAnalysisSectionProps {
  analysis: any;
}

export const ScientificAnalysisSection: React.FC<ScientificAnalysisSectionProps> = ({ analysis }) => {
  const scientificData = analysis?.scientific_analysis;
  if (!scientificData || typeof scientificData !== 'object') {
    return null;
  }

  return (
    <SectionWrapper title="Scientific & Regulatory Analysis" icon={FlaskConical}>
      <div className="space-y-4">
        {scientificData.ph_level && (
          <Card className="border-none shadow-sm bg-gradient-to-r from-cyan-50 to-blue-50">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <FlaskConical className="h-5 w-5 text-cyan-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-cyan-900 mb-1">pH Level</h4>
                  <p className="text-sm text-cyan-800">{scientificData.ph_level}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {scientificData.clinical_claims && Array.isArray(scientificData.clinical_claims) && scientificData.clinical_claims.length > 0 && (
          <Card className="border-none shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-gray-900 mb-2">Clinical Claims</h4>
                  {scientificData.clinical_claims.map((claim: string, idx: number) => (
                    <p key={idx} className="text-sm text-gray-700 mb-1">• {claim}</p>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {scientificData.regulatory_compliance && Array.isArray(scientificData.regulatory_compliance) && scientificData.regulatory_compliance.length > 0 && (
          <Card className="border-none shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Shield className="h-5 w-5 text-gray-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-gray-900 mb-2">Regulatory Compliance</h4>
                  {scientificData.regulatory_compliance.map((compliance: string, idx: number) => (
                    <p key={idx} className="text-sm text-gray-700 mb-1">✓ {compliance}</p>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {scientificData.certifications && Array.isArray(scientificData.certifications) && scientificData.certifications.length > 0 && (
          <Card className="border-none shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Star className="h-5 w-5 text-amber-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-gray-900 mb-2">Certifications</h4>
                  {scientificData.certifications.map((cert: string, idx: number) => (
                    <Badge key={idx} variant="secondary" className="mr-2 mb-1 bg-amber-100 text-amber-800">
                      {cert}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {scientificData.dermatologist_tested !== undefined && (
          <Card className="border-none shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Microscope className="h-5 w-5 text-green-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1">Dermatological Testing</h4>
                  <p className="text-sm text-gray-700">
                    {scientificData.dermatologist_tested ? 'Dermatologist tested' : 'No dermatological testing information available'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </SectionWrapper>
  );
};