import { forwardRef } from 'react';

const S = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-3">
    <h3 className="text-lg font-semibold border-b border-border pb-2">{title}</h3>
    {children}
  </section>
);

export const ClinicalTrialProtocol = forwardRef<HTMLDivElement>((_, ref) => (
  <div ref={ref} className="p-8 space-y-8 text-foreground text-sm leading-relaxed print:text-black">
    <div className="text-center border-b border-border pb-4">
      <h2 className="text-2xl font-bold">Clinical Trial Protocol</h2>
      <p className="text-muted-foreground mt-1">Protocol No: MKN-CTP-001 | Version 1.0</p>
    </div>

    <S title="1. Study Title">
      <p className="font-medium">
        "Prospective, Multi-Centre Evaluation of the Medikno Dermatoscope CDSS for AI-Assisted Dermatological Image Analysis: Concordance with Board-Certified Dermatologist Assessment"
      </p>
    </S>

    <S title="2. Study Objectives">
      <div className="space-y-2">
        <p><strong>Primary Objective:</strong> To evaluate the diagnostic concordance of the Medikno Dermatoscope CDSS AI analysis with board-certified dermatologist assessments across the three analysis modalities (Facial, Hair, Targeted Skin).</p>
        <p><strong>Secondary Objectives:</strong></p>
        <ul className="list-disc ml-6 space-y-1">
          <li>Assess the sensitivity and specificity of AI-generated findings</li>
          <li>Evaluate time-to-report compared to manual assessment</li>
          <li>Measure clinician satisfaction and workflow integration</li>
          <li>Assess inter-rater agreement between AI and multiple dermatologists</li>
          <li>Evaluate patient safety and adverse event rates</li>
        </ul>
      </div>
    </S>

    <S title="3. Study Design">
      <p>Prospective, multi-centre, non-randomised, single-arm diagnostic accuracy study with blinded comparison between AI-generated reports and expert dermatologist ground truth.</p>
      <table className="w-full border border-border text-xs mt-3">
        <tbody>
          {[
            ['Study Type', 'Diagnostic accuracy / Performance evaluation'],
            ['Design', 'Prospective, multi-centre, single-arm'],
            ['Blinding', 'AI analysis blinded to expert assessors; expert assessment blinded to AI output'],
            ['Duration', '12 months (6 months enrolment + 6 months follow-up)'],
            ['Number of Sites', '3–5 dermatology centres'],
            ['Target Enrolment', '500 patients (see sample size justification)'],
          ].map(([k, v]) => (
            <tr key={k} className="border-b border-border">
              <td className="px-3 py-2 font-medium bg-muted/50 w-1/3">{k}</td>
              <td className="px-3 py-2">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </S>

    <S title="4. Patient Population">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <h4 className="font-medium mb-2">Inclusion Criteria</h4>
          <ul className="list-disc ml-5 space-y-1 text-xs">
            <li>Age ≥ 18 years</li>
            <li>Presenting to participating dermatology clinic</li>
            <li>Willing to undergo standard dermatological photography</li>
            <li>Able to provide informed consent</li>
            <li>At least one evaluable dermatological concern</li>
          </ul>
        </div>
        <div>
          <h4 className="font-medium mb-2">Exclusion Criteria</h4>
          <ul className="list-disc ml-5 space-y-1 text-xs">
            <li>Age &lt; 18 years</li>
            <li>Unable to provide informed consent</li>
            <li>Emergency dermatological conditions</li>
            <li>Conditions requiring immediate biopsy</li>
            <li>Active participation in other device trials</li>
            <li>Conditions preventing adequate image capture</li>
          </ul>
        </div>
      </div>
    </S>

    <S title="5. Sample Size Justification">
      <p>Based on an expected concordance rate of 80% (AI vs dermatologist), with 95% confidence interval width of ±5%, the required sample size is approximately 246 patients per analysis type. Accounting for 15% dropout and protocol deviations, a target of 500 patients total will be enrolled, with distribution across:</p>
      <ul className="list-disc ml-6 space-y-1">
        <li>Facial Analysis: ~200 patients</li>
        <li>Hair Analysis: ~150 patients</li>
        <li>Targeted Skin Analysis: ~200 patients</li>
      </ul>
      <p className="text-xs text-muted-foreground mt-2">Note: Some patients may undergo multiple analysis types.</p>
    </S>

    <S title="6. Study Procedures">
      <ol className="list-decimal ml-6 space-y-2">
        <li><strong>Screening & Consent:</strong> Patient eligibility verification and informed consent</li>
        <li><strong>Image Capture:</strong> Standardised dermatological photography per protocol imaging guidelines</li>
        <li><strong>AI Analysis:</strong> Images submitted to Medikno CDSS for automated analysis (blinded)</li>
        <li><strong>Expert Assessment:</strong> Independent dermatologist evaluation without AI results (blinded)</li>
        <li><strong>Concordance Evaluation:</strong> Comparison of AI findings with expert ground truth by independent adjudicator</li>
        <li><strong>Follow-up:</strong> 30-day safety follow-up for adverse event monitoring</li>
      </ol>
    </S>

    <S title="7. Endpoints">
      <div className="space-y-3">
        <div>
          <h4 className="font-medium">Primary Endpoint</h4>
          <p>Overall concordance rate between AI analysis and dermatologist ground truth, measured as percentage agreement on primary findings/diagnosis across all analysis types.</p>
        </div>
        <div>
          <h4 className="font-medium">Secondary Endpoints</h4>
          <ul className="list-disc ml-6 space-y-1">
            <li>Sensitivity and specificity for individual condition categories</li>
            <li>Time from image capture to report availability (AI) vs manual assessment time</li>
            <li>Clinician satisfaction score (Likert scale, 1–5)</li>
            <li>Cohen's kappa for inter-rater agreement</li>
            <li>Rate of device-related adverse events</li>
            <li>Image quality acceptance rate</li>
          </ul>
        </div>
      </div>
    </S>

    <S title="8. Statistical Analysis Plan">
      <ul className="list-disc ml-6 space-y-1">
        <li>Primary analysis: Cohen's kappa coefficient for concordance with 95% CI</li>
        <li>Sensitivity/Specificity calculated per condition category with exact binomial CIs</li>
        <li>McNemar's test for paired comparison of diagnostic accuracy</li>
        <li>Bland-Altman analysis for continuous scoring comparisons</li>
        <li>Subgroup analyses by: analysis type, skin phototype (Fitzpatrick I–VI), condition severity</li>
        <li>Missing data handled via multiple imputation where appropriate</li>
        <li>All analyses performed using R (v4.3+) or SAS (v9.4+)</li>
      </ul>
    </S>

    <S title="9. Safety Monitoring">
      <p>A Data Safety Monitoring Board (DSMB) will be established. Since the device provides decision support only and does not directly treat patients, the risk profile is low. Safety monitoring includes:</p>
      <ul className="list-disc ml-6 space-y-1">
        <li>Documentation of any diagnostic delays attributable to the device</li>
        <li>Recording of false negatives that could lead to missed diagnoses</li>
        <li>Patient-reported adverse experiences (e.g., anxiety from AI findings)</li>
        <li>Interim safety review after first 100 patients enrolled</li>
      </ul>
    </S>
  </div>
));

ClinicalTrialProtocol.displayName = 'ClinicalTrialProtocol';
