import { forwardRef } from 'react';

export const PhotographyProtocolSOP = forwardRef<HTMLDivElement>((_, ref) => (
  <div ref={ref} className="p-8 space-y-6 text-foreground text-sm leading-relaxed print:text-black">
    {/* Header */}
    <div className="text-center border-b border-border pb-4">
      <h2 className="text-2xl font-bold">Standard Photography Protocol (SOP)</h2>
      <p className="text-muted-foreground mt-1">Document No: MKN-SOP-IMG-001 | Version 1.0</p>
      <p className="text-muted-foreground text-xs mt-1">Effective Date: [To be confirmed] | Review Date: [12 months from effective date]</p>
    </div>

    {/* 1. Purpose & Scope */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">1. Purpose and Scope</h3>
      <p>This Standard Operating Procedure establishes mandatory requirements for the capture, quality control, and upload of dermatological images at all clinical trial sites participating in the Medikno Dermatoscope CDSS evaluation study (Protocol MKN-CTP-001).</p>
      <p>The objective is to ensure that all images submitted for AI analysis by the Medikno LLM are captured under standardised, reproducible conditions so that inter-site variability does not compromise analysis accuracy or comparability of results.</p>
      <p className="font-medium">This SOP applies to:</p>
      <ul className="list-disc ml-6 space-y-1">
        <li>All investigators and clinical staff responsible for image capture</li>
        <li>All three analysis types: Facial Analysis, Hair/Scalp Analysis, and Targeted Skin Lesion Analysis</li>
        <li>All trial sites regardless of geographic location</li>
      </ul>
    </section>

    {/* 2. Equipment Requirements */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">2. Equipment Requirements</h3>

      <h4 className="font-medium">2.1 Camera / Device Specifications</h4>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border border-border">
          <thead>
            <tr className="bg-muted/50">
              <th className="border border-border p-2 text-left">Parameter</th>
              <th className="border border-border p-2 text-left">Minimum Requirement</th>
            </tr>
          </thead>
          <tbody>
            <tr><td className="border border-border p-2">Sensor Resolution</td><td className="border border-border p-2">12 MP or higher</td></tr>
            <tr><td className="border border-border p-2">Autofocus</td><td className="border border-border p-2">Phase-detection or contrast-detection AF</td></tr>
            <tr><td className="border border-border p-2">Colour Depth</td><td className="border border-border p-2">24-bit (8 bits per channel)</td></tr>
            <tr><td className="border border-border p-2">File Format</td><td className="border border-border p-2">JPEG (quality ≥ 90%) or PNG</td></tr>
            <tr><td className="border border-border p-2">White Balance</td><td className="border border-border p-2">Manual or preset (Daylight / 5500 K recommended)</td></tr>
            <tr><td className="border border-border p-2">Flash</td><td className="border border-border p-2">Disabled unless ring-flash / diffused flash available</td></tr>
          </tbody>
        </table>
      </div>

      <h4 className="font-medium">2.2 Dermatoscope Attachment</h4>
      <ul className="list-disc ml-6 space-y-1">
        <li>Polarised dermatoscope with smartphone/camera adapter (for Targeted Skin Lesion captures)</li>
        <li>Minimum 10× magnification capability</li>
        <li>Lens must be cleaned with isopropyl alcohol wipe before each patient</li>
      </ul>

      <h4 className="font-medium">2.3 Lighting Equipment</h4>
      <ul className="list-disc ml-6 space-y-1">
        <li>Two diffused LED panel lights (5000–5500 K colour temperature)</li>
        <li>Positioned at 45° angles to the subject, equidistant, at approximately 1 metre</li>
        <li>Ring light acceptable as alternative for facial and hair captures</li>
      </ul>
    </section>

    {/* 3. Environment Setup */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">3. Environment Setup</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border border-border">
          <thead>
            <tr className="bg-muted/50">
              <th className="border border-border p-2 text-left">Factor</th>
              <th className="border border-border p-2 text-left">Requirement</th>
            </tr>
          </thead>
          <tbody>
            <tr><td className="border border-border p-2">Room Lighting</td><td className="border border-border p-2">Controlled; overhead fluorescents off; only studio lights active</td></tr>
            <tr><td className="border border-border p-2">Background</td><td className="border border-border p-2">Neutral grey (18% grey card) or matte white, non-reflective</td></tr>
            <tr><td className="border border-border p-2">Patient Positioning</td><td className="border border-border p-2">Seated upright in adjustable chair; head stabilised with chin rest for facial captures</td></tr>
            <tr><td className="border border-border p-2">Ambient Temperature</td><td className="border border-border p-2">20–25 °C (to avoid skin flushing)</td></tr>
            <tr><td className="border border-border p-2">Makeup / Products</td><td className="border border-border p-2">Patient must remove all makeup, sunscreen, and topical products from the area of interest</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    {/* 4. Image Capture Procedures */}
    <section className="space-y-4">
      <h3 className="text-lg font-semibold">4. Image Capture Procedures</h3>

      <div className="space-y-3">
        <h4 className="font-medium">4.1 Facial Analysis</h4>
        <p>Capture the following five standard views:</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border border-border">
            <thead>
              <tr className="bg-muted/50">
                <th className="border border-border p-2 text-left">View</th>
                <th className="border border-border p-2 text-left">Angle</th>
                <th className="border border-border p-2 text-left">Distance</th>
                <th className="border border-border p-2 text-left">Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className="border border-border p-2">Frontal</td><td className="border border-border p-2">0° (straight-on)</td><td className="border border-border p-2">40–50 cm</td><td className="border border-border p-2">Neutral expression, eyes open, ears visible</td></tr>
              <tr><td className="border border-border p-2">Left Profile</td><td className="border border-border p-2">90° left</td><td className="border border-border p-2">40–50 cm</td><td className="border border-border p-2">Full ear and jawline visible</td></tr>
              <tr><td className="border border-border p-2">Right Profile</td><td className="border border-border p-2">90° right</td><td className="border border-border p-2">40–50 cm</td><td className="border border-border p-2">Full ear and jawline visible</td></tr>
              <tr><td className="border border-border p-2">Left Oblique</td><td className="border border-border p-2">45° left</td><td className="border border-border p-2">40–50 cm</td><td className="border border-border p-2">Both eyes visible, nose bridge centred</td></tr>
              <tr><td className="border border-border p-2">Right Oblique</td><td className="border border-border p-2">45° right</td><td className="border border-border p-2">40–50 cm</td><td className="border border-border p-2">Both eyes visible, nose bridge centred</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium">4.2 Hair / Scalp Analysis</h4>
        <p>Capture the following regions:</p>
        <ul className="list-disc ml-6 space-y-1">
          <li><strong>Crown / Vertex:</strong> Camera directly above, 20–30 cm distance. Hair parted along the midline using a tail comb.</li>
          <li><strong>Frontal Hairline:</strong> Hair pulled back, camera at 0°, 30 cm distance.</li>
          <li><strong>Left Temporal:</strong> Camera at 90° to the left temple, 30 cm distance.</li>
          <li><strong>Right Temporal:</strong> Camera at 90° to the right temple, 30 cm distance.</li>
          <li><strong>Occipital:</strong> Patient tilts head forward, camera at 0° to the back of the head, 30 cm distance.</li>
        </ul>
        <p className="text-xs text-muted-foreground">For dermatoscopic scalp captures, use the polarised dermatoscope at 10× magnification on the area of maximum thinning.</p>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium">4.3 Targeted Skin Lesion Analysis</h4>
        <p>Each lesion requires three images:</p>
        <ol className="list-decimal ml-6 space-y-2">
          <li><strong>Overview / Context Shot:</strong> Entire anatomical region visible (e.g., full forearm). Distance: 50–60 cm. No zoom. Include a visible anatomical landmark for orientation.</li>
          <li><strong>Close-Up (Clinical):</strong> Lesion fills approximately 50% of the frame. Distance: 15–20 cm. Place a disposable paper ruler adjacent to the lesion for scale reference.</li>
          <li><strong>Dermatoscopic Image:</strong> Captured through the polarised dermatoscope at 10× magnification. Ensure even contact or polarised non-contact technique. Image must show the full lesion border with ≥ 1 mm margin.</li>
        </ol>
      </div>
    </section>

    {/* 5. Image Quality Checklist */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">5. Image Quality Checklist</h3>
      <p>Before uploading, every image must pass the following quality checks:</p>
      <div className="space-y-2">
        {[
          'Focus: Primary subject is sharp; no motion blur',
          'Exposure: No over-exposed highlights or under-exposed shadows on the skin',
          'Colour Accuracy: Skin tones appear natural; no colour cast from ambient lighting',
          'Resolution: Minimum 3000 × 2000 pixels (6 MP effective)',
          'Framing: Subject is centred; required anatomical landmarks are visible',
          'Background: Neutral, uncluttered; no identifying information visible',
          'Scale Reference: Ruler visible in close-up lesion shots',
          'Artefacts: No lens flare, reflections, or obstructions',
        ].map((item, i) => (
          <label key={i} className="flex items-start gap-2 text-xs">
            <span className="mt-0.5 w-4 h-4 border border-border rounded-sm flex-shrink-0 inline-block" />
            <span>{item}</span>
          </label>
        ))}
      </div>
    </section>

    {/* 6. File Naming Convention */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">6. File Naming Convention</h3>
      <p>All images must follow this standardised naming pattern:</p>
      <div className="bg-muted/30 rounded-lg p-4 font-mono text-xs">
        [SiteID]_[SubjectID]_[AnalysisType]_[View]_[Date]_[Sequence].jpg
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border border-border mt-2">
          <thead>
            <tr className="bg-muted/50">
              <th className="border border-border p-2 text-left">Field</th>
              <th className="border border-border p-2 text-left">Format</th>
              <th className="border border-border p-2 text-left">Example</th>
            </tr>
          </thead>
          <tbody>
            <tr><td className="border border-border p-2">SiteID</td><td className="border border-border p-2">3-digit site number</td><td className="border border-border p-2">001</td></tr>
            <tr><td className="border border-border p-2">SubjectID</td><td className="border border-border p-2">Screening number</td><td className="border border-border p-2">S0042</td></tr>
            <tr><td className="border border-border p-2">AnalysisType</td><td className="border border-border p-2">FAC / HAR / SKN</td><td className="border border-border p-2">FAC</td></tr>
            <tr><td className="border border-border p-2">View</td><td className="border border-border p-2">FRONT / LPROF / RPROF / CROWN / etc.</td><td className="border border-border p-2">FRONT</td></tr>
            <tr><td className="border border-border p-2">Date</td><td className="border border-border p-2">YYYYMMDD</td><td className="border border-border p-2">20260301</td></tr>
            <tr><td className="border border-border p-2">Sequence</td><td className="border border-border p-2">2-digit sequence</td><td className="border border-border p-2">01</td></tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Example: <span className="font-mono">001_S0042_FAC_FRONT_20260301_01.jpg</span></p>
    </section>

    {/* 7. Upload & Storage Protocol */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">7. Upload and Storage Protocol</h3>
      <ol className="list-decimal ml-6 space-y-2 text-xs">
        <li>Log in to the Medikno application using your site credentials.</li>
        <li>Navigate to the patient's scan session and select the correct analysis type.</li>
        <li>Upload images using the in-app camera or gallery upload function.</li>
        <li>Verify that the upload confirmation indicator (green tick) appears for each image.</li>
        <li>Review the image thumbnails to confirm correct orientation and quality.</li>
        <li>If an image fails upload, retry over a stable network connection. Do not re-capture unless quality is inadequate.</li>
      </ol>
      <p className="text-xs"><strong>Storage:</strong> All images are encrypted at rest (AES-256) and in transit (TLS 1.3) on Medikno's secure cloud infrastructure. Images are pseudonymised upon upload — no patient-identifiable metadata is stored with the image file.</p>
    </section>

    {/* 8. Troubleshooting Guide */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">8. Troubleshooting Guide</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border border-border">
          <thead>
            <tr className="bg-muted/50">
              <th className="border border-border p-2 text-left">Issue</th>
              <th className="border border-border p-2 text-left">Likely Cause</th>
              <th className="border border-border p-2 text-left">Corrective Action</th>
            </tr>
          </thead>
          <tbody>
            <tr><td className="border border-border p-2">Blurry image</td><td className="border border-border p-2">Camera shake or subject movement</td><td className="border border-border p-2">Use a tripod or stabilise elbows; ask patient to remain still</td></tr>
            <tr><td className="border border-border p-2">Yellow / warm colour cast</td><td className="border border-border p-2">Incorrect white balance or mixed lighting</td><td className="border border-border p-2">Set white balance to 5500 K; turn off overhead fluorescents</td></tr>
            <tr><td className="border border-border p-2">Over-exposed highlights</td><td className="border border-border p-2">Flash too close or direct sunlight</td><td className="border border-border p-2">Disable flash; close blinds; reduce light intensity</td></tr>
            <tr><td className="border border-border p-2">Dark / under-exposed</td><td className="border border-border p-2">Insufficient lighting</td><td className="border border-border p-2">Add second light panel; increase light output</td></tr>
            <tr><td className="border border-border p-2">Reflections on skin</td><td className="border border-border p-2">Oily skin or specular lighting</td><td className="border border-border p-2">Blot skin with tissue; adjust light angle to 45°</td></tr>
            <tr><td className="border border-border p-2">Upload failure</td><td className="border border-border p-2">Weak network or file too large</td><td className="border border-border p-2">Switch to Wi-Fi; compress image to ≤ 10 MB if needed</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    {/* 9. Training Requirements */}
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">9. Training Requirements</h3>
      <ul className="list-disc ml-6 space-y-1">
        <li>All staff involved in image capture must complete the Medikno Photography Certification module (online, approximately 45 minutes) before first patient capture.</li>
        <li>Certification includes a practical assessment: capture of 5 standardised test images reviewed by the study imaging coordinator.</li>
        <li>Re-certification is required annually or when this SOP is updated.</li>
        <li>Training records must be filed with the site's Trial Master File (TMF).</li>
      </ul>
    </section>

    {/* Approval Block */}
    <section className="border-t border-border pt-6 space-y-4">
      <h3 className="text-lg font-semibold">Document Approval</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {['Prepared By', 'Reviewed By', 'Approved By'].map((role) => (
          <div key={role} className="space-y-4">
            <h4 className="font-medium text-xs uppercase tracking-wider text-muted-foreground">{role}</h4>
            <div className="space-y-3">
              <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Name:</span></div>
              <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Title:</span></div>
              <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Signature:</span></div>
              <div className="border-b border-border pb-1"><span className="text-xs text-muted-foreground">Date:</span></div>
            </div>
          </div>
        ))}
      </div>
    </section>
  </div>
));

PhotographyProtocolSOP.displayName = 'PhotographyProtocolSOP';
