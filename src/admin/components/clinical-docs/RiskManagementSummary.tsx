import { forwardRef } from 'react';

export const RiskManagementSummary = forwardRef<HTMLDivElement>((_, ref) => (
  <div ref={ref} className="p-8 space-y-8 text-foreground text-sm leading-relaxed print:text-black">
    <div className="text-center border-b border-border pb-4">
      <h2 className="text-2xl font-bold">Risk Management Summary</h2>
      <p className="text-muted-foreground mt-1">Per ISO 14971:2019 | Document Ref: MKN-RM-001</p>
    </div>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">1. Scope</h3>
      <p>This document summarises the risk management activities performed for the Medikno Dermatoscope CDSS in accordance with ISO 14971:2019. It covers hazard identification, risk estimation, risk evaluation, risk controls, and residual risk assessment.</p>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">2. Hazard Identification</h3>
      <div className="overflow-x-auto">
        <table className="w-full border border-border text-xs">
          <thead>
            <tr className="bg-muted/50">
              <th className="px-2 py-2 text-left border-r border-border">ID</th>
              <th className="px-2 py-2 text-left border-r border-border">Hazard</th>
              <th className="px-2 py-2 text-left border-r border-border">Harm</th>
              <th className="px-2 py-2 text-left">Hazardous Situation</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['H-01', 'False negative (missed condition)', 'Delayed diagnosis / treatment', 'AI fails to identify a clinically significant finding'],
              ['H-02', 'False positive', 'Unnecessary anxiety, procedures', 'AI incorrectly flags a benign condition as concerning'],
              ['H-03', 'Poor image quality', 'Inaccurate analysis', 'Inadequate lighting, focus, or angle leads to unreliable results'],
              ['H-04', 'Data breach', 'Privacy violation', 'Unauthorised access to patient images or medical data'],
              ['H-05', 'System unavailability', 'Delayed care', 'Server outage prevents access to analysis during consultation'],
              ['H-06', 'Over-reliance on AI', 'Misdiagnosis', 'Clinician accepts AI findings without independent clinical assessment'],
              ['H-07', 'Incorrect patient mapping', 'Wrong patient report', 'Analysis results displayed for the wrong patient'],
            ].map(([id, hazard, harm, situation]) => (
              <tr key={id} className="border-t border-border">
                <td className="px-2 py-2 border-r border-border font-mono">{id}</td>
                <td className="px-2 py-2 border-r border-border">{hazard}</td>
                <td className="px-2 py-2 border-r border-border">{harm}</td>
                <td className="px-2 py-2">{situation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">3. Risk Analysis Matrix</h3>
      <p>Severity × Probability matrix (per ISO 14971 Annex D guidance):</p>
      <div className="overflow-x-auto">
        <table className="w-full border border-border text-xs text-center">
          <thead>
            <tr className="bg-muted/50">
              <th className="px-2 py-2 border-r border-border"></th>
              <th className="px-2 py-2 border-r border-border">Negligible</th>
              <th className="px-2 py-2 border-r border-border">Minor</th>
              <th className="px-2 py-2 border-r border-border">Serious</th>
              <th className="px-2 py-2">Critical</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['Frequent', 'M', 'H', 'H', 'H'],
              ['Probable', 'L', 'M', 'H', 'H'],
              ['Occasional', 'L', 'M', 'M', 'H'],
              ['Remote', 'L', 'L', 'M', 'M'],
              ['Improbable', 'L', 'L', 'L', 'M'],
            ].map(([prob, ...vals]) => (
              <tr key={prob} className="border-t border-border">
                <td className="px-2 py-2 border-r border-border font-medium bg-muted/50 text-left">{prob}</td>
                {vals.map((v, i) => (
                  <td key={i} className={`px-2 py-2 border-r border-border font-bold ${v === 'H' ? 'text-destructive' : v === 'M' ? 'text-scoring-average' : 'text-scoring-excellent'}`}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">4. Risk Controls Implemented</h3>
      <div className="overflow-x-auto">
        <table className="w-full border border-border text-xs">
          <thead>
            <tr className="bg-muted/50">
              <th className="px-2 py-2 text-left border-r border-border">Hazard</th>
              <th className="px-2 py-2 text-left border-r border-border">Pre-Control Risk</th>
              <th className="px-2 py-2 text-left border-r border-border">Control Measure</th>
              <th className="px-2 py-2 text-left">Post-Control Risk</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['H-01: False negative', 'High', 'Mandatory disclaimer: "Not a substitute for clinical judgment." Confidence thresholds flag low-certainty results. Physician oversight required.', 'Medium'],
              ['H-02: False positive', 'Medium', 'Disclaimer banners. Results presented as "suggestions" not diagnoses. Clinician must validate.', 'Low'],
              ['H-03: Poor image quality', 'Medium', 'Image quality scoring with rejection thresholds. Capture guidelines displayed. Re-capture prompts.', 'Low'],
              ['H-04: Data breach', 'High', 'AES-256 encryption. RLS policies. HIPAA compliance. Audit logging. JWT session management.', 'Low'],
              ['H-05: System unavailability', 'Medium', 'Cloud infrastructure with 99.9% SLA. Graceful degradation. Offline mode for data capture.', 'Low'],
              ['H-06: Over-reliance', 'High', '"Decision support only" labelling on all reports. Training materials for investigators. Mandatory independent assessment per protocol.', 'Medium'],
              ['H-07: Wrong patient', 'High', 'Patient ID verification at each step. Session-based data isolation. RLS enforcement.', 'Low'],
            ].map(([hazard, pre, control, post]) => (
              <tr key={hazard} className="border-t border-border">
                <td className="px-2 py-2 border-r border-border font-medium">{hazard}</td>
                <td className={`px-2 py-2 border-r border-border font-bold ${pre === 'High' ? 'text-destructive' : 'text-scoring-average'}`}>{pre}</td>
                <td className="px-2 py-2 border-r border-border">{control}</td>
                <td className={`px-2 py-2 font-bold ${post === 'Medium' ? 'text-scoring-average' : 'text-scoring-excellent'}`}>{post}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">5. Residual Risk Acceptability</h3>
      <p>After implementation of all risk controls, the overall residual risk of the Medikno Dermatoscope CDSS is assessed as <strong>ACCEPTABLE</strong>. The device operates as a clinical decision support tool and does not autonomously make diagnostic or treatment decisions. All residual risks are mitigated by mandatory physician oversight and the device's advisory-only nature.</p>
      <p>The benefit-risk analysis confirms that the clinical benefits of AI-assisted dermatological image analysis (improved efficiency, consistency, and supplementary diagnostic insights) outweigh the residual risks when the device is used as intended.</p>
    </section>
  </div>
));

RiskManagementSummary.displayName = 'RiskManagementSummary';
