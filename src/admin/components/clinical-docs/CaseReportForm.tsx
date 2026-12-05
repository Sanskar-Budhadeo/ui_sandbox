import { forwardRef } from 'react';

const Field = ({ label, wide }: { label: string; wide?: boolean }) => (
  <div className={wide ? 'col-span-2' : ''}>
    <label className="text-xs text-muted-foreground">{label}</label>
    <div className="border-b border-border mt-1 pb-3" />
  </div>
);

export const CaseReportForm = forwardRef<HTMLDivElement>((_, ref) => (
  <div ref={ref} className="p-8 space-y-8 text-foreground text-sm print:text-black">
    <div className="text-center border-b border-border pb-4">
      <h2 className="text-2xl font-bold">Case Report Form (CRF)</h2>
      <p className="text-muted-foreground mt-1">Protocol: MKN-CTP-001 | CRF Version 1.0</p>
    </div>

    {/* Header Info */}
    <div className="grid grid-cols-3 gap-4 border border-border p-4 rounded">
      <Field label="Site Number" />
      <Field label="Subject ID" />
      <Field label="Visit Date" />
    </div>

    {/* Section A: Demographics */}
    <section className="space-y-3">
      <h3 className="text-base font-semibold bg-muted/50 px-3 py-2 rounded">Section A: Patient Demographics</h3>
      <div className="grid grid-cols-2 gap-4 px-2">
        <Field label="Age (years)" />
        <Field label="Sex (M/F/Other)" />
        <Field label="Fitzpatrick Skin Type (I–VI)" />
        <Field label="Ethnicity" />
        <Field label="Relevant Medical History" wide />
        <Field label="Current Medications" wide />
      </div>
    </section>

    {/* Section B: Lesion/Condition */}
    <section className="space-y-3">
      <h3 className="text-base font-semibold bg-muted/50 px-3 py-2 rounded">Section B: Lesion / Condition Details</h3>
      <div className="grid grid-cols-2 gap-4 px-2">
        <Field label="Analysis Type (Facial / Hair / Targeted Skin)" />
        <Field label="Body Region" />
        <Field label="Chief Complaint" wide />
        <Field label="Duration of Condition" />
        <Field label="Previous Treatments" />
        <Field label="Clinical Description" wide />
      </div>
    </section>

    {/* Section C: Image Capture */}
    <section className="space-y-3">
      <h3 className="text-base font-semibold bg-muted/50 px-3 py-2 rounded">Section C: Image Capture Quality Checklist</h3>
      <div className="px-2 space-y-2">
        {[
          'Adequate lighting (no harsh shadows or overexposure)',
          'Focus is sharp on the area of interest',
          'Correct distance maintained per imaging protocol',
          'No obstructions (hair, clothing, accessories)',
          'Multiple angles captured where required',
          'Patient identifier visible in metadata (not in image)',
        ].map((item, i) => (
          <label key={i} className="flex items-center gap-2 text-xs">
            <span className="w-4 h-4 border border-border rounded-sm flex-shrink-0" />
            {item}
          </label>
        ))}
        <Field label="Image Quality Score (1–5)" />
        <Field label="Number of Images Captured" />
      </div>
    </section>

    {/* Section D: AI Results */}
    <section className="space-y-3">
      <h3 className="text-base font-semibold bg-muted/50 px-3 py-2 rounded">Section D: AI Analysis Results</h3>
      <div className="grid grid-cols-2 gap-4 px-2">
        <Field label="Analysis ID" />
        <Field label="Analysis Timestamp" />
        <Field label="Overall Health Score (0–100)" />
        <Field label="Confidence Score (%)" />
        <Field label="Primary Findings" wide />
        <Field label="AI-Generated Recommendations" wide />
        <Field label="Warnings / Alerts" wide />
      </div>
    </section>

    {/* Section E: Expert Assessment */}
    <section className="space-y-3">
      <h3 className="text-base font-semibold bg-muted/50 px-3 py-2 rounded">Section E: Dermatologist Ground-Truth Assessment</h3>
      <div className="grid grid-cols-2 gap-4 px-2">
        <Field label="Assessor Name & Qualifications" wide />
        <Field label="Clinical Diagnosis" wide />
        <Field label="Severity Grade (Mild / Moderate / Severe)" />
        <Field label="Recommended Treatment" wide />
      </div>
    </section>

    {/* Section F: Concordance */}
    <section className="space-y-3">
      <h3 className="text-base font-semibold bg-muted/50 px-3 py-2 rounded">Section F: Concordance Assessment</h3>
      <div className="grid grid-cols-2 gap-4 px-2">
        <Field label="Primary Finding Agreement (Yes / No / Partial)" />
        <Field label="Severity Agreement (Yes / No)" />
        <Field label="Discordance Details (if any)" wide />
        <Field label="Clinical Significance of Discordance" wide />
        <Field label="Adjudicator Comments" wide />
      </div>
    </section>

    {/* Section G: Adverse Events */}
    <section className="space-y-3">
      <h3 className="text-base font-semibold bg-muted/50 px-3 py-2 rounded">Section G: Adverse Events</h3>
      <div className="px-2 space-y-2">
        <label className="flex items-center gap-2 text-xs">
          <span className="w-4 h-4 border border-border rounded-sm flex-shrink-0" />
          No adverse events to report
        </label>
        <Field label="If yes, describe adverse event" wide />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Severity (Mild / Moderate / Severe)" />
          <Field label="Relationship to Device (Related / Unrelated / Possibly Related)" />
          <Field label="Action Taken" />
          <Field label="Outcome" />
        </div>
      </div>
    </section>

    {/* Signature */}
    <section className="border-t border-border pt-6">
      <div className="grid grid-cols-3 gap-6">
        <Field label="Investigator Signature" />
        <Field label="Print Name" />
        <Field label="Date" />
      </div>
    </section>
  </div>
));

CaseReportForm.displayName = 'CaseReportForm';
