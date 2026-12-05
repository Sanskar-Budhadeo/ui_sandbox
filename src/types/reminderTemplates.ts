export interface ReminderAttachment {
  type: 'link' | 'image';
  url: string;
  title?: string;
}

export interface ReminderTemplate {
  subject: string;
  message: string;
  attachments?: ReminderAttachment[];
}

export type ReminderType = 'pre_procedure' | 'post_procedure' | 'daily_care' | 'session_reminder';

export interface ReminderVariables {
  patient_name: string;
  procedure_name: string;
  clinic_name: string;
  procedure_date?: string;
  session_number?: number;
  day_number?: number;
}

export function substituteVariables(template: ReminderTemplate, variables: ReminderVariables): ReminderTemplate {
  const substitute = (text: string): string => {
    return text
      .replace(/\{\{patient_name\}\}/g, variables.patient_name)
      .replace(/\{\{procedure_name\}\}/g, variables.procedure_name)
      .replace(/\{\{clinic_name\}\}/g, variables.clinic_name)
      .replace(/\{\{procedure_date\}\}/g, variables.procedure_date || '')
      .replace(/\{\{session_number\}\}/g, variables.session_number?.toString() || '')
      .replace(/\{\{day_number\}\}/g, variables.day_number?.toString() || '');
  };

  return {
    subject: substitute(template.subject),
    message: substitute(template.message),
    attachments: template.attachments
  };
}
