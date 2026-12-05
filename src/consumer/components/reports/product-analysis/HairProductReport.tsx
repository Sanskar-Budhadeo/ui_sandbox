import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, XCircle, AlertTriangle, Sparkles, Droplet, Shield, Zap } from 'lucide-react';
import { ScoreCard } from '../shared/ScoreCard';
import { Progress } from '@/components/ui/progress';
import { useReportLayout } from '@/hooks/useReportLayout';


interface HairProductReportProps {
  analysis: any;
  productName: string;
  imageUrl?: string | null;
}

export const HairProductReport: React.FC<HairProductReportProps> = ({
  analysis,
  productName,
  imageUrl
}) => {
  const { isSectionVisible, sectionLabel } = useReportLayout('consumer', 'hair_product');
  const hasPersonalization = analysis.personalized_compatibility_score !== null;


  const getCompatibilityBadge = (score: number | null) => {
    if (score === null) return { label: 'Not Personalized', color: 'bg-gray-500' };
    if (score >= 85) return { label: 'Highly Recommended', color: 'bg-green-500' };
    if (score >= 60) return { label: 'Good Match', color: 'bg-blue-500' };
    if (score >= 30) return { label: 'Use with Caution', color: 'bg-amber-500' };
    return { label: 'Not Recommended', color: 'bg-red-500' };
  };

  const getProteinMoistureLabel = (score: number) => {
    if (score < 30) return 'Protein-Heavy';
    if (score < 45) return 'Balanced (Protein-Rich)';
    if (score < 55) return 'Perfectly Balanced';
    if (score < 70) return 'Balanced (Moisture-Rich)';
    return 'Moisture-Heavy';
  };

  const compatibilityBadge = getCompatibilityBadge(analysis.personalized_compatibility_score);

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-6">
      {/* Personalized Match Section */}
      {isSectionVisible('personalized_match') && hasPersonalization && (
        <Card className="border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                Your Perfect Match Analysis
              </CardTitle>
              <Badge className={`${compatibilityBadge.color} text-white`}>
                {compatibilityBadge.label}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Personalized Compatibility Score</span>
              <span className="text-2xl font-bold text-primary">
                {analysis.personalized_compatibility_score}/100
              </span>
            </div>
            <Progress value={analysis.personalized_compatibility_score} className="h-3" />

            {analysis.hair_type_match_analysis && (
              <div className="bg-white rounded-lg p-4 space-y-2">
                <h4 className="font-semibold flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  Hair Type Compatibility: {analysis.hair_type_match_analysis.compatibility_level}
                </h4>
                <p className="text-sm text-gray-600">{analysis.hair_type_match_analysis.reasoning}</p>
                {analysis.hair_type_match_analysis.specific_benefits?.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs font-semibold text-gray-700 mb-1">Benefits for Your Hair:</p>
                    <ul className="text-xs text-gray-600 space-y-1">
                      {analysis.hair_type_match_analysis.specific_benefits.map((benefit: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-1">
                          <span className="text-green-500">✓</span>
                          {benefit}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {analysis.scalp_compatibility_analysis && (
              <div className="bg-white rounded-lg p-4 space-y-2">
                <h4 className="font-semibold flex items-center gap-2">
                  <Shield className="h-4 w-4 text-blue-500" />
                  Scalp Compatibility: {analysis.scalp_compatibility_analysis.suitability}
                </h4>
                <p className="text-sm text-gray-600">{analysis.scalp_compatibility_analysis.reasoning}</p>
              </div>
            )}

            {analysis.existing_concerns_alignment && (
              <div className="bg-white rounded-lg p-4">
                <h4 className="font-semibold mb-2">Addressing Your Concerns</h4>
                {analysis.existing_concerns_alignment.addresses_concerns?.length > 0 && (
                  <div className="mb-2">
                    <p className="text-xs font-semibold text-green-700 mb-1">This product helps with:</p>
                    <div className="flex flex-wrap gap-1">
                      {analysis.existing_concerns_alignment.addresses_concerns.map((concern: string, idx: number) => (
                        <Badge key={idx} variant="outline" className="bg-green-50 text-green-700 border-green-200">
                          {concern}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {isSectionVisible('scores') && (
      <>
      {/* Core Scores */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

        <ScoreCard
          title="Safety Score"
          score={analysis.safety_score}
          description={analysis.plain_english_explanations?.safety_explanation}
          icon={<Shield className="h-5 w-5" />}
        />
        <ScoreCard
          title="Scalp Safety"
          score={analysis.scalp_compatibility_score}
          description={analysis.plain_english_explanations?.scalp_compatibility_explanation}
          icon={<Shield className="h-5 w-5" />}
        />
        <ScoreCard
          title="Hair Type Match"
          score={analysis.hair_type_compatibility_score}
          description={analysis.plain_english_explanations?.hair_type_match_explanation}
          icon={<Sparkles className="h-5 w-5" />}
        />
        <ScoreCard
          title="Chemical Safety"
          score={analysis.chemical_safety_index}
          description="Safety rating of chemical ingredients"
          icon={<Shield className="h-5 w-5" />}
        />
      </div>

      {/* Protein-Moisture Balance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Droplet className="h-5 w-5 text-blue-500" />
            Protein-Moisture Balance
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="flex justify-between mb-2">
              <span className="text-sm font-semibold">Protein</span>
              <span className="text-sm font-semibold">{getProteinMoistureLabel(analysis.protein_moisture_balance_score)}</span>
              <span className="text-sm font-semibold">Moisture</span>
            </div>
            <div className="relative h-8 bg-gradient-to-r from-orange-400 via-green-400 to-blue-400 rounded-full overflow-hidden">
              <div
                className="absolute top-0 h-full w-1 bg-gray-900"
                style={{ left: `${analysis.protein_moisture_balance_score}%` }}
              />
            </div>
          </div>
          {analysis.protein_moisture_balance_recommendation && (
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-sm text-gray-700">
                <span className="font-semibold">Your Needs:</span> {analysis.protein_moisture_balance_recommendation.user_needs}
              </p>
              <p className="text-sm text-gray-700">
                <span className="font-semibold">This Product:</span> {analysis.protein_moisture_balance_recommendation.product_provides}
              </p>
              <p className="text-sm text-gray-600 mt-2">{analysis.protein_moisture_balance_recommendation.guidance}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Additional Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <ScoreCard
          title="pH Balance"
          score={analysis.ph_level_score}
          description="Compatibility with hair's natural pH (4.5-5.5)"
          icon={<Zap className="h-5 w-5" />}
        />
        <ScoreCard
          title="Damage Repair"
          score={analysis.damage_repair_potential}
          description="Ability to repair damaged hair"
          icon={<Sparkles className="h-5 w-5" />}
        />
        <ScoreCard
          title="Color Protection"
          score={analysis.color_protection_score}
          description="Suitability for color-treated hair"
          icon={<Shield className="h-5 w-5" />}
        />
      </div>
      </>
      )}


      {/* Hair Type Compatibility */}
      {isSectionVisible('hair_type_compat') && analysis.hair_type_compatibility && (
        <Card>
          <CardHeader>
            <CardTitle>{sectionLabel('hair_type_compat', 'Hair Type Compatibility')}</CardTitle>

          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {Object.entries(analysis.hair_type_compatibility).map(([type, compatible]: [string, any]) => (
                <div
                  key={type}
                  className={`flex items-center gap-2 p-2 rounded-lg ${
                    compatible ? 'bg-green-50 text-green-700' : 'bg-gray-50 text-gray-500'
                  }`}
                >
                  {compatible ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  <span className="text-sm font-medium capitalize">{type}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Scalp Type Compatibility */}
      {isSectionVisible('scalp_compat') && analysis.scalp_type_compatibility && (
        <Card>
          <CardHeader>
            <CardTitle>{sectionLabel('scalp_compat', 'Scalp Type Compatibility')}</CardTitle>

          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
              {Object.entries(analysis.scalp_type_compatibility).map(([type, compatible]: [string, any]) => (
                <div
                  key={type}
                  className={`flex items-center gap-2 p-2 rounded-lg ${
                    compatible ? 'bg-green-50 text-green-700' : 'bg-gray-50 text-gray-500'
                  }`}
                >
                  {compatible ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  <span className="text-sm font-medium capitalize">{type.replace('_', ' ')}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Chemical Composition */}
      {isSectionVisible('chemical_composition') && analysis.chemical_composition && (
        <Card>
          <CardHeader>
            <CardTitle>{sectionLabel('chemical_composition', 'Chemical Composition')}</CardTitle>

          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { key: 'contains_sulfates', label: 'Sulfates' },
                { key: 'contains_silicones', label: 'Silicones' },
                { key: 'contains_parabens', label: 'Parabens' },
                { key: 'contains_proteins', label: 'Proteins' },
                { key: 'contains_alcohols', label: 'Alcohols' }
              ].map(({ key, label }) => (
                <div
                  key={key}
                  className={`flex items-center gap-2 p-2 rounded-lg ${
                    analysis.chemical_composition[key]
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-green-50 text-green-700'
                  }`}
                >
                  {analysis.chemical_composition[key] ? (
                    <AlertTriangle className="h-4 w-4" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span className="text-sm font-medium">
                    {analysis.chemical_composition[key] ? `Contains ${label}` : `No ${label}`}
                  </span>
                </div>
              ))}
            </div>

            {analysis.chemical_composition.key_active_ingredients?.length > 0 && (
              <div>
                <h4 className="font-semibold text-sm mb-2">Key Active Ingredients</h4>
                <div className="flex flex-wrap gap-2">
                  {analysis.chemical_composition.key_active_ingredients.map((ingredient: string, idx: number) => (
                    <Badge key={idx} variant="secondary">{ingredient}</Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Ingredients */}
      {isSectionVisible('ingredients') && analysis.ingredients?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{sectionLabel('ingredients', 'Ingredients')}</CardTitle>

          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {analysis.ingredients.map((ingredient: string, idx: number) => (
                <Badge key={idx} variant="outline">{ingredient}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Usage Guidelines */}
      {isSectionVisible('usage') && analysis.usage_guidelines && (
        <Card>
          <CardHeader>
            <CardTitle>{sectionLabel('usage', 'Usage Guidelines')}</CardTitle>

          </CardHeader>
          <CardContent>
            <p className="text-gray-700">{analysis.usage_guidelines}</p>
            {analysis.personalized_usage_tips?.length > 0 && (
              <div className="mt-4 bg-blue-50 rounded-lg p-3">
                <h4 className="font-semibold text-sm text-blue-900 mb-2">Personalized Tips for You</h4>
                <ul className="space-y-1">
                  {analysis.personalized_usage_tips.map((tip: string, idx: number) => (
                    <li key={idx} className="text-sm text-blue-800 flex items-start gap-2">
                      <span className="text-blue-500">•</span>
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Warnings */}
      {isSectionVisible('warnings') && (analysis.warnings?.length > 0 || analysis.personalized_warnings?.length > 0) && (
        <Card className="border-amber-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
              {sectionLabel('warnings', 'Warnings & Precautions')}
            </CardTitle>

          </CardHeader>
          <CardContent className="space-y-3">
            {analysis.warnings?.length > 0 && (
              <ul className="space-y-2">
                {analysis.warnings.map((warning: string, idx: number) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-gray-700">
                    <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                    {warning}
                  </li>
                ))}
              </ul>
            )}
            {analysis.personalized_warnings?.length > 0 && (
              <div className="bg-amber-50 rounded-lg p-3">
                <h4 className="font-semibold text-sm text-amber-900 mb-2">Specific to Your Profile</h4>
                <ul className="space-y-1">
                  {analysis.personalized_warnings.map((warning: string, idx: number) => (
                    <li key={idx} className="text-sm text-amber-800 flex items-start gap-2">
                      <span className="text-amber-500">⚠</span>
                      {warning}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Expected Results Timeline */}
      {isSectionVisible('timeline') && analysis.expected_results_timeline && (
        <Card>
          <CardHeader>
            <CardTitle>{sectionLabel('timeline', 'Expected Results Timeline')}</CardTitle>

          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {analysis.expected_results_timeline.immediate && (
                <div>
                  <h4 className="font-semibold text-sm text-gray-700">Immediate (First Use)</h4>
                  <p className="text-sm text-gray-600">{analysis.expected_results_timeline.immediate}</p>
                </div>
              )}
              {analysis.expected_results_timeline.short_term && (
                <div>
                  <h4 className="font-semibold text-sm text-gray-700">Short Term (1-2 Weeks)</h4>
                  <p className="text-sm text-gray-600">{analysis.expected_results_timeline.short_term}</p>
                </div>
              )}
              {analysis.expected_results_timeline.medium_term && (
                <div>
                  <h4 className="font-semibold text-sm text-gray-700">Medium Term (4-6 Weeks)</h4>
                  <p className="text-sm text-gray-600">{analysis.expected_results_timeline.medium_term}</p>
                </div>
              )}
              {analysis.expected_results_timeline.long_term && (
                <div>
                  <h4 className="font-semibold text-sm text-gray-700">Long Term (3+ Months)</h4>
                  <p className="text-sm text-gray-600">{analysis.expected_results_timeline.long_term}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
