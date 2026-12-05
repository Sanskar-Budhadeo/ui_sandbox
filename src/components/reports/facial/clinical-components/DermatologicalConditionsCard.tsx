import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { 
  AlertTriangle, 
  ShieldAlert, 
  Stethoscope, 
  Bug, 
  Palette,
  CircleDot,
  Activity,
  Heart,
  User
} from 'lucide-react';
import { DermatologicalConditionsScreening } from '../../types/clinicalFacialTypes';
import { cn } from '@/lib/utils';

interface DermatologicalConditionsCardProps {
  conditions?: DermatologicalConditionsScreening;
}

const getScoreColor = (score: number) => {
  if (score <= 2) return 'text-scoring-excellent';
  if (score <= 4) return 'text-scoring-good';
  if (score <= 6) return 'text-scoring-average';
  if (score <= 8) return 'text-scoring-poor';
  return 'text-scoring-critical';
};

const getScoreBg = (score: number) => {
  if (score <= 2) return 'bg-scoring-excellent/10';
  if (score <= 4) return 'bg-scoring-good/10';
  if (score <= 6) return 'bg-scoring-average/10';
  if (score <= 8) return 'bg-scoring-poor/10';
  return 'bg-scoring-critical/10';
};

const ConditionItem: React.FC<{ 
  label: string; 
  score?: number; 
  assessment?: string;
  present?: boolean;
  severity?: string;
}> = ({ label, score, assessment, present, severity }) => {
  // Skip if no data
  if (score === undefined && present === undefined) return null;
  if (score !== undefined && score === 0) return null;
  if (present === false) return null;

  return (
    <div className={cn(
      "p-3 rounded-lg border",
      score !== undefined ? getScoreBg(score) : 'bg-amber-50 border-amber-200'
    )}>
      <div className="flex items-center justify-between mb-1">
        <span className="font-medium text-sm text-foreground">{label}</span>
        {score !== undefined && (
          <Badge variant="outline" className={cn("text-xs", getScoreColor(score))}>
            {score}/10
          </Badge>
        )}
        {present !== undefined && (
          <Badge variant="outline" className="text-xs text-amber-600">
            Detected
          </Badge>
        )}
      </div>
      {assessment && (
        <p className="text-xs text-muted-foreground leading-relaxed">{assessment}</p>
      )}
    </div>
  );
};

export const DermatologicalConditionsCard: React.FC<DermatologicalConditionsCardProps> = ({ 
  conditions 
}) => {
  if (!conditions) return null;

  const hasAnyFindings = () => {
    // Check if there are any significant findings
    const {
      inflammatory_dermatoses,
      autoimmune_indicators,
      infectious_conditions,
      pigmentary_disorders,
      sebaceous_abnormalities,
      papulosquamous_conditions,
      growths_and_lesions,
      hormonal_manifestations,
      structural_abnormalities,
      indian_skin_specific,
      referral_triggers
    } = conditions;

    // Check autoimmune urgencies
    if (autoimmune_indicators?.lupus_butterfly_rash?.present) return true;
    if (autoimmune_indicators?.dermatomyositis_signs?.present) return true;

    // Check inflammatory conditions with score > 2
    if (inflammatory_dermatoses?.eczema_atopic?.score && inflammatory_dermatoses.eczema_atopic.score > 2) return true;
    if (inflammatory_dermatoses?.contact_dermatitis?.score && inflammatory_dermatoses.contact_dermatitis.score > 2) return true;

    // Check infectious
    if (infectious_conditions?.viral_herpes_indicators?.present) return true;
    if (infectious_conditions?.fungal_tinea_faciei?.score && infectious_conditions.fungal_tinea_faciei.score > 2) return true;

    // Check growths
    if (growths_and_lesions?.xanthelasma?.present) return true;
    if (growths_and_lesions?.nevi_assessment?.concerning_moles?.length) return true;

    // Check referral triggers
    if (referral_triggers?.urgent_referrals?.length) return true;

    return false;
  };

  if (!hasAnyFindings()) return null;

  const { referral_triggers, autoimmune_indicators, infectious_conditions, growths_and_lesions } = conditions;

  // Check for urgent conditions
  const hasUrgentConditions = 
    autoimmune_indicators?.lupus_butterfly_rash?.present ||
    autoimmune_indicators?.dermatomyositis_signs?.present ||
    (referral_triggers?.urgent_referrals?.length ?? 0) > 0;

  return (
    <Card className="border-amber-200 bg-amber-50/30 print:bg-white">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Stethoscope className="w-5 h-5 text-amber-600" />
          Dermatological Conditions Screening
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Urgent Alerts */}
        {hasUrgentConditions && (
          <Alert variant="destructive" className="border-red-300 bg-red-50">
            <ShieldAlert className="h-4 w-4" />
            <AlertTitle className="font-bold">Urgent Referral Recommended</AlertTitle>
            <AlertDescription className="mt-2">
              <ul className="list-disc list-inside space-y-1 text-sm">
                {autoimmune_indicators?.lupus_butterfly_rash?.present && (
                  <li>Suspected Lupus (Butterfly Rash) → <strong>Rheumatology referral</strong></li>
                )}
                {autoimmune_indicators?.dermatomyositis_signs?.present && (
                  <li>Suspected Dermatomyositis → <strong>Internal Medicine referral</strong></li>
                )}
                {referral_triggers?.urgent_referrals?.map((ref, idx) => (
                  <li key={idx}>{ref}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* Metabolic Flags */}
        {referral_triggers?.metabolic_screening_flags && referral_triggers.metabolic_screening_flags.length > 0 && (
          <Alert className="border-purple-200 bg-purple-50">
            <Activity className="h-4 w-4 text-purple-600" />
            <AlertTitle className="font-bold text-purple-900">Metabolic Screening Suggested</AlertTitle>
            <AlertDescription className="mt-2">
              <ul className="list-disc list-inside space-y-1 text-sm text-purple-800">
                {referral_triggers.metabolic_screening_flags.map((flag, idx) => (
                  <li key={idx}>{flag}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* Condition Categories */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* Autoimmune Indicators */}
          {(autoimmune_indicators?.psoriasis_facial?.score ?? 0) > 2 && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-red-500" />
                Autoimmune Indicators
              </h4>
              <ConditionItem 
                label="Facial Psoriasis" 
                score={autoimmune_indicators?.psoriasis_facial?.score}
                assessment={autoimmune_indicators?.psoriasis_facial?.assessment}
              />
            </div>
          )}

          {/* Infectious Conditions */}
          {(infectious_conditions?.viral_herpes_indicators?.present ||
            (infectious_conditions?.fungal_tinea_faciei?.score ?? 0) > 2 ||
            (infectious_conditions?.bacterial_impetigo?.score ?? 0) > 2 ||
            (infectious_conditions?.folliculitis?.score ?? 0) > 2) && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-1.5">
                <Bug className="w-4 h-4 text-orange-500" />
                Infectious Conditions
              </h4>
              {infectious_conditions?.viral_herpes_indicators?.present && (
                <ConditionItem 
                  label={`Herpes (${infectious_conditions.viral_herpes_indicators.stage})`}
                  present={true}
                  assessment={infectious_conditions.viral_herpes_indicators.assessment}
                />
              )}
              <ConditionItem 
                label="Tinea Faciei (Fungal)" 
                score={infectious_conditions?.fungal_tinea_faciei?.score}
                assessment={infectious_conditions?.fungal_tinea_faciei?.assessment}
              />
              <ConditionItem 
                label="Folliculitis" 
                score={infectious_conditions?.folliculitis?.score}
                assessment={infectious_conditions?.folliculitis?.assessment}
              />
            </div>
          )}

          {/* Pigmentary Disorders */}
          {(conditions.pigmentary_disorders?.vitiligo?.present ||
            (conditions.pigmentary_disorders?.pih_mapping?.score ?? 0) > 2) && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-indigo-500" />
                Pigmentary Disorders
              </h4>
              {conditions.pigmentary_disorders?.vitiligo?.present && (
                <ConditionItem 
                  label={`Vitiligo (${conditions.pigmentary_disorders.vitiligo.pattern})`}
                  present={true}
                  assessment={conditions.pigmentary_disorders.vitiligo.assessment}
                />
              )}
              <ConditionItem 
                label="Post-Inflammatory Hyperpigmentation" 
                score={conditions.pigmentary_disorders?.pih_mapping?.score}
                assessment={`Likely cause: ${conditions.pigmentary_disorders?.pih_mapping?.likely_cause || 'Unknown'}`}
              />
            </div>
          )}

          {/* Growths & Lesions */}
          {(growths_and_lesions?.xanthelasma?.present ||
            growths_and_lesions?.nevi_assessment?.concerning_moles?.length) && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-1.5">
                <CircleDot className="w-4 h-4 text-rose-500" />
                Growths & Lesions
              </h4>
              {growths_and_lesions?.xanthelasma?.present && (
                <ConditionItem 
                  label="Xanthelasma"
                  present={true}
                  assessment={`${growths_and_lesions.xanthelasma.assessment}${growths_and_lesions.xanthelasma.lipid_workup_recommended ? ' • Lipid panel recommended' : ''}`}
                />
              )}
              {growths_and_lesions?.nevi_assessment?.concerning_moles?.map((mole, idx) => (
                <ConditionItem 
                  key={idx}
                  label={`Concerning Mole (${mole.location})`}
                  score={mole.abcde_score * 2} // Scale ABCDE 0-5 to 0-10
                  assessment={mole.recommendation}
                />
              ))}
            </div>
          )}

          {/* Hormonal Manifestations */}
          {(conditions.hormonal_manifestations?.acne_hormonal_pattern?.present ||
            (conditions.hormonal_manifestations?.hirsutism_facial?.score ?? 0) > 2) && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-pink-500" />
                Hormonal Manifestations
              </h4>
              {conditions.hormonal_manifestations?.acne_hormonal_pattern?.present && (
                <ConditionItem 
                  label={`Hormonal Acne (${conditions.hormonal_manifestations.acne_hormonal_pattern.distribution})`}
                  present={true}
                  assessment={conditions.hormonal_manifestations.acne_hormonal_pattern.assessment}
                />
              )}
              <ConditionItem 
                label="Facial Hirsutism" 
                score={conditions.hormonal_manifestations?.hirsutism_facial?.score}
                assessment={conditions.hormonal_manifestations?.hirsutism_facial?.pcos_correlation}
              />
            </div>
          )}

          {/* Indian Skin Specific */}
          {((conditions.indian_skin_specific?.periorbital_melanosis?.score ?? 0) > 2 ||
            (conditions.indian_skin_specific?.lichen_planus_pigmentosus?.score ?? 0) > 2) && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-1.5">
                <User className="w-4 h-4 text-amber-600" />
                Indian Skin Considerations
              </h4>
              <ConditionItem 
                label="Periorbital Melanosis (Dark Circles)" 
                score={conditions.indian_skin_specific?.periorbital_melanosis?.score}
                assessment={`Type: ${conditions.indian_skin_specific?.periorbital_melanosis?.type || 'Mixed'} • ${conditions.indian_skin_specific?.periorbital_melanosis?.assessment || ''}`}
              />
              <ConditionItem 
                label="Lichen Planus Pigmentosus" 
                score={conditions.indian_skin_specific?.lichen_planus_pigmentosus?.score}
                assessment={conditions.indian_skin_specific?.lichen_planus_pigmentosus?.assessment}
              />
            </div>
          )}
        </div>

        {/* Dermoscopy Recommendation */}
        {referral_triggers?.dermoscopy_recommended && (
          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>📷 Dermoscopy Recommended:</strong> For detailed evaluation of pigmented lesions or concerning features.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};