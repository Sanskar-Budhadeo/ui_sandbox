interface ClinicalFinding {
  id: string;
  area: string;
  condition: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  priority: number;
  description: string;
  actionRequired: string;
  urgency: 'immediate' | 'urgent' | 'routine';
}

interface FacialAnalysisData {
  forehead_analysis: any;
  right_cheek_analysis: any;
  left_cheek_analysis: any;
  nose_analysis: any;
  chin_analysis: any;
  overall_analysis: any;
}

// Clinical severity scoring algorithms based on dermatology standards
export class ClinicalSeverityAnalyzer {
  
  private static extractValue(data: any, path: string, defaultValue: any = null): any {
    if (!data) return defaultValue;
    const keys = path.split('.');
    let current = data;
    for (const key of keys) {
      if (current && typeof current === 'object' && key in current) {
        current = current[key];
      } else {
        return defaultValue;
      }
    }
    return current !== null && current !== undefined ? current : defaultValue;
  }

  private static getNumericValue(data: any, paths: string[], defaultValue: number = 0): number {
    for (const path of paths) {
      const value = this.extractValue(data, path, defaultValue);
      if (typeof value === 'number') return Math.round(value);
      if (typeof value === 'string') {
        const parsed = parseFloat(value);
        if (!isNaN(parsed)) return Math.round(parsed);
      }
    }
    return defaultValue;
  }

  private static getStringValue(data: any, paths: string[], defaultValue: string = ''): string {
    for (const path of paths) {
      const value = this.extractValue(data, path, defaultValue);
      if (typeof value === 'string' && value.trim()) return value;
    }
    return defaultValue;
  }

  // Analyze individual facial region for clinical findings
  private static analyzeRegion(regionData: any, regionName: string): ClinicalFinding[] {
    const findings: ClinicalFinding[] = [];
    
    if (!regionData || typeof regionData !== 'object') {
      return findings;
    }

    // Acne Analysis
    const acneInfo = this.extractValue(regionData, 'acne', {});
    const acneSeverity = this.getStringValue(acneInfo, ['severity'], 'None');
    const lesionCount = this.getNumericValue(acneInfo, ['lesion_count'], 0);

    if (acneSeverity !== 'None' && acneSeverity !== 'Mild') {
      const priority = this.calculateAcnePriority(acneSeverity, lesionCount);
      findings.push({
        id: `acne-${regionName}`,
        area: regionName,
        condition: `Acne ${acneSeverity}`,
        severity: this.mapAcneSeverity(acneSeverity),
        priority,
        description: `${acneSeverity} acne with ${lesionCount} lesions detected in ${regionName}`,
        actionRequired: this.getAcneAction(acneSeverity),
        urgency: this.getAcneUrgency(acneSeverity)
      });
    }

    // Pigmentation Issues
    const pigmentationInfo = this.extractValue(regionData, 'pigmentation', {});
    const pigmentationSeverity = this.getStringValue(pigmentationInfo, ['severity', 'uniformity'], 'Normal');
    const hyperpigmentationScore = this.getNumericValue(pigmentationInfo, ['hyperpigmentation_score'], 0);

    if (hyperpigmentationScore > 30 || pigmentationSeverity === 'Severe') {
      findings.push({
        id: `pigmentation-${regionName}`,
        area: regionName,
        condition: 'Pigmentation Irregularities',
        severity: hyperpigmentationScore > 70 ? 'high' : hyperpigmentationScore > 50 ? 'medium' : 'low',
        priority: Math.round(hyperpigmentationScore * 0.8),
        description: `Pigmentation issues detected with ${hyperpigmentationScore}% severity in ${regionName}`,
        actionRequired: 'Consider pigmentation treatment and sun protection',
        urgency: hyperpigmentationScore > 70 ? 'urgent' : 'routine'
      });
    }

    // Skin Texture Issues
    const textureInfo = this.extractValue(regionData, 'texture', {});
    const smoothnessScore = this.getNumericValue(textureInfo, ['smoothness_score'], 100);
    const roughnessLevel = this.getStringValue(textureInfo, ['roughness_level'], 'Smooth');

    if (smoothnessScore < 40 || roughnessLevel === 'Very Rough') {
      findings.push({
        id: `texture-${regionName}`,
        area: regionName,
        condition: 'Skin Texture Irregularities',
        severity: smoothnessScore < 20 ? 'high' : smoothnessScore < 40 ? 'medium' : 'low',
        priority: Math.round((100 - smoothnessScore) * 0.6),
        description: `Poor skin texture quality (${smoothnessScore}% smoothness) in ${regionName}`,
        actionRequired: 'Exfoliation and texture improvement treatments recommended',
        urgency: 'routine'
      });
    }

    // Hydration Issues
    const hydrationInfo = this.extractValue(regionData, 'hydration', {});
    const hydrationScore = this.getNumericValue(hydrationInfo, ['hydration_score'], 100);
    const dryAreasDetected = this.extractValue(hydrationInfo, 'dry_flaky_areas_detected', false);

    if (hydrationScore < 30 || dryAreasDetected) {
      findings.push({
        id: `hydration-${regionName}`,
        area: regionName,
        condition: 'Dehydration/Dryness',
        severity: hydrationScore < 20 ? 'medium' : 'low',
        priority: Math.round((100 - hydrationScore) * 0.5),
        description: `Low hydration levels (${hydrationScore}%) detected in ${regionName}`,
        actionRequired: 'Intensive moisturizing therapy and hydration protocol',
        urgency: 'routine'
      });
    }

    // Redness/Inflammation
    const rednessInfo = this.extractValue(regionData, 'redness', {});
    const rednessLevel = this.getStringValue(rednessInfo, ['level', 'severity'], 'None');
    const inflammationScore = this.getNumericValue(rednessInfo, ['inflammation_score'], 0);

    if (inflammationScore > 40 || rednessLevel === 'Severe') {
      findings.push({
        id: `inflammation-${regionName}`,
        area: regionName,
        condition: 'Inflammation/Redness',
        severity: inflammationScore > 70 ? 'high' : inflammationScore > 50 ? 'medium' : 'low',
        priority: Math.round(inflammationScore * 0.9),
        description: `${rednessLevel} inflammation detected with ${inflammationScore}% severity in ${regionName}`,
        actionRequired: 'Anti-inflammatory treatment and gentle skincare routine',
        urgency: inflammationScore > 70 ? 'urgent' : 'routine'
      });
    }

    return findings;
  }

  // Clinical priority calculation algorithms
  private static calculateAcnePriority(severity: string, lesionCount: number): number {
    const severityMultiplier = {
      'Mild': 20,
      'Moderate': 40,
      'Severe': 70,
      'Very Severe': 90
    };
    
    const baseScore = severityMultiplier[severity as keyof typeof severityMultiplier] || 0;
    const lesionBonus = Math.min(lesionCount * 2, 20);
    return Math.min(baseScore + lesionBonus, 100);
  }

  private static mapAcneSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' {
    switch (severity) {
      case 'Very Severe': return 'critical';
      case 'Severe': return 'high';
      case 'Moderate': return 'medium';
      default: return 'low';
    }
  }

  private static getAcneAction(severity: string): string {
    switch (severity) {
      case 'Very Severe': return 'Immediate dermatologist consultation for systemic therapy';
      case 'Severe': return 'Urgent dermatologist referral for combination therapy';
      case 'Moderate': return 'Professional acne treatment protocol';
      default: return 'Gentle acne management routine';
    }
  }

  private static getAcneUrgency(severity: string): 'immediate' | 'urgent' | 'routine' {
    switch (severity) {
      case 'Very Severe': return 'immediate';
      case 'Severe': return 'urgent';
      default: return 'routine';
    }
  }

  // Main analysis function
  public static analyzeFacialReport(analysisData: FacialAnalysisData): {
    findings: ClinicalFinding[];
    overallRiskLevel: 'low' | 'medium' | 'high' | 'critical';
  } {
    const allFindings: ClinicalFinding[] = [];

    // Analyze each facial region
    const regions = [
      { data: analysisData.forehead_analysis, name: 'Forehead' },
      { data: analysisData.right_cheek_analysis, name: 'Right Cheek' },
      { data: analysisData.left_cheek_analysis, name: 'Left Cheek' },
      { data: analysisData.nose_analysis, name: 'Nose' },
      { data: analysisData.chin_analysis, name: 'Chin' }
    ];

    regions.forEach(region => {
      const regionFindings = this.analyzeRegion(region.data, region.name);
      allFindings.push(...regionFindings);
    });

    // Determine overall risk level
    const overallRiskLevel = this.calculateOverallRisk(allFindings);

    // Sort findings by priority (highest first)
    allFindings.sort((a, b) => b.priority - a.priority);

    return {
      findings: allFindings,
      overallRiskLevel
    };
  }

  private static calculateOverallRisk(findings: ClinicalFinding[]): 'low' | 'medium' | 'high' | 'critical' {
    if (findings.length === 0) return 'low';

    const criticalCount = findings.filter(f => f.severity === 'critical').length;
    const highCount = findings.filter(f => f.severity === 'high').length;
    const immediateCount = findings.filter(f => f.urgency === 'immediate').length;
    const urgentCount = findings.filter(f => f.urgency === 'urgent').length;

    // Risk assessment algorithm
    if (criticalCount > 0 || immediateCount > 0) return 'critical';
    if (highCount >= 2 || urgentCount >= 3) return 'high';
    if (highCount >= 1 || urgentCount >= 1 || findings.length >= 5) return 'medium';
    return 'low';
  }

  // Get treatment recommendations based on findings
  public static getTreatmentRecommendations(findings: ClinicalFinding[]): string[] {
    const recommendations = new Set<string>();

    findings.forEach(finding => {
      switch (finding.condition.toLowerCase()) {
        case 'acne severe':
        case 'acne very severe':
          recommendations.add('Topical retinoids and antimicrobial therapy');
          recommendations.add('Consider oral antibiotics or isotretinoin');
          break;
        case 'pigmentation irregularities':
          recommendations.add('Hydroquinone or kojic acid treatments');
          recommendations.add('Chemical peels for pigmentation');
          recommendations.add('Strict sun protection protocol');
          break;
        case 'inflammation/redness':
          recommendations.add('Anti-inflammatory topical treatments');
          recommendations.add('Gentle, fragrance-free skincare routine');
          break;
        case 'dehydration/dryness':
          recommendations.add('Intensive moisturizing therapy');
          recommendations.add('Hyaluronic acid serums');
          break;
        case 'skin texture irregularities':
          recommendations.add('Regular exfoliation protocol');
          recommendations.add('Microneedling or laser resurfacing');
          break;
      }
    });

    return Array.from(recommendations);
  }
}