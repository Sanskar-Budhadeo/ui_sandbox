import { forwardRef } from 'react';

export const InvestigatorBrochure = forwardRef<HTMLDivElement>((_, ref) => (
  <div ref={ref} className="p-8 space-y-8 text-foreground text-sm leading-relaxed print:text-black">
    <div className="text-center border-b border-border pb-4">
      <h2 className="text-2xl font-bold">Investigator's Brochure</h2>
      <p className="text-muted-foreground mt-1">Document Ref: MKN-IB-001 | Version 1.0</p>
    </div>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">1. Device Overview</h3>
      <p>The Medikno Dermatoscope CDSS is a cloud-based AI-powered clinical decision support system for dermatology. It analyses patient skin, facial, and scalp images to generate structured reports with health scores, findings, and recommendations. The device is intended exclusively for use by qualified healthcare professionals as a supplementary diagnostic aid.</p>
      <p>The system does not autonomously diagnose, treat, or prescribe. All AI-generated outputs are clearly labelled as decision support and require clinician validation before any clinical action.</p>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">2. Previous Studies & Bench Testing</h3>
      <div className="space-y-2">
        <p><strong>Internal Validation Study (2024–2025):</strong></p>
        <ul className="list-disc ml-6 space-y-1">
          <li>Dataset: 2,000+ dermatological images across Fitzpatrick skin types I–VI</li>
          <li>Comparison against board-certified dermatologist assessments</li>
          <li>Preliminary concordance rate: 78–82% for primary condition identification</li>
          <li>Confidence score calibration within ±12% of actual accuracy</li>
        </ul>
        <p><strong>Software Verification Testing:</strong></p>
        <ul className="list-disc ml-6 space-y-1">
          <li>Image processing pipeline tested across 500+ image quality scenarios</li>
          <li>Edge case testing for unusual lighting, angles, and skin conditions</li>
          <li>Load testing confirming &lt;30s response time under concurrent usage</li>
          <li>Security penetration testing with no critical vulnerabilities identified</li>
        </ul>
      </div>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">3. Known Limitations</h3>
      <ul className="list-disc ml-6 space-y-1">
        <li>AI performance may vary across different Fitzpatrick skin types; validation across all types is a key objective of this trial</li>
        <li>Image quality significantly impacts analysis accuracy — standardised photography protocols must be followed</li>
        <li>The system is not designed for dermoscopic (polarised/non-polarised) microscopy images</li>
        <li>Rare or atypical presentations may not be well-represented in the AI training data</li>
        <li>The system requires internet connectivity for AI analysis processing</li>
        <li>Conditions requiring urgent biopsy or histopathological correlation are outside the intended use</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">4. Contraindications</h3>
      <ul className="list-disc ml-6 space-y-1">
        <li>Emergency dermatological conditions requiring immediate intervention</li>
        <li>Sole basis for diagnosis or treatment decisions</li>
        <li>Paediatric patients under 12 years (not validated)</li>
        <li>Non-dermatological image analysis</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">5. Instructions for Use in Clinical Trial</h3>
      <div className="space-y-2">
        <p><strong>5.1 System Access:</strong> Each investigator site will receive login credentials for the Medikno platform with trial-specific roles and permissions.</p>
        <p><strong>5.2 Patient Workflow:</strong></p>
        <ol className="list-decimal ml-6 space-y-1">
          <li>Verify patient eligibility and obtain informed consent</li>
          <li>Register patient in the system (pseudonymised subject ID only)</li>
          <li>Create a new scan session linked to the trial protocol</li>
          <li>Capture images per the standardised photography protocol (provided separately)</li>
          <li>Submit images for AI analysis</li>
          <li>Record AI results in the Case Report Form (Section D)</li>
          <li>Independently perform clinical assessment (blinded to AI results)</li>
          <li>Record clinical assessment in the CRF (Section E)</li>
          <li>Complete concordance assessment (Section F) — may be done by adjudicator</li>
        </ol>
        <p><strong>5.3 Reporting:</strong> All adverse events must be reported within 24 hours via the CRF. Serious adverse events must be reported to the Sponsor immediately by phone/email.</p>
        <p><strong>5.4 Technical Support:</strong> 24/7 technical support available at <span className="font-mono">support@example.com</span> for system issues during the trial period.</p>
      </div>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">6. Contact Information</h3>
      <table className="w-full border border-border text-xs">
        <tbody>
          {[
            ['Sponsor', 'Karsun Inno LLP'],
            ['Principal Investigator', '[To be designated]'],
            ['Medical Monitor', '[To be designated]'],
            ['Technical Support', 'support@example.com'],
            ['Regulatory Contact', 'regulatory@example.com'],
          ].map(([role, contact]) => (
            <tr key={role} className="border-b border-border">
              <td className="px-3 py-2 font-medium bg-muted/50 w-1/3">{role}</td>
              <td className="px-3 py-2">{contact}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  </div>
));

InvestigatorBrochure.displayName = 'InvestigatorBrochure';
