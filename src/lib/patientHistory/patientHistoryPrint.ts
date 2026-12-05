import { format } from 'date-fns';
import { columnLabel, type HistoryColumnKey, type HistoryTemplate } from './historyTemplate';

export interface PatientHistoryPrintData {
  clinic: {
    clinic_name?: string;
    name?: string;
    address?: string;
    phone?: string;
    logo_url?: string;
  } | null;
  patient: {
    full_name?: string;
    patient_code?: string;
    phone?: string;
    gender?: string;
    date_of_birth?: string;
  } | null;
  data: {
    caseSheets: any[];
    prescriptions: any[];
    notes: any[];
    procedures: any[];
    invoices: any[];
    appointments: any[];
    template: HistoryTemplate;
  };
}

function esc(str: any): string {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const fmtDate = (v?: string | null) => (v ? format(new Date(v), 'dd MMM yyyy') : '—');
const money = (n: any) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const medName = (m: any) => m?.medicine_name || m?.name || m?.medication_name || m?.drug_name || '';
const medLine = (m: any) => [medName(m), m?.dosage || m?.dose, m?.frequency, m?.duration].filter(Boolean).join(' · ');

function computeAge(dob?: string | null): string | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age >= 0 ? `${age} y` : null;
}

export function generatePatientHistoryHtml({ clinic, patient, data }: PatientHistoryPrintData): string {
  const clinicTitle = clinic?.clinic_name || clinic?.name || 'Clinic';
  const patientName = patient?.full_name || 'Patient';
  const age = computeAge(patient?.date_of_birth);
  const ageGender = [age, patient?.gender ? patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1) : null]
    .filter(Boolean)
    .join(' · ');

  const sheets = data.caseSheets || [];
  const notes = data.notes || [];

  const renderSectionHtml = (k: HistoryColumnKey): string => {
    const title = columnLabel(data.template, k);

    switch (k) {
      case 'timeline': {
        const appts = data.appointments || [];
        if (!appts.length) return `<div class="section"><div class="section-title">${esc(title)}</div><p class="empty-text">No visit records found.</p></div>`;
        const rows = appts
          .map(
            (a) => `
          <tr>
            <td><strong>${esc(fmtDate(a.appointment_date))}</strong></td>
            <td>${esc(a.appointment_type || 'Visit')}</td>
            <td>${esc(a.doctor?.full_name || '—')}</td>
            <td><span class="badge">${esc(String(a.status || '').replace(/_/g, ' '))}</span></td>
          </tr>`
          )
          .join('');
        return `
          <div class="section">
            <div class="section-title">${esc(title)} <span class="section-count">(${appts.length})</span></div>
            <table class="data-table">
              <thead><tr><th>Date</th><th>Type</th><th>Doctor</th><th>Status</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>`;
      }

      case 'complaints': {
        const list = [
          ...sheets
            .filter((s) => s.chief_complaint)
            .map((s) => ({ date: s.visit_date || s.created_at, complaint: s.chief_complaint, hpi: s.history_of_present_illness })),
          ...notes
            .filter((n) => n.chief_complaint)
            .map((n) => ({ date: n.visit_date || n.created_at, complaint: n.chief_complaint, hpi: null })),
        ];
        if (!list.length) return `<div class="section"><div class="section-title">${esc(title)}</div><p class="empty-text">No recorded complaints.</p></div>`;
        const cards = list
          .map(
            (c) => `
          <div class="entry-card">
            <div class="entry-date">${esc(fmtDate(c.date))}</div>
            <div class="entry-body"><strong>${esc(c.complaint)}</strong></div>
            ${c.hpi ? `<div class="entry-sub">${esc(c.hpi)}</div>` : ''}
          </div>`
          )
          .join('');
        return `
          <div class="section">
            <div class="section-title">${esc(title)} <span class="section-count">(${list.length})</span></div>
            ${cards}
          </div>`;
      }

      case 'medicines': {
        const rxs = data.prescriptions || [];
        if (!rxs.length) return `<div class="section"><div class="section-title">${esc(title)}</div><p class="empty-text">No prescription records found.</p></div>`;
        const cards = rxs
          .map((r) => {
            const meds: any[] = Array.isArray(r.medications) && r.medications.length
              ? r.medications
              : (r.medication_name ? [{ name: r.medication_name }] : []);
            const medRows = meds
              .map((m) => `<li>${esc(medLine(m))}</li>`)
              .join('');
            return `
              <div class="entry-card">
                <div class="entry-date">Prescribed on: <strong>${esc(fmtDate(r.created_at))}</strong></div>
                <ul class="med-list">${medRows || '<li>No medication details</li>'}</ul>
              </div>`;
          })
          .join('');
        return `
          <div class="section">
            <div class="section-title">${esc(title)} <span class="section-count">(${rxs.length})</span></div>
            ${cards}
          </div>`;
      }

      case 'remarks': {
        const list = [
          ...sheets
            .filter((s) => s.primary_diagnosis || s.skin_examination)
            .map((s) => ({
              date: s.visit_date || s.created_at,
              dx: s.primary_diagnosis,
              exam: s.skin_examination,
            })),
          ...notes
            .filter((n) => n.examination_findings || n.diagnosis)
            .map((n) => ({
              date: n.visit_date || n.created_at,
              dx: Array.isArray(n.diagnosis) ? n.diagnosis.join(', ') : n.diagnosis,
              exam: n.examination_findings,
            })),
        ];
        if (!list.length) return `<div class="section"><div class="section-title">${esc(title)}</div><p class="empty-text">No remarks or diagnoses recorded.</p></div>`;
        const cards = list
          .map(
            (r) => `
          <div class="entry-card">
            <div class="entry-date">${esc(fmtDate(r.date))}</div>
            ${r.dx ? `<div class="entry-body"><strong>Diagnosis:</strong> ${esc(r.dx)}</div>` : ''}
            ${r.exam ? `<div class="entry-sub"><strong>Clinical Findings:</strong> ${esc(r.exam)}</div>` : ''}
          </div>`
          )
          .join('');
        return `
          <div class="section">
            <div class="section-title">${esc(title)} <span class="section-count">(${list.length})</span></div>
            ${cards}
          </div>`;
      }

      case 'treatment': {
        const procs = data.procedures || [];
        if (!procs.length) return `<div class="section"><div class="section-title">${esc(title)}</div><p class="empty-text">No treatment or procedure records found.</p></div>`;
        const rows = procs
          .map(
            (p) => `
          <tr>
            <td><strong>${esc(p.clinic_procedures?.procedure_name || p.notes || 'Procedure')}</strong></td>
            <td>${esc(fmtDate(p.start_date))}</td>
            <td>${esc(p.completed_sessions || 0)} / ${esc(p.total_sessions || 0)}</td>
            <td><span class="badge">${esc(p.booking_status || '—')}</span></td>
          </tr>`
          )
          .join('');
        return `
          <div class="section">
            <div class="section-title">${esc(title)} <span class="section-count">(${procs.length})</span></div>
            <table class="data-table">
              <thead><tr><th>Procedure</th><th>Start Date</th><th>Sessions</th><th>Status</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>`;
      }

      case 'plan': {
        const list = [...sheets, ...notes].filter((s: any) => s.treatment_plan || s.follow_up_instructions);
        if (!list.length) return `<div class="section"><div class="section-title">${esc(title)}</div><p class="empty-text">No treatment plans recorded.</p></div>`;
        const cards = list
          .map(
            (s: any) => `
          <div class="entry-card">
            <div class="entry-date">${esc(fmtDate(s.visit_date || s.created_at))}</div>
            ${s.treatment_plan ? `<div class="entry-body"><strong>Plan:</strong> ${esc(s.treatment_plan)}</div>` : ''}
            ${s.follow_up_instructions ? `<div class="entry-sub"><strong>Follow-up:</strong> ${esc(s.follow_up_instructions)}${s.follow_up_date ? ` (${esc(fmtDate(s.follow_up_date))})` : ''}</div>` : ''}
          </div>`
          )
          .join('');
        return `
          <div class="section">
            <div class="section-title">${esc(title)} <span class="section-count">(${list.length})</span></div>
            ${cards}
          </div>`;
      }

      case 'financial': {
        const inv = data.invoices || [];
        const live = inv.filter((i) => !['void', 'voided', 'cancelled'].includes(String(i.status)));
        const tot = live.reduce((s, i) => s + Number(i.total_amount || 0), 0);
        const paid = live.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
        const bal = live.reduce((s, i) => s + Number(i.balance_amount || 0), 0);

        const rows = inv
          .map(
            (i) => `
          <tr>
            <td><strong>${esc(i.invoice_number || 'Invoice')}</strong></td>
            <td>${esc(fmtDate(i.created_at))}</td>
            <td>${esc(money(i.total_amount))}</td>
            <td><span class="badge">${esc(i.status || '—')}</span></td>
          </tr>`
          )
          .join('');

        return `
          <div class="section">
            <div class="section-title">${esc(title)}</div>
            <div class="financial-totals">
              <div><div class="fin-label">Total Billed</div><div class="fin-amount">${esc(money(tot))}</div></div>
              <div><div class="fin-label">Total Paid</div><div class="fin-amount">${esc(money(paid))}</div></div>
              <div><div class="fin-label">Balance Due</div><div class="fin-amount ${bal > 0 ? 'due' : ''}">${esc(money(bal))}</div></div>
            </div>
            ${inv.length ? `
              <table class="data-table">
                <thead><tr><th>Invoice #</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>${rows}</tbody>
              </table>
            ` : '<p class="empty-text">No invoices found.</p>'}
          </div>`;
      }
    }
  };

  const sectionsHtml = (data.template?.columns || ['timeline', 'complaints', 'medicines', 'remarks', 'treatment', 'plan', 'financial'])
    .map((k) => renderSectionHtml(k))
    .join('');

  return `
    <div class="history-doc">
      <div class="header">
        ${clinic?.logo_url ? `<img src="${esc(clinic.logo_url)}" alt="Logo" class="clinic-logo" />` : ''}
        <div class="clinic-name">${esc(clinicTitle)}</div>
        ${clinic?.address || clinic?.phone ? `
          <div class="clinic-sub">${esc(clinic.address || '')}${clinic?.phone ? ` · Tel: ${esc(clinic.phone)}` : ''}</div>
        ` : ''}
        <div class="doc-title">Complete Patient Medical History</div>
        <div class="doc-date">Generated on ${esc(format(new Date(), 'dd MMM yyyy, h:mm a'))}</div>
      </div>

      <div class="patient-bar">
        <div>
          <div class="label">Patient Name</div>
          <div class="value">${esc(patientName)}</div>
        </div>
        <div>
          <div class="label">Patient ID</div>
          <div class="value">${esc(patient?.patient_code || '—')}</div>
        </div>
        <div>
          <div class="label">Age / Gender</div>
          <div class="value">${esc(ageGender || '—')}</div>
        </div>
        <div>
          <div class="label">Phone Number</div>
          <div class="value">${esc(patient?.phone || '—')}</div>
        </div>
      </div>

      <div class="sections-container">
        ${sectionsHtml}
      </div>

      <div class="footer">
        <div>Digitally generated via Medikno Electronic Health Record</div>
        <div class="sig-box">
          <div class="sig-line"></div>
          <div>Authorized Doctor Signature</div>
        </div>
      </div>
    </div>

    <style>
      .history-doc {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
        color: #111827;
        font-size: 10pt;
        line-height: 1.45;
        padding: 4px;
      }
      .header {
        text-align: center;
        border-bottom: 2px solid #0f172a;
        padding-bottom: 8px;
        margin-bottom: 12px;
      }
      .clinic-logo {
        max-height: 44px;
        max-width: 140px;
        margin-bottom: 4px;
        object-fit: contain;
      }
      .clinic-name {
        font-size: 14pt;
        font-weight: 700;
        color: #0f172a;
      }
      .clinic-sub {
        font-size: 8.5pt;
        color: #475569;
        margin-top: 2px;
      }
      .doc-title {
        font-size: 11pt;
        font-weight: 800;
        letter-spacing: 0.8px;
        text-transform: uppercase;
        color: #0284c7;
        margin-top: 6px;
      }
      .doc-date {
        font-size: 8pt;
        color: #64748b;
        margin-top: 2px;
      }
      .patient-bar {
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        background: #f8fafc;
        padding: 8px 12px;
        margin-bottom: 14px;
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 8px;
      }
      .patient-bar .label {
        color: #64748b;
        font-size: 7.5pt;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      .patient-bar .value {
        font-weight: 600;
        color: #0f172a;
        font-size: 9pt;
      }
      .section {
        margin-bottom: 14px;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      .section-title {
        font-size: 10.5pt;
        font-weight: 700;
        color: #0f172a;
        border-bottom: 1.5px solid #cbd5e1;
        padding-bottom: 3px;
        margin-bottom: 6px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .section-count {
        font-size: 8pt;
        font-weight: normal;
        color: #64748b;
      }
      .empty-text {
        font-size: 8.5pt;
        color: #94a3b8;
        font-style: italic;
        margin: 4px 0 0;
      }
      table.data-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 8.5pt;
        margin-top: 4px;
      }
      table.data-table th, table.data-table td {
        border: 1px solid #e2e8f0;
        padding: 5px 8px;
        text-align: left;
        vertical-align: top;
      }
      table.data-table th {
        background: #f1f5f9;
        color: #334155;
        font-weight: 600;
        font-size: 8pt;
        text-transform: uppercase;
      }
      table.data-table tr:nth-child(even) td {
        background: #f8fafc;
      }
      .badge {
        display: inline-block;
        padding: 1px 6px;
        border-radius: 4px;
        background: #e2e8f0;
        color: #334155;
        font-size: 7.5pt;
        text-transform: capitalize;
      }
      .entry-card {
        border-left: 3px solid #0284c7;
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
        border-right: 1px solid #e2e8f0;
        border-bottom: 1px solid #e2e8f0;
        padding: 6px 10px;
        margin-bottom: 6px;
        border-radius: 0 4px 4px 0;
        font-size: 9pt;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      .entry-date {
        font-weight: 600;
        color: #0f172a;
        font-size: 8.5pt;
      }
      .entry-body {
        color: #1e293b;
        margin-top: 2px;
      }
      .entry-sub {
        color: #64748b;
        font-size: 8.5pt;
        margin-top: 2px;
      }
      .med-list {
        margin: 4px 0 0 16px;
        padding: 0;
        font-size: 8.5pt;
        color: #334155;
      }
      .med-list li {
        margin-bottom: 2px;
      }
      .financial-totals {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 12px;
        margin-bottom: 8px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        padding: 8px 12px;
        text-align: center;
      }
      .fin-label {
        font-size: 7.5pt;
        text-transform: uppercase;
        color: #64748b;
        letter-spacing: 0.5px;
      }
      .fin-amount {
        font-size: 11pt;
        font-weight: 700;
        color: #0f172a;
        margin-top: 2px;
      }
      .fin-amount.due {
        color: #dc2626;
      }
      .footer {
        margin-top: 28px;
        padding-top: 12px;
        border-top: 1px solid #cbd5e1;
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        font-size: 8pt;
        color: #64748b;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      .sig-box {
        text-align: center;
        min-width: 180px;
      }
      .sig-line {
        border-top: 1px solid #334155;
        margin-bottom: 4px;
        margin-top: 36px;
      }
    </style>
  `;
}

