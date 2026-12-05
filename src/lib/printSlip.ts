import { format } from 'date-fns';
import type { SchedulerAppointment } from '@/components/calendar/types';

function slipHtml(a: SchedulerAppointment): string {
  const services = (a.services && a.services.length > 0
    ? a.services.map((s: any) => s.serviceName || s.service_name || s.name).filter(Boolean)
    : [a.serviceName]
  ).join(', ');
  return `
    <div class="slip">
      <div class="title">Appointment Slip</div>
      <table>
        <tr><th>Patient</th><td>${escapeHtml(a.patientName || '-')}</td></tr>
        <tr><th>Service</th><td>${escapeHtml(services || '-')}</td></tr>
        <tr><th>Stylist</th><td>${escapeHtml(a.providerName || '-')}</td></tr>
        <tr><th>Date</th><td>${a.startTime ? format(new Date(a.startTime), 'PP') : '-'}</td></tr>
        <tr><th>Time</th><td>${a.startTime ? format(new Date(a.startTime), 'p') : '-'}</td></tr>
        <tr><th>Status</th><td>${escapeHtml(a.status || '-')}</td></tr>
      </table>
    </div>
  `;
}

function escapeHtml(v: string): string {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

function openAndPrint(htmlBody: string) {
  const w = window.open('', '_blank', 'width=420,height=600');
  if (!w) return;
  w.document.write(`
    <html><head><title>Appointment Slip</title>
    <style>
      body { font-family: Inter, system-ui, sans-serif; padding: 16px; color: #171717; }
      .slip { border: 1px solid #e5e5e5; padding: 16px; margin-bottom: 16px; border-radius: 8px; }
      .title { font-weight: 700; font-size: 16px; margin-bottom: 12px; }
      table { width: 100%; border-collapse: collapse; font-size: 13px; }
      th { text-align: left; padding: 4px 8px 4px 0; color: #6b7280; font-weight: 500; width: 90px; }
      td { padding: 4px 0; }
      @media print { .slip { page-break-after: always; } }
    </style>
    </head><body>${htmlBody}</body></html>
  `);
  w.document.close();
  w.focus();
  setTimeout(() => { w.print(); }, 200);
}

export function printAppointmentSlip(a: SchedulerAppointment) {
  openAndPrint(slipHtml(a));
}

export function printAllSlipsForAppointment(target: SchedulerAppointment, all: SchedulerAppointment[]) {
  const day = target.startTime ? format(new Date(target.startTime), 'yyyy-MM-dd') : '';
  const group = all.filter((x) =>
    x.patientId === target.patientId &&
    x.startTime && format(new Date(x.startTime), 'yyyy-MM-dd') === day
  );
  const list = group.length > 0 ? group : [target];
  openAndPrint(list.map(slipHtml).join(''));
}
