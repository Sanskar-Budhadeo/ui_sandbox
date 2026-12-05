export function generateHairAnalysisHTMLReport(analysisData: any, patientInfo?: any): string {
  const overall = analysisData.overall_analysis || {};
  const patientName = patientInfo?.full_name || 'Patient';
  const analysisDate = new Date(analysisData.created_at).toLocaleDateString();
  
  // Extract primary diagnosis
  const primaryDiagnosis = overall.primary_diagnosis || {};
  const differentialDiagnoses = overall.differential_diagnoses || [];
  
  // Regional data
  const regions = [
    { name: 'Frontal', data: analysisData.frontal_analysis || {}, color: '#2980b9', bgColor: '#f0f8ff' },
    { name: 'Crown', data: analysisData.crown_analysis || {}, color: '#8e44ad', bgColor: '#f9f6f2' },
    { name: 'Left Side', data: analysisData.left_side_analysis || {}, color: '#27ae60', bgColor: '#eafaf1' },
    { name: 'Right Side', data: analysisData.right_side_analysis || {}, color: '#f39c12', bgColor: '#fef9e7' },
    { name: 'Back', data: analysisData.back_analysis || {}, color: '#16a085', bgColor: '#edf7fa' },
    { name: 'Macro', data: analysisData.macro_analysis || {}, color: '#c0392b', bgColor: '#fdf2f2' }
  ];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Hair & Scalp Analysis Report - ${patientName}</title>
  <style>
    body {
      font-family: Arial, sans-serif; 
      color: #333; 
      line-height: 1.5; 
      max-width: 1000px; 
      margin: auto; 
      padding: 20px;
      background-color: #f9f9f9;
    }
    .header {
      background: white;
      padding: 20px;
      border-radius: 8px;
      margin-bottom: 20px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    h2 { color: #2c3e50; margin-top: 0; }
    h3 { color: #34495e; margin-top: 25px; }
    h4 { margin-top: 20px; color: #2e86de; }
    p, ul, ol { font-size: 16px; line-height: 1.6; }
    ul, ol { margin-left: 20px; }
    .region-section {
      margin-top: 25px; 
      padding: 15px; 
      border-radius: 8px;
      background: white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.05);
    }
    hr { margin: 30px 0; border-top: 1px dashed #ccc; }
    .footer-note {
      margin-top: 30px; 
      font-size: 14px; 
      color: #7f8c8d;
      text-align: center;
      font-style: italic;
    }
    .metric-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 10px;
      margin: 10px 0;
    }
    .metric-item {
      background: #f8f9fa;
      padding: 8px 12px;
      border-radius: 4px;
      border-left: 3px solid #3498db;
    }
    @media (max-width: 768px) {
      body { padding: 10px; }
      .metric-grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="header">
    <h2>🧑‍⚕️ Hair & Scalp Analysis Report</h2>
    <p><strong>Patient:</strong> ${patientName}</p>
    <p><strong>Analysis Date:</strong> ${analysisDate}</p>
    <p><strong>Overall Health Score:</strong> ${analysisData.overall_health_score || 'N/A'}/100</p>
  </div>

  <h3 style="color: #34495e;">🔍 Overall Summary</h3>
  <p><strong>Primary Concerns:</strong> ${primaryDiagnosis.primary_concerns || 'No specific concerns noted'}</p>
  <p><strong>Diagnosis:</strong> <span style="color:#d35400;">${primaryDiagnosis.name || 'Assessment pending'}</span> ${primaryDiagnosis.stage ? `(${primaryDiagnosis.stage})` : ''}</p>
  <p><strong>Rationale:</strong> ${primaryDiagnosis.rationale || 'Clinical assessment based on visual analysis'}</p>
  <p><strong>Severity:</strong> ${primaryDiagnosis.severity || 'To be determined'}</p>
  <p><strong>Region Most Affected:</strong> ${primaryDiagnosis.region_most_affected || 'Under evaluation'}</p>
  <p><strong>Confidence:</strong> ${primaryDiagnosis.confidence || 'N/A'}${primaryDiagnosis.confidence ? '%' : ''}</p>
  <p><strong>Treatment Priority:</strong> ${primaryDiagnosis.treatment_priority || 'Standard'}</p>
  <p><strong>Recommended Follow-Up:</strong> ${primaryDiagnosis.follow_up_recommendation || 'Standard follow-up as needed'}</p>

  ${differentialDiagnoses.length > 0 ? `
  <h4 style="margin-top:20px; color:#2e86de;">🩺 Differential Diagnosis</h4>
  ${differentialDiagnoses.map(dd => `
  <div style="margin-bottom: 15px; padding: 10px; background: #f8f9fa; border-radius: 4px;">
    <p><strong>Name:</strong> ${dd.name || 'N/A'}</p>
    <p><strong>Rationale:</strong> ${dd.rationale || 'Clinical consideration'}</p>
    <p><strong>Confidence:</strong> ${dd.confidence || 'N/A'}${dd.confidence ? '%' : ''}</p>
    ${dd.additional_tests ? `<p><strong>Additional Tests:</strong> ${dd.additional_tests}</p>` : ''}
    ${dd.distinguishing_features ? `<p><strong>Distinguishing Features:</strong> ${dd.distinguishing_features}</p>` : ''}
  </div>
  `).join('')}
  ` : ''}

  <hr style="margin: 30px 0; border-top: 1px dashed #ccc;" />

  <h3 style="color: #34495e;">📍 Region-Wise Analysis</h3>

  ${regions.map(region => {
    const data = region.data;
    return `
  <div class="region-section" style="border-left: 5px solid ${region.color}; background-color: ${region.bgColor};">
    <h4>🗺️ ${region.name} Region</h4>
    <p><strong>Summary:</strong> ${data.summary || `The ${region.name.toLowerCase()} region analysis shows normal characteristics with standard hair and scalp health parameters.`}</p>
    
    <div class="metric-grid">
      ${data.health_score ? `<div class="metric-item"><strong>Health Score:</strong> ${data.health_score}</div>` : ''}
      ${data.hydration_score ? `<div class="metric-item"><strong>Hydration:</strong> ${data.hydration_score} | Scalp Condition: ${data.scalp_condition || 'healthy'}</div>` : ''}
      ${data.sebum_level ? `<div class="metric-item"><strong>Sebum Level:</strong> ${data.sebum_level} | Shine: ${data.shine || 'No'}</div>` : ''}
      ${data.follicles_per_cm2 ? `<div class="metric-item"><strong>Follicles/cm²:</strong> ${data.follicles_per_cm2} (Visible: ${data.visible_follicles || data.follicles_per_cm2})</div>` : ''}
      ${data.miniaturized_hairs_count ? `<div class="metric-item"><strong>Miniaturized Hairs:</strong> ${data.miniaturized_hairs_count} | Blocked: ${data.blocked_follicles || 0} | Empty: ${data.empty_follicles || 0}</div>` : ''}
      ${data.hair_thickness ? `<div class="metric-item"><strong>Thickness:</strong> ${data.hair_thickness} microns | Uniformity: ${data.uniformity || 'even'}</div>` : ''}
      ${data.shedding_count ? `<div class="metric-item"><strong>Shedding:</strong> ${data.shedding_count} | Alopecia: ${data.alopecia_severity || 'none'}</div>` : ''}
      ${data.anagen_telogen_ratio ? `<div class="metric-item"><strong>Growth Phase:</strong> ${data.anagen_telogen_ratio} Anagen:Telogen ratio</div>` : ''}
      ${data.scalp_sensitivity ? `<div class="metric-item"><strong>Scalp Sensitivity:</strong> ${data.scalp_sensitivity}</div>` : ''}
    </div>

    ${data.recommended_actions && data.recommended_actions.length > 0 ? `
    <p><strong>Recommended Actions:</strong></p>
    <ul>
      ${data.recommended_actions.map(action => `<li>${action}</li>`).join('')}
    </ul>
    ` : '<p><strong>Recommended Actions:</strong> Continue standard hair care routine</p>'}
  </div>
  `;
  }).join('')}

  <div class="footer-note">
    📄 This report is generated from image analysis and clinical metrics. For a medical opinion, consult a licensed specialist.
  </div>
</body>
</html>`;
}

export function generateComparisonHTMLReport(comparisonData: any): string {
  const {
    comparison_summary,
    key_changes = [],
    treatment_effectiveness,
    recommendations = [],
    next_steps = [],
    progress_timeline,
    visual_changes = {}
  } = comparisonData;

  // Extract image URLs and dates
  const baselineImage = visual_changes.baseline_image;
  const followupImage = visual_changes.followup_image;
  const baselineDate = visual_changes.baseline_date ? new Date(visual_changes.baseline_date).toLocaleDateString() : 'N/A';
  const followupDate = visual_changes.followup_date ? new Date(visual_changes.followup_date).toLocaleDateString() : 'N/A';
  const duration = progress_timeline?.duration_days || 0;

  // Format treatment effectiveness analysis
  const treatmentAnalysis = typeof treatment_effectiveness === 'string' 
    ? treatment_effectiveness 
    : 'Treatment effectiveness analysis not available.';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Skin Scan Comparison Report</title>
  <style>
    body {
      font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
      background-color: #f7f8fa;
      margin: 0;
      padding: 20px;
      color: #333;
    }
    .report-container {
      max-width: 800px;
      margin: auto;
      background: #fff;
      padding: 30px;
      border-radius: 12px;
      box-shadow: 0 0 10px rgba(0,0,0,0.05);
    }
    h4 {
      font-size: 24px;
      margin-bottom: 10px;
      color: #005a8d;
    }
    h5 {
      font-size: 20px;
      margin-top: 25px;
      color: #2a3f54;
    }
    p, ul, ol {
      font-size: 16px;
      line-height: 1.6;
    }
    ul, ol {
      margin-left: 20px;
    }
    .footer-note {
      margin-top: 30px;
      font-size: 14px;
      color: #888;
    }
    .image-comparison {
      display: flex;
      gap: 20px;
      margin: 20px 0;
      align-items: center;
    }
    .image-container {
      flex: 1;
      text-align: center;
    }
    .image-container img {
      max-width: 100%;
      height: 300px;
      object-fit: cover;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    .image-label {
      font-weight: bold;
      margin-bottom: 8px;
      color: #2a3f54;
    }
    .image-date {
      font-size: 14px;
      color: #666;
      margin-top: 5px;
    }
    .no-image {
      height: 300px;
      background-color: #f0f0f0;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #666;
      font-style: italic;
    }
    @media (max-width: 600px) {
      .image-comparison {
        flex-direction: column;
      }
    }
  </style>
</head>
<body>
  <div class="report-container">
    <h4>🧪 Skin Scan Comparison Report</h4>

    <!-- Summary Overview -->
    <p><strong>Summary:</strong>
      ${comparison_summary || 'No summary available.'}
    </p>

    <!-- Before/After Images -->
    <h5>📸 Before/After Comparison</h5>
    <div class="image-comparison">
      <div class="image-container">
        <div class="image-label">Baseline Image</div>
        ${baselineImage 
          ? `<img src="${baselineImage}" alt="Baseline scan" />` 
          : '<div class="no-image">Baseline image not available</div>'
        }
        <div class="image-date">${baselineDate}</div>
      </div>
      <div class="image-container">
        <div class="image-label">Follow-up Image</div>
        ${followupImage 
          ? `<img src="${followupImage}" alt="Follow-up scan" />` 
          : '<div class="no-image">Follow-up image not available</div>'
        }
        <div class="image-date">${followupDate}</div>
      </div>
    </div>

    <!-- Key Changes -->
    <h5>🔍 Key Changes</h5>
    ${key_changes.length > 0 
      ? `<ul>${key_changes.map(change => `<li>${change}</li>`).join('')}</ul>`
      : '<p>No significant changes detected.</p>'
    }

    <!-- Treatment Effectiveness -->
    <h5>💡 Treatment Effectiveness Analysis</h5>
    <p>${treatmentAnalysis}</p>

    <!-- Recommendations -->
    <h5>📝 Recommendations</h5>
    ${recommendations.length > 0 
      ? `<ul>${recommendations.map(rec => `<li>${rec}</li>`).join('')}</ul>`
      : '<p>No specific recommendations available.</p>'
    }

    <!-- Next Steps -->
    <h5>🚀 Next Steps</h5>
    ${next_steps.length > 0 
      ? `<ul>${next_steps.map(step => `<li>${step}</li>`).join('')}</ul>`
      : '<p>No specific next steps available.</p>'
    }

    <!-- Timeline -->
    <h5>📅 Progress Timeline</h5>
    <p>
      <strong>Duration:</strong> ${duration} day${duration !== 1 ? 's' : ''}<br />
      <strong>Baseline Date:</strong> ${baselineDate}<br />
      <strong>Follow-up Date:</strong> ${followupDate}
    </p>

    <!-- Footer -->
    <p class="footer-note">
      This report is generated for clinical documentation and treatment planning. Please consult a dermatologist for personalized care.
    </p>
  </div>
</body>
</html>`;
}