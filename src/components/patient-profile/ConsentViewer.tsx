import { supabase } from '@/integrations/supabase/client';
import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Printer } from 'lucide-react';
import { format } from 'date-fns';
import { DocLanguageSelect } from '@/components/shared/DocLanguageSelect';
import { getDocLanguage, translateHtml } from '@/lib/translation/documentTranslate';
import { fillConsentText, type ConsentFillValues } from '@/lib/consent/fillConsentText';
import { WatermarkLayer, buildWatermarkHtml, getWatermarkCss, isWatermarkActiveForScope } from '@/lib/print/watermark';
import { useClinicWatermarkSettings, fetchClinicWatermarkSettings } from '@/hooks/useClinicWatermarkSettings';

type ConsentContent = string | Record<string, any> | null | undefined;

interface ConsentViewerProps {
  open: boolean;
  onClose: () => void;
  consent: {
    id: string;
    consent_status: string;
    signature_data?: string | null;
    signature_timestamp?: string | null;
    witness_name?: string | null;
    witness_signature?: string | null;
    consent_content?: ConsentContent;
    template_name?: string;
    patient_name?: string;
    signed_at?: string | null;
    created_at?: string | null;
  } | null;
}

const renderContent = (content: ConsentContent, values?: ConsentFillValues): React.ReactNode => {
  if (content == null || content === '') return null;
  if (values) {
    const filled = fillConsentText(content, values);
    return <div className="whitespace-pre-wrap">{filled}</div>;
  }
  if (typeof content === 'string') {
    return <div className="whitespace-pre-wrap">{content}</div>;
  }
  if (typeof content === 'object') {
    const sections = (content as any).sections;
    if (Array.isArray(sections)) {
      return (
        <div className="space-y-3">
          {sections.map((s: any, i: number) => (
            <div key={i}>
              {s?.title && <h4 className="text-sm font-semibold text-foreground mb-1">{s.title}</h4>}
              {s?.content && <p className="whitespace-pre-wrap">{String(s.content)}</p>}
            </div>
          ))}
        </div>
      );
    }
    return <pre className="text-xs whitespace-pre-wrap">{JSON.stringify(content, null, 2)}</pre>;
  }
  return null;
};

const contentToHtml = (content: ConsentContent): string => {
  if (content == null || content === '') return 'No content available';
  if (typeof content === 'string') return content;
  const sections = (content as any).sections;
  if (Array.isArray(sections)) {
    return sections
      .map((s: any) => `<div style="margin-bottom:12px">${s?.title ? `<h4>${s.title}</h4>` : ''}${s?.content ? `<p>${String(s.content)}</p>` : ''}</div>`)
      .join('');
  }
  return `<pre>${JSON.stringify(content, null, 2)}</pre>`;
};

export const ConsentViewer: React.FC<ConsentViewerProps> = ({ open, onClose, consent }) => {
  const [meta, setMeta] = React.useState<{ clinicId: string; clinicName: string; doctorName: string; procedureName: string }>({ clinicId: '', clinicName: '', doctorName: '', procedureName: '' });
  const { watermarkSettings } = useClinicWatermarkSettings(meta.clinicId || undefined);

  React.useEffect(() => {
    if (!open || !consent?.id) return;
    let cancelled = false;
    (async () => {
      let clinicId = '', clinicName = '', doctorName = '', procedureName = '';
      try {
        const sb: any = supabase;
        const { data: pc } = await sb.from('patient_consents').select('doctor_id, appointment_id, template_id').eq('id', consent.id).maybeSingle();
        let doctorId = pc?.doctor_id || null;
        if (pc?.appointment_id) {
          const { data: a } = await sb.from('appointments').select('doctor_id, clinic_id, procedure_id').eq('id', pc.appointment_id).maybeSingle();
          doctorId = a?.doctor_id || doctorId;
          if (a?.clinic_id) {
            clinicId = a.clinic_id;
            clinicName = (await sb.from('clinics').select('clinic_name').eq('id', a.clinic_id).maybeSingle()).data?.clinic_name || '';
          }
          if (a?.procedure_id) procedureName = (await sb.from('clinic_procedures').select('procedure_name').eq('id', a.procedure_id).maybeSingle()).data?.procedure_name || '';
        }
        if (!clinicName && pc?.template_id) {
          const { data: t } = await sb.from('consent_templates').select('clinic_id, procedure_id').eq('id', pc.template_id).maybeSingle();
          if (t?.clinic_id) {
            clinicId = t.clinic_id;
            clinicName = (await sb.from('clinics').select('clinic_name').eq('id', t.clinic_id).maybeSingle()).data?.clinic_name || '';
          }
          if (!procedureName && t?.procedure_id) procedureName = (await sb.from('clinic_procedures').select('procedure_name').eq('id', t.procedure_id).maybeSingle()).data?.procedure_name || '';
        }
        if (doctorId) {
          const { data: dp } = await sb.from('doctor_profiles').select('user_id').or(`id.eq.${doctorId},user_id.eq.${doctorId}`).limit(1).maybeSingle();
          const targetUserId = dp?.user_id || doctorId;
          doctorName = (await sb.from('profiles').select('full_name').eq('id', targetUserId).maybeSingle()).data?.full_name || '';
          if (doctorName && !/^dr\.?\s/i.test(doctorName)) doctorName = `Dr. ${doctorName}`;
        }
      } catch (e) { console.warn('Consent names lookup failed', e); }
      if (!cancelled) {
        setMeta({ clinicId, clinicName, doctorName, procedureName });
      }
    })();
    return () => { cancelled = true; };
  }, [open, consent?.id]);

  if (!consent) return null;

  const printConsent = async () => {
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write('<p style="font-family:sans-serif;padding:24px">Preparing consent…</p>');
    // Fill clinic / doctor / procedure names for the printed copy (KAN-89)
    let clinicName = meta.clinicName || '', doctorName = meta.doctorName || '', procedureName = meta.procedureName || '';
    let targetClinicId = meta.clinicId || '';
    try {
      const sb: any = supabase;
      const { data: pc } = await sb.from('patient_consents').select('doctor_id, appointment_id, template_id').eq('id', consent.id).maybeSingle();
      let doctorId = pc?.doctor_id || null;
      if (pc?.appointment_id) {
        const { data: a } = await sb.from('appointments').select('doctor_id, clinic_id, procedure_id').eq('id', pc.appointment_id).maybeSingle();
        doctorId = a?.doctor_id || doctorId;
        if (a?.clinic_id) {
          targetClinicId = a.clinic_id;
          if (!clinicName) clinicName = (await sb.from('clinics').select('clinic_name').eq('id', a.clinic_id).maybeSingle()).data?.clinic_name || '';
        }
        if (a?.procedure_id && !procedureName) procedureName = (await sb.from('clinic_procedures').select('procedure_name').eq('id', a.procedure_id).maybeSingle()).data?.procedure_name || '';
      }
      if (!clinicName && pc?.template_id) {
        const { data: t } = await sb.from('consent_templates').select('clinic_id, procedure_id').eq('id', pc.template_id).maybeSingle();
        if (t?.clinic_id) {
          targetClinicId = t.clinic_id;
          clinicName = (await sb.from('clinics').select('clinic_name').eq('id', t.clinic_id).maybeSingle()).data?.clinic_name || '';
        }
        if (!procedureName && t?.procedure_id) procedureName = (await sb.from('clinic_procedures').select('procedure_name').eq('id', t.procedure_id).maybeSingle()).data?.procedure_name || '';
      }
      if (doctorId && !doctorName) {
        const { data: dp } = await sb.from('doctor_profiles').select('user_id').or(`id.eq.${doctorId},user_id.eq.${doctorId}`).limit(1).maybeSingle();
        const targetUserId = dp?.user_id || doctorId;
        doctorName = (await sb.from('profiles').select('full_name').eq('id', targetUserId).maybeSingle()).data?.full_name || '';
        if (doctorName && !/^dr\.?\s/i.test(doctorName)) doctorName = `Dr. ${doctorName}`;
      }
    } catch (e) { console.warn('Consent names lookup failed', e); }

    let wmHtml = '';
    let wmCss = '';
    try {
      const wmRes = await fetchClinicWatermarkSettings(targetClinicId);
      if (isWatermarkActiveForScope(wmRes.settings, 'consents')) {
        wmHtml = buildWatermarkHtml(wmRes.settings, 'consents', {
          clinicLogoUrl: wmRes.clinicLogoUrl,
          clinicName: wmRes.clinicName || clinicName,
        });
        wmCss = getWatermarkCss(wmRes.settings, 'consents', {
          clinicLogoUrl: wmRes.clinicLogoUrl,
          clinicName: wmRes.clinicName || clinicName,
        });
      }
    } catch (wmErr) {
      console.warn('Consent watermark generation skipped:', wmErr);
    }

    const esc = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
    const bodyText = fillConsentText(contentToHtml(consent.consent_content), {
      patient_name: consent.patient_name, clinic_name: clinicName, doctor_name: doctorName,
      procedure_name: procedureName, date: format(new Date(consent.signature_timestamp || consent.created_at || Date.now()), 'dd MMM yyyy'),
    });
    let html = `<html><head><meta charset="utf-8"><style>${wmCss}</style></head><body style="position:relative;padding:40px;font-family:sans-serif;max-width:800px;margin:0 auto">
        ${wmHtml}
        <h2>${consent.template_name || 'Consent Form'}</h2>
        <p><strong>Patient:</strong> <span translate="no">${consent.patient_name || '—'}</span></p>
        ${clinicName ? `<p><strong>Clinic:</strong> <span translate="no">${clinicName}</span></p>` : ''}
        ${doctorName ? `<p><strong>Doctor:</strong> <span translate="no">${doctorName}</span></p>` : ''}
        ${procedureName ? `<p><strong>Procedure:</strong> ${procedureName}</p>` : ''}
        <p><strong>Status:</strong> ${consent.consent_status}</p>
        <hr/>
        <div style="white-space:pre-wrap">${esc(bodyText)}</div>
        ${consent.signature_data ? `<div style="margin-top:24px"><p><strong>Signature:</strong></p><img src="${consent.signature_data}" style="max-width:300px;border:1px solid #ccc;padding:8px" /></div>` : ''}
        ${consent.signature_timestamp ? `<p style="margin-top:8px;color:#666">Signed: ${format(new Date(consent.signature_timestamp), 'dd MMM yyyy, hh:mm a')}</p>` : ''}
        ${consent.witness_name ? `<p><strong>Witness:</strong> <span translate="no">${consent.witness_name}</span></p>` : ''}
      </body></html>`;
    try { html = await translateHtml(html, getDocLanguage()); } catch (e) { console.warn('Consent translation failed', e); }
    w.document.open();
    w.document.write(html);
    w.document.close();
    setTimeout(() => w.print(), 300);
  };

  const hasContent = consent.consent_content != null && consent.consent_content !== '';

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-auto relative">
        <WatermarkLayer
          scope="consents"
          settings={watermarkSettings}
          clinicName={meta.clinicName}
        />
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            {consent.template_name || 'Consent Form'}
            <Badge variant={consent.consent_status === 'signed' ? 'default' : 'secondary'} className="text-xs">
              {consent.consent_status}
            </Badge>
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {hasContent && (
            <div className="text-sm text-muted-foreground border rounded-lg p-3 bg-muted/20 max-h-60 overflow-auto">
              {renderContent(consent.consent_content, {
                patient_name: consent.patient_name,
                clinic_name: meta.clinicName,
                doctor_name: meta.doctorName,
                procedure_name: meta.procedureName,
                date: format(new Date(consent.signature_timestamp || consent.created_at || Date.now()), 'dd MMM yyyy'),
              })}
            </div>
          )}

          {consent.signature_data && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Patient Signature</p>
              <img src={consent.signature_data} alt="Signature" className="border rounded-lg p-2 max-w-[250px]" />
            </div>
          )}

          {consent.signature_timestamp && (
            <p className="text-xs text-muted-foreground">
              Signed: {format(new Date(consent.signature_timestamp), 'dd MMM yyyy, hh:mm a')}
            </p>
          )}

          {consent.witness_name && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Witness: {consent.witness_name}</p>
              {consent.witness_signature && (
                <img src={consent.witness_signature} alt="Witness Signature" className="border rounded-lg p-2 max-w-[200px]" />
              )}
            </div>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            <DocLanguageSelect />
            <Button variant="outline" size="sm" onClick={printConsent}>
              <Printer className="h-4 w-4 mr-1" />Print / Download
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
