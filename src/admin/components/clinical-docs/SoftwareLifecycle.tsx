import { forwardRef } from 'react';

export const SoftwareLifecycle = forwardRef<HTMLDivElement>((_, ref) => (
  <div ref={ref} className="p-8 space-y-8 text-foreground text-sm leading-relaxed print:text-black">
    <div className="text-center border-b border-border pb-4">
      <h2 className="text-2xl font-bold">Software Lifecycle Documentation</h2>
      <p className="text-muted-foreground mt-1">Per IEC 62304:2006+A1:2015 | Document Ref: MKN-SLC-001</p>
    </div>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">1. Software Safety Classification</h3>
      <p>The Medikno Dermatoscope CDSS is classified as <strong>Class B</strong> software per IEC 62304, as a failure or defect in the software could result in non-serious injury (e.g., delayed diagnosis due to incorrect AI analysis). The software does not directly control therapy or life-sustaining functions.</p>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">2. Software Development Plan</h3>
      <ul className="list-disc ml-6 space-y-1">
        <li><strong>Development Model:</strong> Agile/iterative with continuous integration and deployment (CI/CD)</li>
        <li><strong>Version Control:</strong> Git-based repository with branch protection and code review requirements</li>
        <li><strong>Programming Languages:</strong> TypeScript (React 18 frontend), SQL (PostgreSQL/Supabase backend)</li>
        <li><strong>Build System:</strong> Vite with automated build verification</li>
        <li><strong>Deployment:</strong> Cloud-hosted with automated deployment pipelines</li>
        <li><strong>Quality Management:</strong> Code review mandatory for all changes, automated linting (ESLint, TypeScript strict mode)</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">3. Software Requirements (Summary)</h3>
      <table className="w-full border border-border text-xs">
        <thead>
          <tr className="bg-muted/50">
            <th className="px-2 py-2 text-left border-r border-border">Req ID</th>
            <th className="px-2 py-2 text-left border-r border-border">Category</th>
            <th className="px-2 py-2 text-left">Requirement</th>
          </tr>
        </thead>
        <tbody>
          {[
            ['SRS-001', 'Functional', 'System shall capture dermatological images via camera or file upload'],
            ['SRS-002', 'Functional', 'System shall perform AI analysis on submitted images and return structured results within 30 seconds'],
            ['SRS-003', 'Functional', 'System shall display confidence scores for all AI-generated findings'],
            ['SRS-004', 'Functional', 'System shall display mandatory disclaimer on all analysis reports'],
            ['SRS-005', 'Security', 'All patient data shall be encrypted at rest (AES-256) and in transit (TLS 1.3)'],
            ['SRS-006', 'Security', 'Row Level Security shall enforce data isolation between users and clinics'],
            ['SRS-007', 'Performance', 'System shall support concurrent analysis requests from multiple users'],
            ['SRS-008', 'Usability', 'System shall be accessible via web browser and mobile application'],
            ['SRS-009', 'Regulatory', 'System shall maintain audit logs for all data access and modifications'],
            ['SRS-010', 'Safety', 'System shall prevent display of results for incorrect patient through session validation'],
          ].map(([id, cat, req]) => (
            <tr key={id} className="border-t border-border">
              <td className="px-2 py-2 border-r border-border font-mono">{id}</td>
              <td className="px-2 py-2 border-r border-border">{cat}</td>
              <td className="px-2 py-2">{req}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">4. Architecture Overview</h3>
      <div className="border border-border rounded p-4 bg-muted/30 font-mono text-xs space-y-2">
        <p>┌─────────────────────────────────────────────────┐</p>
        <p>│ CLIENT LAYER (React 18 + TypeScript + Capacitor) │</p>
        <p>│ • Image capture & upload                         │</p>
        <p>│ • Report display & PDF generation                │</p>
        <p>│ • Role-based UI (Doctor, Patient, Admin, Staff)  │</p>
        <p>├─────────────────────────────────────────────────┤</p>
        <p>│ API LAYER (Supabase Edge Functions)               │</p>
        <p>│ • Authentication & authorisation (JWT)            │</p>
        <p>│ • AI analysis orchestration                       │</p>
        <p>│ • Business logic & validation                     │</p>
        <p>├─────────────────────────────────────────────────┤</p>
        <p>│ DATA LAYER (Supabase PostgreSQL + Storage)        │</p>
        <p>│ • Patient records, analysis results, audit logs   │</p>
        <p>│ • Encrypted image storage                         │</p>
        <p>│ • Row Level Security (RLS) policies               │</p>
        <p>├─────────────────────────────────────────────────┤</p>
        <p>│ AI LAYER (Medikno LLM — Self-Trained)               │</p>
        <p>│ • Image analysis processing                       │</p>
        <p>│ • Structured JSON output generation               │</p>
        <p>└─────────────────────────────────────────────────┘</p>
      </div>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">5. Verification & Validation Summary</h3>
      <ul className="list-disc ml-6 space-y-1">
        <li><strong>Unit Testing:</strong> Component-level tests for critical UI and business logic</li>
        <li><strong>Integration Testing:</strong> API endpoint and database interaction verification</li>
        <li><strong>System Testing:</strong> End-to-end workflow testing across all analysis types</li>
        <li><strong>User Acceptance Testing:</strong> Clinician-led testing in simulated clinical environment</li>
        <li><strong>Performance Testing:</strong> Load testing for concurrent user scenarios</li>
        <li><strong>Security Testing:</strong> Penetration testing, RLS policy verification, encryption validation</li>
      </ul>
    </section>

    <section className="space-y-3">
      <h3 className="text-lg font-semibold border-b border-border pb-2">6. Change Management</h3>
      <p>All software changes follow a controlled change management process:</p>
      <ol className="list-decimal ml-6 space-y-1">
        <li>Change request documented with rationale and impact assessment</li>
        <li>Risk analysis updated if change affects safety-related functionality</li>
        <li>Code review by at least one additional developer</li>
        <li>Automated build and test verification</li>
        <li>Deployment to staging environment for validation</li>
        <li>Release approval and production deployment</li>
        <li>Post-deployment monitoring and verification</li>
      </ol>
    </section>
  </div>
));

SoftwareLifecycle.displayName = 'SoftwareLifecycle';
