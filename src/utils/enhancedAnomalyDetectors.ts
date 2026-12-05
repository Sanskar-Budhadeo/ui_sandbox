
import { Anomaly } from '@/components/reports/sections/AnomalyDetection';

// Enhanced Targeted Skin Analysis Anomaly Detection
export const detectEnhancedTargetedSkinAnomalies = (analysis: any): Anomaly[] => {
  const anomalies: Anomaly[] = [];
  let anomalyId = 1;

  // CRITICAL: Blood Clot and Vascular Emergencies Detection
  if (analysis.analysis_data?.vascular_assessment) {
    const vascular = analysis.analysis_data.vascular_assessment;
    
    // Critical blood clot risk
    if (vascular.clot_risk_level === 'high' || vascular.clot_risk_level === 'critical') {
      anomalies.push({
        id: `blood-clot-${anomalyId++}`,
        title: `🚨 ${vascular.clot_risk_level.toUpperCase()} BLOOD CLOT RISK`,
        description: `EMERGENCY: Vascular assessment indicates ${vascular.clot_risk_level} risk for blood clot formation. Signs include: ${vascular.blood_clot_indicators.join(', ')}. Immediate medical evaluation required.`,
        severity: 'critical',
        category: 'Vascular Emergency',
        indicatorValues: {
          actual: vascular.clot_risk_level,
          expected: 'low-moderate',
          unit: 'risk level'
        },
        recommendations: [
          '🚨 CALL 911 or go to Emergency Department IMMEDIATELY',
          'Do NOT massage or manipulate the area',
          'Elevate affected limb if possible',
          'Note time of symptom onset',
          'Bring list of all medications'
        ],
        requiresConsultation: true,
        urgencyLevel: 'immediate',
        confidence: 98
      });
    }

    // Thrombotic signs present
    if (vascular.thrombotic_signs) {
      anomalies.push({
        id: `thrombosis-${anomalyId++}`,
        title: '⚠️ THROMBOTIC SIGNS DETECTED',
        description: 'Clinical signs suggesting possible blood clot formation (thrombosis) are present. This requires urgent medical evaluation to prevent complications.',
        severity: 'critical',
        category: 'Thrombosis Alert',
        recommendations: [
          'URGENT: Seek emergency medical care within 2 hours',
          'Request duplex ultrasound examination',
          'Inform doctor of any recent surgery, travel, or immobilization',
          'Do not delay - blood clots can be life-threatening'
        ],
        requiresConsultation: true,
        urgencyLevel: 'immediate',
        confidence: 95
      });
    }

    // Multiple blood clot indicators
    if (vascular.blood_clot_indicators && vascular.blood_clot_indicators.length >= 2) {
      anomalies.push({
        id: `clot-indicators-${anomalyId++}`,
        title: `Multiple Blood Clot Warning Signs (${vascular.blood_clot_indicators.length} indicators)`,
        description: `Several concerning vascular signs detected: ${vascular.blood_clot_indicators.join(', ')}. These findings suggest possible circulation problems requiring medical evaluation.`,
        severity: vascular.blood_clot_indicators.length >= 3 ? 'critical' : 'high',
        category: 'Circulation Warning',
        indicatorValues: {
          actual: vascular.blood_clot_indicators.length,
          expected: '0-1',
          unit: 'warning signs'
        },
        recommendations: [
          vascular.blood_clot_indicators.length >= 3 ? 'IMMEDIATE medical evaluation' : 'URGENT medical evaluation within 4-6 hours',
          'Avoid prolonged sitting or standing',
          'Do not massage the affected area',
          'Monitor for worsening symptoms'
        ],
        requiresConsultation: true,
        urgencyLevel: vascular.blood_clot_indicators.length >= 3 ? 'immediate' : 'urgent',
        confidence: 88
      });
    }

    // Venous congestion
    if (vascular.venous_congestion) {
      anomalies.push({
        id: `venous-congestion-${anomalyId++}`,
        title: 'Venous Congestion Detected',
        description: 'Signs of venous congestion may indicate circulation problems or early clot formation.',
        severity: 'medium',
        category: 'Venous Health',
        recommendations: [
          'Medical evaluation within 24-48 hours',
          'Elevate affected limb when possible',
          'Avoid tight clothing or constricting items',
          'Light walking if tolerated'
        ],
        requiresConsultation: true,
        urgencyLevel: 'urgent',
        confidence: 75
      });
    }

    // Hematoma present
    if (vascular.hematoma_present) {
      anomalies.push({
        id: `hematoma-${anomalyId++}`,
        title: 'Hematoma (Blood Collection) Present',
        description: 'A hematoma (collection of blood under the skin) is present and requires monitoring for complications.',
        severity: 'medium',
        category: 'Hematoma Assessment',
        recommendations: [
          'Apply ice for 15-20 minutes every 2-3 hours',
          'Monitor for increasing size or pain',
          'Seek medical attention if rapidly expanding',
          'Avoid blood thinning medications unless prescribed'
        ],
        requiresConsultation: false,
        urgencyLevel: 'routine',
        confidence: 80
      });
    }
  }

  // Enhanced Malignancy Risk Detection
  if (analysis.analysis_data?.risk_stratification?.malignancy_risk === 'high' || 
      analysis.analysis_data?.risk_stratification?.malignancy_risk === 'very_high') {
    anomalies.push({
      id: `malignancy-${anomalyId++}`,
      title: '🔴 HIGH MALIGNANCY RISK DETECTED',
      description: 'Analysis indicates elevated risk for skin cancer based on multiple clinical features. Immediate professional evaluation is critical for proper diagnosis and treatment.',
      severity: 'critical',
      category: 'Cancer Screening',
      indicatorValues: {
        actual: analysis.analysis_data.risk_stratification.malignancy_risk,
        expected: 'low-moderate',
        unit: 'risk level'
      },
      recommendations: [
        'URGENT: Schedule dermatologist appointment within 1-2 weeks',
        'Request biopsy evaluation if recommended',
        'Document lesion with serial photography',
        'Avoid sun exposure to the area',
        'Do not attempt self-treatment'
      ],
      requiresConsultation: true,
      urgencyLevel: 'urgent',
      confidence: 95
    });
  }

  // ABCDE Criteria Assessment
  if (analysis.analysis_data?.abcde_assessment) {
    const abcde = analysis.analysis_data.abcde_assessment;
    let positiveFeatures = 0;
    const concerningFeatures = [];

    if (abcde.asymmetry?.present) {
      positiveFeatures++;
      concerningFeatures.push('Asymmetry');
    }
    if (abcde.border?.irregular) {
      positiveFeatures++;
      concerningFeatures.push('Irregular borders');
    }
    if (abcde.color?.varied && abcde.color.colors_present?.length > 2) {
      positiveFeatures++;
      concerningFeatures.push(`Multiple colors (${abcde.color.colors_present.length})`);
    }
    if (abcde.diameter?.concerning_size || abcde.diameter?.size_mm > 6) {
      positiveFeatures++;
      concerningFeatures.push(`Large diameter (${abcde.diameter.size_mm}mm)`);
    }
    if (abcde.evolution?.likely_changed) {
      positiveFeatures++;
      concerningFeatures.push('Recent changes');
    }

    if (positiveFeatures >= 2) {
      anomalies.push({
        id: `abcde-${anomalyId++}`,
        title: `⚠️ MELANOMA WARNING: ${positiveFeatures}/5 ABCDE Criteria Present`,
        description: `Lesion demonstrates concerning features: ${concerningFeatures.join(', ')}. Multiple positive ABCDE criteria significantly increase melanoma risk.`,
        severity: positiveFeatures >= 3 ? 'critical' : 'high',
        category: 'Melanoma Screening',
        indicatorValues: {
          actual: positiveFeatures,
          expected: '0-1',
          unit: 'positive criteria'
        },
        recommendations: [
          positiveFeatures >= 3 ? 'IMMEDIATE dermatologist consultation within 48 hours' : 'URGENT dermatologist evaluation within 1 week',
          'Request dermoscopy examination',
          'Strong consideration for biopsy',
          'Complete full-body skin examination',
          'Avoid further sun exposure'
        ],
        requiresConsultation: true,
        urgencyLevel: positiveFeatures >= 3 ? 'immediate' : 'urgent',
        confidence: 92
      });
    }
  }

  // Enhanced Infection Detection
  if (analysis.analysis_data?.infection_markers) {
    const infection = analysis.analysis_data.infection_markers;
    
    if (infection.systemic_involvement) {
      anomalies.push({
        id: `systemic-infection-${anomalyId++}`,
        title: '🚨 SYSTEMIC INFECTION EMERGENCY',
        description: 'Signs of systemic infection (sepsis risk) are present. This is a medical emergency requiring immediate hospital evaluation.',
        severity: 'critical',
        category: 'Infection Emergency',
        recommendations: [
          '🚨 CALL 911 or go to Emergency Department IMMEDIATELY',
          'This may be life-threatening - do not delay',
          'Bring list of all medications and allergies',
          'Note when symptoms started and progression'
        ],
        requiresConsultation: true,
        urgencyLevel: 'immediate',
        confidence: 98
      });
    }

    if (infection.severity === 'severe') {
      anomalies.push({
        id: `severe-infection-${anomalyId++}`,
        title: 'Severe Local Infection Detected',
        description: `Severe infection markers present: ${infection.signs_present.join(', ')}. Urgent antimicrobial therapy required.`,
        severity: 'high',
        category: 'Severe Infection',
        recommendations: [
          'URGENT medical evaluation within 4-6 hours',
          'Likely requires prescription antibiotics',
          'Culture and sensitivity testing may be needed',
          'Monitor for fever or worsening symptoms'
        ],
        requiresConsultation: true,
        urgencyLevel: 'urgent',
        confidence: 90
      });
    }

    if (infection.signs_present.length >= 3) {
      anomalies.push({
        id: `multiple-infection-signs-${anomalyId++}`,
        title: `Multiple Infection Signs (${infection.signs_present.length} present)`,
        description: `Several infection indicators detected: ${infection.signs_present.join(', ')}`,
        severity: 'medium',
        category: 'Infection Monitoring',
        recommendations: [
          'Medical evaluation within 24 hours',
          'Keep area clean and dry',
          'Monitor temperature regularly',
          'Seek immediate care if symptoms worsen'
        ],
        requiresConsultation: true,
        urgencyLevel: 'routine',
        confidence: 80
      });
    }
  }

  // Scar Assessment Anomalies
  if (analysis.analysis_data?.scar_assessment?.is_scar) {
    const scar = analysis.analysis_data.scar_assessment;
    
    if (scar.vancouver_scale?.total_score >= 10) {
      anomalies.push({
        id: `severe-scar-${anomalyId++}`,
        title: `Severe Scar Formation (Vancouver Scale: ${scar.vancouver_scale.total_score}/14)`,
        description: 'Scar assessment shows concerning features with significant cosmetic and potentially functional impact.',
        severity: scar.vancouver_scale.total_score >= 12 ? 'high' : 'medium',
        category: 'Scar Management',
        indicatorValues: {
          actual: scar.vancouver_scale.total_score,
          expected: '< 6',
          unit: 'Vancouver Scale points'
        },
        recommendations: [
          'Plastic surgery consultation recommended',
          'Consider scar revision therapies',
          'Silicone gel or sheeting may help',
          'Physical therapy if movement affected'
        ],
        requiresConsultation: true,
        urgencyLevel: 'routine',
        confidence: 85
      });
    }

    if (scar.functional_impact === 'severe') {
      anomalies.push({
        id: `functional-scar-${anomalyId++}`,
        title: 'Severe Functional Impairment from Scarring',
        description: 'Scar is causing significant limitation in movement or daily activities.',
        severity: 'high',
        category: 'Functional Impact',
        recommendations: [
          'Urgent plastic surgery consultation',
          'Physical therapy evaluation',
          'Occupational therapy assessment',
          'Consider scar release procedures'
        ],
        requiresConsultation: true,
        urgencyLevel: 'urgent',
        confidence: 90
      });
    }
  }

  // Image Quality Issues
  if (analysis.analysis_data?.image_quality_assessment?.overall_score < 60) {
    anomalies.push({
      id: `image-quality-${anomalyId++}`,
      title: `Poor Image Quality May Affect Diagnosis (${analysis.analysis_data.image_quality_assessment.overall_score}%)`,
      description: 'Image quality is below optimal standards which may compromise diagnostic accuracy. Consider retaking the image.',
      severity: 'low',
      category: 'Image Quality',
      indicatorValues: {
        actual: analysis.analysis_data.image_quality_assessment.overall_score,
        expected: '> 70%',
        unit: '% quality score'
      },
      recommendations: [
        'Retake image with better lighting',
        'Ensure camera is in focus',
        'Check angle and distance',
        'Consider professional photography'
      ],
      requiresConsultation: false,
      urgencyLevel: 'routine',
      confidence: 75
    });
  }

  // Treatment Urgency Assessment
  if (analysis.triage_level === 'immediate_evaluation') {
    anomalies.push({
      id: `emergency-triage-${anomalyId++}`,
      title: '🚨 EMERGENCY MEDICAL EVALUATION REQUIRED',
      description: 'Analysis indicates features requiring immediate emergency medical attention due to potential life-threatening conditions.',
      severity: 'critical',
      category: 'Emergency Triage',
      recommendations: [
        '🚨 SEEK IMMEDIATE EMERGENCY MEDICAL ATTENTION',
        'Do not delay - this may be life-threatening',
        'Call 911 or go to nearest Emergency Department',
        'Bring all medical records and current medications'
      ],
      requiresConsultation: true,
      urgencyLevel: 'immediate',
      confidence: 98
    });
  }

  // Diagnostic Uncertainty with Serious Conditions
  if (analysis.confidence_score < 70 && 
      analysis.analysis_data?.differential_diagnosis?.some((dx: string) => 
        dx.toLowerCase().includes('melanoma') || 
        dx.toLowerCase().includes('carcinoma') || 
        dx.toLowerCase().includes('malignant') ||
        dx.toLowerCase().includes('cancer')
      )) {
    anomalies.push({
      id: `uncertain-malignancy-${anomalyId++}`,
      title: 'Uncertain Diagnosis with Cancer in Differential',
      description: 'Diagnostic uncertainty combined with cancer in the list of possibilities requires immediate professional evaluation.',
      severity: 'high',
      category: 'Diagnostic Uncertainty',
      indicatorValues: {
        actual: analysis.confidence_score,
        expected: '> 80%',
        unit: '% diagnostic confidence'
      },
      recommendations: [
        'URGENT professional dermatological evaluation',
        'Biopsy may be necessary for definitive diagnosis',
        'Do not delay evaluation due to uncertainty',
        'Request second opinion if needed'
      ],
      requiresConsultation: true,
      urgencyLevel: 'urgent',
      confidence: 90
    });
  }

  return anomalies;
};

// Export enhanced detectors for other analysis types
export const enhancedAnomalyDetectors = {
  targetedSkin: detectEnhancedTargetedSkinAnomalies,
  // Add other enhanced detectors here as needed
};
