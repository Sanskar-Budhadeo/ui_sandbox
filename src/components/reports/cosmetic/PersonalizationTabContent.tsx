
import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  User, 
  Heart, 
  AlertTriangle, 
  Lightbulb, 
  Target,
  TrendingUp,
  Shield,
  Star
} from "lucide-react";

interface PersonalizationData {
  personalization_analysis?: {
    user_profile_compatibility?: {
      allergy_alert?: string;
      skin_type_match?: string;
      age_appropriateness?: string;
      sensitivity_consideration?: string;
    };
  };
  user_profile_compatibility?: {
    skin_type?: string;
    sensitivity_level?: string;
    allergies?: string;
    medical_conditions?: string;
    age_specific?: string;
  };
  personalized_recommendations?: string[];
  personalized_warnings?: string[];
  product_category_type?: string;
}

interface PersonalizationTabContentProps {
  personalizationData: PersonalizationData;
  itemVariants: any;
}

export const PersonalizationTabContent: React.FC<PersonalizationTabContentProps> = ({
  personalizationData,
  itemVariants
}) => {
  const hasPersonalization = personalizationData.personalization_analysis || 
                           personalizationData.user_profile_compatibility;

  if (!hasPersonalization) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center py-12"
      >
        <User className="h-16 w-16 text-gray-300 mx-auto mb-4" />
        <h3 className="text-xl font-semibold text-gray-600 mb-2">No Personal Profile Data</h3>
        <p className="text-gray-500 max-w-md mx-auto">
          Complete your skin and hair analysis to get personalized compatibility insights for this product.
        </p>
      </motion.div>
    );
  }

  const compatibility = personalizationData.user_profile_compatibility;
  const analysis = personalizationData.personalization_analysis;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Overall Compatibility Score */}
      {compatibility && (
        <motion.div variants={itemVariants}>
          <Card className="border-none shadow-xl bg-gradient-to-br from-white to-cosmetic-light/10">
            <CardHeader className="bg-gradient-to-r from-cosmetic-primary/10 to-blue-50">
              <CardTitle className="flex items-center gap-3">
                <Target className="h-6 w-6 text-cosmetic-primary" />
                <span>Personal Compatibility Analysis</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <div className="space-y-4">
                
                {/* Skin Type Compatibility */}
                {compatibility.skin_type && (
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <h4 className="font-medium text-blue-900 mb-2 flex items-center gap-2">
                      <Heart className="h-4 w-4" />
                      Skin Type Match
                    </h4>
                    <p className="text-sm text-blue-800">{compatibility.skin_type}</p>
                  </div>
                )}

                {/* Sensitivity Level */}
                {compatibility.sensitivity_level && (
                  <div className="p-4 bg-green-50 rounded-lg">
                    <h4 className="font-medium text-green-900 mb-2 flex items-center gap-2">
                      <Shield className="h-4 w-4" />
                      Sensitivity Assessment
                    </h4>
                    <p className="text-sm text-green-800">{compatibility.sensitivity_level}</p>
                  </div>
                )}

                {/* Age Appropriateness */}
                {compatibility.age_specific && (
                  <div className="p-4 bg-purple-50 rounded-lg">
                    <h4 className="font-medium text-purple-900 mb-2 flex items-center gap-2">
                      <User className="h-4 w-4" />
                      Age-Specific Suitability
                    </h4>
                    <p className="text-sm text-purple-800">{compatibility.age_specific}</p>
                  </div>
                )}

                {/* Allergy Considerations */}
                {compatibility.allergies && (
                  <div className="p-4 bg-amber-50 rounded-lg border-l-4 border-amber-400">
                    <h4 className="font-medium text-amber-900 mb-2 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      Allergy Considerations
                    </h4>
                    <p className="text-sm text-amber-800">{compatibility.allergies}</p>
                  </div>
                )}

                {/* Medical Conditions */}
                {compatibility.medical_conditions && (
                  <div className="p-4 bg-gray-50 rounded-lg">
                    <h4 className="font-medium text-gray-900 mb-2">Medical Conditions</h4>
                    <p className="text-sm text-gray-800">{compatibility.medical_conditions}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Personalized Recommendations */}
      {personalizationData.personalized_recommendations && personalizationData.personalized_recommendations.length > 0 && (
        <motion.div variants={itemVariants}>
          <Card className="border-none shadow-xl">
            <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50">
              <CardTitle className="flex items-center gap-3">
                <Lightbulb className="h-6 w-6 text-emerald-600" />
                <span>Personalized Recommendations</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <div className="space-y-3">
                {personalizationData.personalized_recommendations.map((recommendation, index) => (
                  <div key={index} className="flex items-start gap-3 p-3 bg-emerald-50 rounded-lg">
                    <Star className="h-5 w-5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-emerald-800 leading-relaxed">{recommendation}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Personalized Warnings */}
      {personalizationData.personalized_warnings && personalizationData.personalized_warnings.length > 0 && (
        <motion.div variants={itemVariants}>
          <Card className="border-none shadow-xl">
            <CardHeader className="bg-gradient-to-r from-amber-50 to-orange-50">
              <CardTitle className="flex items-center gap-3">
                <AlertTriangle className="h-6 w-6 text-amber-600" />
                <span>Personalized Precautions</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <div className="space-y-3">
                {personalizationData.personalized_warnings.map((warning, index) => (
                  <div key={index} className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg border-l-4 border-amber-400">
                    <Shield className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-amber-800 leading-relaxed break-words">{warning}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}


      {/* Product Category Insight */}
      {personalizationData.product_category_type && (
        <motion.div variants={itemVariants}>
          <Card className="border-none shadow-xl">
            <CardContent className="p-6">
              <div className="flex items-center justify-center gap-3">
                <User className="h-5 w-5 text-gray-600" />
                <span className="text-sm text-gray-600">This product is optimized for</span>
                <Badge variant="outline" className="capitalize">
                  {personalizationData.product_category_type} care
                </Badge>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </motion.div>
  );
};
