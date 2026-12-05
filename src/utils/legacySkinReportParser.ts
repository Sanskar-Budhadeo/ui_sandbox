/**
 * Legacy Skin Report HTML Parser
 * Extracts structured data from legacy HTML reports for visual display
 */

export interface LegacyPrimaryDiagnosis {
  name: string;
  confidencePercent: number;
  icd10Code: string;
  clinicalRationale: string;
}

export interface LegacySeverity {
  overall: 'mild' | 'moderate' | 'severe' | 'critical';
  functionalImpact: string;
  urgencyLevel: string;
  triageCategory: string;
}

export interface LegacyRisks {
  malignancy: 'minimal' | 'low' | 'moderate' | 'high';
  infection: 'minimal' | 'low' | 'moderate' | 'high';
  progression: 'stable' | 'slow' | 'moderate' | 'rapid';
}

export interface LegacyDifferentialDiagnosis {
  name: string;
  confidence: number;
}

export interface LegacyReportData {
  primaryDiagnosis: LegacyPrimaryDiagnosis;
  severity: LegacySeverity;
  risks: LegacyRisks;
  differentialDiagnoses: LegacyDifferentialDiagnosis[];
  morphology?: string;
  distribution?: string;
  region?: string;
}

// Score mapping utilities
export const severityToScore: Record<string, number> = {
  'mild': 25,
  'moderate': 50,
  'severe': 75,
  'critical': 100
};

export const riskToScore: Record<string, number> = {
  'minimal': 10,
  'low': 25,
  'moderate': 50,
  'high': 75,
  'very_high': 90
};

export const progressionToScore: Record<string, number> = {
  'stable': 10,
  'slow': 30,
  'moderate': 50,
  'rapid': 75
};

/**
 * Calculate composite risk score from individual risks
 */
export const calculateRiskComposite = (risks: LegacyRisks): number => {
  const malScore = riskToScore[risks.malignancy] || 25;
  const infScore = riskToScore[risks.infection] || 25;
  const progScore = progressionToScore[risks.progression] || 30;
  return Math.round((malScore + infScore + progScore) / 3);
};

/**
 * Extract primary diagnosis from HTML
 */
function extractPrimaryDiagnosis(html: string): LegacyPrimaryDiagnosis {
  // Try multiple patterns for diagnosis name
  let name = 'Unknown Condition';
  
  // Pattern 1: Large bold text in diagnosis section
  const nameMatch1 = html.match(/<div[^>]*style="[^"]*font-size:\s*20px[^"]*font-weight:\s*700[^"]*"[^>]*>([^<]+)<\/div>/i);
  const nameMatch2 = html.match(/<div[^>]*style="[^"]*font-weight:\s*700[^"]*font-size:\s*20px[^"]*"[^>]*>([^<]+)<\/div>/i);
  // Pattern 2: Condition name after "Primary Diagnosis" header
  const nameMatch3 = html.match(/Primary\s+Diagnosis[\s\S]*?<(?:span|div)[^>]*>([A-Z][^<]{3,50})<\/(?:span|div)>/i);
  // Pattern 3: Look for condition after strong tag
  const nameMatch4 = html.match(/<strong>(?:Condition|Diagnosis):<\/strong>\s*([^<]+)/i);
  
  if (nameMatch1?.[1]) name = nameMatch1[1].trim();
  else if (nameMatch2?.[1]) name = nameMatch2[1].trim();
  else if (nameMatch3?.[1]) name = nameMatch3[1].trim();
  else if (nameMatch4?.[1]) name = nameMatch4[1].trim();
  
  // Extract confidence percentage
  let confidencePercent = 75;
  const confidenceMatch1 = html.match(/Diagnostic\s+Confidence[\s\S]*?(\d+)%/i);
  const confidenceMatch2 = html.match(/Confidence[\s\S]*?<[^>]*>(\d+)%/i);
  const confidenceMatch3 = html.match(/<span[^>]*font-weight:\s*700[^>]*color:\s*#[^>]*>(\d+)%<\/span>/i);
  
  if (confidenceMatch1?.[1]) confidencePercent = parseInt(confidenceMatch1[1]);
  else if (confidenceMatch2?.[1]) confidencePercent = parseInt(confidenceMatch2[1]);
  else if (confidenceMatch3?.[1]) confidencePercent = parseInt(confidenceMatch3[1]);
  
  // Extract ICD-10 code
  let icd10Code = 'N/A';
  const icd10Match1 = html.match(/ICD-10[\s\S]*?([A-Z]\d{2}(?:\.\d{1,2})?)/i);
  const icd10Match2 = html.match(/ICD-10\s+Code[\s\S]*?<[^>]*>([^<]+)</i);
  
  if (icd10Match1?.[1]) icd10Code = icd10Match1[1].trim();
  else if (icd10Match2?.[1]) icd10Code = icd10Match2[1].trim();
  
  // Extract clinical rationale
  let clinicalRationale = '';
  const rationaleMatch1 = html.match(/<strong>Clinical\s+Rationale:<\/strong>\s*([^<]+)/i);
  const rationaleMatch2 = html.match(/Clinical\s+Rationale[\s\S]*?<(?:p|span|div)[^>]*>([^<]{20,200})/i);
  
  if (rationaleMatch1?.[1]) clinicalRationale = rationaleMatch1[1].trim();
  else if (rationaleMatch2?.[1]) clinicalRationale = rationaleMatch2[1].trim();
  
  return {
    name,
    confidencePercent,
    icd10Code,
    clinicalRationale
  };
}

/**
 * Extract severity information from HTML
 */
function extractSeverity(html: string): LegacySeverity {
  // Extract overall severity
  let overall: 'mild' | 'moderate' | 'severe' | 'critical' = 'moderate';
  const severityMatch = html.match(/(?:Overall\s+)?Severity[\s\S]*?(MILD|MODERATE|SEVERE|CRITICAL)/i);
  if (severityMatch?.[1]) {
    overall = severityMatch[1].toLowerCase() as typeof overall;
  }
  
  // Extract functional impact
  let functionalImpact = 'None';
  const functionalMatch = html.match(/<strong>Functional\s+Impact:<\/strong>\s*([^<]+)/i);
  if (functionalMatch?.[1]) {
    functionalImpact = functionalMatch[1].trim();
  }
  
  // Extract urgency level
  let urgencyLevel = 'Routine';
  const urgencyMatch = html.match(/<strong>Urgency(?:\s+Level)?:<\/strong>\s*([^<]+)/i);
  const urgencyMatch2 = html.match(/Urgency[\s\S]*?(Immediate|Urgent|Routine|Monitor)/i);
  if (urgencyMatch?.[1]) urgencyLevel = urgencyMatch[1].trim();
  else if (urgencyMatch2?.[1]) urgencyLevel = urgencyMatch2[1].trim();
  
  // Extract triage category
  let triageCategory = 'Routine';
  const triageMatch = html.match(/<strong>Triage(?:\s+Category)?:<\/strong>\s*([^<]+)/i);
  const triageMatch2 = html.match(/Triage[\s\S]*?(immediate|urgent|same[_\s]day|48hrs?|routine|monitor)/i);
  if (triageMatch?.[1]) triageCategory = triageMatch[1].trim();
  else if (triageMatch2?.[1]) triageCategory = triageMatch2[1].trim().replace('_', ' ');
  
  return {
    overall,
    functionalImpact,
    urgencyLevel,
    triageCategory
  };
}

/**
 * Extract risk stratification from HTML
 */
function extractRisks(html: string): LegacyRisks {
  // Extract malignancy risk
  let malignancy: 'minimal' | 'low' | 'moderate' | 'high' = 'low';
  const malignancyMatch = html.match(/Malignancy\s+Risk[\s\S]*?(MINIMAL|LOW|MODERATE|HIGH)/i);
  if (malignancyMatch?.[1]) {
    malignancy = malignancyMatch[1].toLowerCase() as typeof malignancy;
  }
  
  // Extract infection risk
  let infection: 'minimal' | 'low' | 'moderate' | 'high' = 'low';
  const infectionMatch = html.match(/Infection\s+Risk[\s\S]*?(MINIMAL|LOW|MODERATE|HIGH)/i);
  const infectionMatch2 = html.match(/<strong>Infection\s+Risk:<\/strong>\s*(\w+)/i);
  if (infectionMatch?.[1]) infection = infectionMatch[1].toLowerCase() as typeof infection;
  else if (infectionMatch2?.[1]) infection = infectionMatch2[1].toLowerCase() as typeof infection;
  
  // Extract progression risk
  let progression: 'stable' | 'slow' | 'moderate' | 'rapid' = 'stable';
  const progressionMatch = html.match(/Progression\s+Risk[\s\S]*?(STABLE|SLOW|MODERATE|RAPID)/i);
  const progressionMatch2 = html.match(/<strong>Progression\s+Risk:<\/strong>\s*(\w+)/i);
  if (progressionMatch?.[1]) progression = progressionMatch[1].toLowerCase() as typeof progression;
  else if (progressionMatch2?.[1]) progression = progressionMatch2[1].toLowerCase() as typeof progression;
  
  return {
    malignancy,
    infection,
    progression
  };
}

/**
 * Extract differential diagnoses from HTML
 */
function extractDifferentialDiagnoses(html: string): LegacyDifferentialDiagnosis[] {
  const differentials: LegacyDifferentialDiagnosis[] = [];
  
  // Pattern: Look for differential diagnosis section
  const diffSection = html.match(/Differential\s+Diagnos(?:is|es)[\s\S]*?(?=<\/section>|<section|<h[12]|Risk\s+Stratification)/i);
  
  if (diffSection) {
    // Try to extract individual diagnoses with confidence
    const diagnoses = diffSection[0].matchAll(/([A-Z][a-zA-Z\s]{3,30})[\s\S]*?(\d{1,3})%/gi);
    for (const match of diagnoses) {
      if (match[1] && match[2]) {
        const name = match[1].trim();
        // Filter out non-diagnosis text
        if (!name.match(/^(the|and|or|with|from|this|that|confidence|diagnostic)/i)) {
          differentials.push({
            name,
            confidence: parseInt(match[2])
          });
        }
      }
    }
  }
  
  // Limit to top 3
  return differentials.slice(0, 3);
}

/**
 * Extract morphology/distribution information
 */
function extractClinicalDetails(html: string): { morphology?: string; distribution?: string; region?: string } {
  let morphology: string | undefined;
  let distribution: string | undefined;
  let region: string | undefined;
  
  const morphologyMatch = html.match(/<strong>(?:Primary\s+)?(?:Lesion\s+)?Type:<\/strong>\s*([^<]+)/i);
  if (morphologyMatch?.[1]) morphology = morphologyMatch[1].trim();
  
  const distributionMatch = html.match(/<strong>Distribution(?:\s+Pattern)?:<\/strong>\s*([^<]+)/i);
  if (distributionMatch?.[1]) distribution = distributionMatch[1].trim();
  
  const regionMatch = html.match(/<strong>(?:Body\s+)?Region:<\/strong>\s*([^<]+)/i);
  const regionMatch2 = html.match(/(?:Anatomical|Body)\s+Region[\s\S]*?<[^>]*>([^<]+)/i);
  if (regionMatch?.[1]) region = regionMatch[1].trim();
  else if (regionMatch2?.[1]) region = regionMatch2[1].trim();
  
  return { morphology, distribution, region };
}

/**
 * Main parser function - extracts structured data from legacy HTML report
 */
export function parseLegacyHtmlReport(html: string): LegacyReportData | null {
  if (!html || html.length < 100) {
    return null;
  }
  
  try {
    const primaryDiagnosis = extractPrimaryDiagnosis(html);
    const severity = extractSeverity(html);
    const risks = extractRisks(html);
    const differentialDiagnoses = extractDifferentialDiagnoses(html);
    const clinicalDetails = extractClinicalDetails(html);
    
    return {
      primaryDiagnosis,
      severity,
      risks,
      differentialDiagnoses,
      ...clinicalDetails
    };
  } catch (error) {
    console.error('Error parsing legacy HTML report:', error);
    return null;
  }
}
