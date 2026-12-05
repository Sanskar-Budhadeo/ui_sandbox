import { Anomaly } from '@/components/reports/sections/AnomalyDetection';

// Facial Analysis Anomaly Detection
export const detectFacialAnomalies = (analysis: any): Anomaly[] => {
  const anomalies: Anomaly[] = [];
  let anomalyId = 1;

  // Helper to get numeric values safely
  const getNumericValue = (data: any, paths: string[], defaultValue = 0): number => {
    if (!data) return defaultValue;
    for (const path of paths) {
      const keys = path.split('.');
      let current = data;
      for (const key of keys) {
        if (current && typeof current === 'object' && key in current) {
          current = current[key];
        } else {
          current = null;
          break;
        }
      }
      if (typeof current === 'number') return Math.round(current);
      if (typeof current === 'string') {
        const parsed = parseFloat(current);
        return !isNaN(parsed) ? Math.round(parsed) : defaultValue;
      }
    }
    return defaultValue;
  };

  // Check overall health scores across regions
  const regions = [
    { name: 'Forehead', data: analysis.forehead_analysis },
    { name: 'Right Cheek', data: analysis.right_cheek_analysis },
    { name: 'Left Cheek', data: analysis.left_cheek_analysis },
    { name: 'Nose', data: analysis.nose_analysis },
    { name: 'Chin', data: analysis.chin_analysis }
  ];

  regions.forEach(region => {
    if (region.data) {
      const healthScore = getNumericValue(region.data, ['overall_score.health_score', 'health_score', 'score'], 0);
      
      // Critical health score anomaly
      if (healthScore < 30) {
        anomalies.push({
          id: `anomaly-${anomalyId++}`,
          title: `Severe ${region.name} Condition`,
          description: `The ${region.name.toLowerCase()} region shows critically low health indicators with multiple concerning findings that require immediate professional evaluation.`,
          severity: 'critical',
          category: 'Skin Health',
          indicatorValues: {
            actual: healthScore,
            expected: '70-100',
            unit: '%'
          },
          recommendations: [
            'Immediate dermatological consultation required',
            'Avoid harsh skincare products',
            'Document any changes with photos',
            'Do not attempt self-treatment'
          ],
          requiresConsultation: true,
          urgencyLevel: 'immediate',
          confidence: 90
        });
      }
      
      // Severe acne anomaly
      const acneInfo = region.data.acne || {};
      const lesionCount = getNumericValue(acneInfo, ['lesion_count'], 0);
      if (lesionCount > 15 || acneInfo.severity === 'Severe') {
        anomalies.push({
          id: `anomaly-${anomalyId++}`,
          title: `Severe Acne in ${region.name}`,
          description: `Significant acne outbreak detected with high lesion count. This level of inflammation may lead to scarring if not treated properly.`,
          severity: 'high',
          category: 'Acne',
          indicatorValues: {
            actual: lesionCount,
            expected: '0-5',
            unit: 'lesions'
          },
          recommendations: [
            'Consult dermatologist for prescription treatment',
            'Avoid picking or squeezing lesions',
            'Use gentle, non-comedogenic products',
            'Consider professional extraction if needed'
          ],
          requiresConsultation: true,
          urgencyLevel: 'urgent',
          confidence: 85
        });
      }

      // Severe dehydration anomaly
      const hydrationInfo = region.data.hydration || {};
      const hydrationScore = getNumericValue(hydrationInfo, ['hydration_score'], 100);
      if (hydrationScore < 25) {
        anomalies.push({
          id: `anomaly-${anomalyId++}`,
          title: `Severe Dehydration in ${region.name}`,
          description: `Critically low hydration levels detected. This can compromise skin barrier function and accelerate aging.`,
          severity: 'high',
          category: 'Hydration',
          indicatorValues: {
            actual: hydrationScore,
            expected: '60-100',
            unit: '%'
          },
          recommendations: [
            'Immediate intensive hydration therapy',
            'Use hyaluronic acid serums',
            'Increase water intake',
            'Consider professional hydrating treatments'
          ],
          requiresConsultation: false,
          urgencyLevel: 'routine',
          confidence: 80
        });
      }

      // Unusual pore density
      const poreInfo = region.data.pores || {};
      const poreDensity = getNumericValue(poreInfo, ['density_per_cm2'], 0);
      if (poreDensity > 50) {
        anomalies.push({
          id: `anomaly-${anomalyId++}`,
          title: `Excessive Pore Density in ${region.name}`,
          description: `Unusually high pore density detected which may indicate underlying skin texture issues or enlarged pores.`,
          severity: 'medium',
          category: 'Skin Texture',
          indicatorValues: {
            actual: poreDensity,
            expected: '10-30',
            unit: 'pores/cm²'
          },
          recommendations: [
            'Use pore-minimizing treatments',
            'Regular gentle exfoliation',
            'Consider retinoid products',
            'Professional microneedling may help'
          ],
          requiresConsultation: false,
          urgencyLevel: 'routine',
          confidence: 75
        });
      }
    }
  });

  // Check for signs of skin cancer or unusual pigmentation
  const overallAnalysis = analysis.overall_analysis || {};
  const pigmentationConcerns = overallAnalysis.pigmentation_analysis || {};
  
  if (pigmentationConcerns.irregular_spots_detected || pigmentationConcerns.asymmetrical_lesions) {
    anomalies.push({
      id: `anomaly-${anomalyId++}`,
      title: 'Irregular Pigmentation Detected',
      description: 'Unusual pigmentation patterns or irregular spots have been identified that require professional evaluation to rule out serious conditions.',
      severity: 'critical',
      category: 'Pigmentation',
      recommendations: [
        'URGENT: Schedule dermatologist appointment within 48 hours',
        'Do not ignore any changes in moles or spots',
        'Photograph any unusual areas for tracking',
        'Avoid sun exposure until evaluated'
      ],
      requiresConsultation: true,
      urgencyLevel: 'immediate',
      confidence: 95
    });
  }

  return anomalies;
};

// Hair Analysis Anomaly Detection
export const detectHairAnomalies = (analysis: any): Anomaly[] => {
  const anomalies: Anomaly[] = [];
  let anomalyId = 1;

  // Check overall health score
  const overallScore = analysis.overall_analysis?.overall_health_score || 0;
  if (overallScore < 30) {
    anomalies.push({
      id: `anomaly-${anomalyId++}`,
      title: 'Severe Hair Loss Pattern',
      description: 'Analysis indicates significant hair loss with multiple concerning factors that may require medical intervention.',
      severity: 'critical',
      category: 'Hair Loss',
      indicatorValues: {
        actual: overallScore,
        expected: '70-100',
        unit: '%'
      },
      recommendations: [
        'Immediate consultation with dermatologist or trichologist',
        'Blood tests to check for underlying conditions',
        'Avoid harsh hair treatments',
        'Consider professional hair loss therapy'
      ],
      requiresConsultation: true,
      urgencyLevel: 'urgent',
      confidence: 90
    });
  }

  // Check regions for anomalies
  const regions = [
    { name: 'frontal', data: analysis.frontal },
    { name: 'crown', data: analysis.crown },
    { name: 'left_side', data: analysis.left_side },
    { name: 'right_side', data: analysis.right_side },
    { name: 'back', data: analysis.back }
  ];

  regions.forEach(region => {
    if (region.data) {
      // Extremely low hair density
      const density = region.data.hair_density?.follicles_per_cm2 || 0;
      if (density < 100) {
        anomalies.push({
          id: `anomaly-${anomalyId++}`,
          title: `Severe Hair Thinning - ${region.name.replace('_', ' ').toUpperCase()}`,
          description: `Critically low hair density detected in the ${region.name.replace('_', ' ')} region, indicating advanced hair loss.`,
          severity: 'high',
          category: 'Hair Density',
          indicatorValues: {
            actual: density,
            expected: '200-300',
            unit: 'follicles/cm²'
          },
          recommendations: [
            'Professional hair restoration consultation',
            'Consider minoxidil treatment',
            'Nutritional assessment',
            'Gentle hair care routine'
          ],
          requiresConsultation: true,
          urgencyLevel: 'urgent',
          confidence: 85
        });
      }

      // Scalp infection signs
      const infectionSigns = region.data.infection_signs || {};
      if (infectionSigns.scalp_infection_signs || infectionSigns.fungal_pattern_detected) {
        anomalies.push({
          id: `anomaly-${anomalyId++}`,
          title: `Possible Scalp Infection - ${region.name.replace('_', ' ').toUpperCase()}`,
          description: 'Signs of potential scalp infection detected which could be causing hair loss and scalp irritation.',
          severity: 'high',
          category: 'Scalp Health',
          recommendations: [
            'URGENT: See dermatologist for proper diagnosis',
            'Avoid sharing hair tools',
            'Keep scalp clean and dry',
            'Do not use over-the-counter antifungal without medical advice'
          ],
          requiresConsultation: true,
          urgencyLevel: 'immediate',
          confidence: 80
        });
      }

      // Excessive hair breakage
      const breakageInfo = region.data.hair_breakage || {};
      if (breakageInfo.split_ends_ratio > 40) {
        anomalies.push({
          id: `anomaly-${anomalyId++}`,
          title: `Severe Hair Damage - ${region.name.replace('_', ' ').toUpperCase()}`,
          description: 'Extensive hair breakage and split ends detected, indicating severe damage to hair structure.',
          severity: 'medium',
          category: 'Hair Damage',
          indicatorValues: {
            actual: breakageInfo.split_ends_ratio,
            expected: '5-15',
            unit: '%'
          },
          recommendations: [
            'Professional deep conditioning treatment',
            'Trim damaged ends immediately',
            'Avoid heat styling tools',
            'Use protein reconstruction treatments'
          ],
          requiresConsultation: false,
          urgencyLevel: 'routine',
          confidence: 75
        });
      }
    }
  });

  return anomalies;
};

// Targeted Skin Analysis Anomaly Detection
export const detectTargetedSkinAnomalies = (analysis: any): Anomaly[] => {
  const anomalies: Anomaly[] = [];
  let anomalyId = 1;

  // Low confidence diagnosis
  if (analysis.confidence_score < 60) {
    anomalies.push({
      id: `anomaly-${anomalyId++}`,
      title: 'Uncertain Diagnosis - Professional Review Needed',
      description: 'The AI analysis has low confidence in the diagnosis. This may indicate a complex or atypical presentation that requires expert evaluation.',
      severity: 'high',
      category: 'Diagnostic Uncertainty',
      indicatorValues: {
        actual: analysis.confidence_score,
        expected: '80-100',
        unit: '%'
      },
      recommendations: [
        'Seek immediate dermatologist consultation',
        'Bring high-quality photos of the affected area',
        'Note any recent changes or symptoms',
        'Avoid self-treatment until properly diagnosed'
      ],
      requiresConsultation: true,
      urgencyLevel: 'urgent',
      confidence: 95
    });
  }

  // Multiple possible conditions
  if (analysis.multiple_possible && analysis.other_possibilities?.length > 2) {
    anomalies.push({
      id: `anomaly-${anomalyId++}`,
      title: 'Multiple Differential Diagnoses',
      description: 'Several possible conditions identified, indicating complex presentation that requires professional differential diagnosis.',
      severity: 'medium',
      category: 'Diagnostic Complexity',
      recommendations: [
        'Professional dermatological examination needed',
        'Consider biopsy if recommended by doctor',
        'Document symptoms and progression',
        'Avoid treatments that could mask symptoms'
      ],
      requiresConsultation: true,
      urgencyLevel: 'urgent',
      confidence: 80
    });
  }

  // Large affected area
  if (analysis.spread_area_cm2 > 25) {
    anomalies.push({
      id: `anomaly-${anomalyId++}`,
      title: 'Extensive Skin Involvement',
      description: 'Large area of skin affected, which may indicate systemic involvement or aggressive local condition.',
      severity: 'high',
      category: 'Disease Extent',
      indicatorValues: {
        actual: analysis.spread_area_cm2,
        expected: '< 10',
        unit: 'cm²'
      },
      recommendations: [
        'Urgent dermatologist consultation',
        'Consider systemic causes',
        'Monitor for rapid progression',
        'Document with photos for tracking'
      ],
      requiresConsultation: true,
      urgencyLevel: 'urgent',
      confidence: 85
    });
  }

  // Severe symptoms
  if (analysis.pain_or_itching && analysis.oozing_or_crusting) {
    anomalies.push({
      id: `anomaly-${anomalyId++}`,
      title: 'Active Inflammatory Process',
      description: 'Combination of pain, itching, and discharge suggests active inflammation or possible secondary infection.',
      severity: 'high',
      category: 'Active Inflammation',
      recommendations: [
        'Seek medical attention within 24 hours',
        'Keep area clean and dry',
        'Avoid scratching or further irritation',
        'Apply cool, damp compresses if helpful'
      ],
      requiresConsultation: true,
      urgencyLevel: 'urgent',
      confidence: 90
    });
  }

  // Urgent triage level
  if (analysis.triage_level === 'urgent_consult') {
    anomalies.push({
      id: `anomaly-${anomalyId++}`,
      title: 'Urgent Medical Attention Required',
      description: 'The analysis indicates features that require immediate professional medical evaluation due to potential serious implications.',
      severity: 'critical',
      category: 'Emergency Triage',
      recommendations: [
        'IMMEDIATE medical consultation required',
        'Do not delay seeking professional help',
        'Bring all relevant photos and documentation',
        'Be prepared to describe symptom onset and progression'
      ],
      requiresConsultation: true,
      urgencyLevel: 'immediate',
      confidence: 95
    });
  }

  return anomalies;
};