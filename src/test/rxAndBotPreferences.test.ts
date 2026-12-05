import { describe, it, expect } from 'vitest';
import { botPreferenceCommand } from '../../supabase/functions/whatsapp-bot-webhook/bot-preferences';
import { inboxDisposition } from '../../supabase/functions/whatsapp-bot-webhook/choices';
import { canSendBotReply } from '../../supabase/functions/_shared/bot-session-context';
import { addQuickRxItem } from '@/lib/clinical/quickRxAdd';
import { diagnosisMatches, findMappedDiagnosisTemplate } from '@/lib/clinical/diagnosisTemplate';
import type { PrescriptionData } from '@/doctor/hooks/useVoicePrescription';

describe('Patient bot-only preferences', () => {
  it.each(['STOP', 'Talk to staff', 'doctor se baat karni hai', 'बॉट बंद करो', 'डॉक्टरांशी बोलायचे आहे', 'બોટ બંધ કરો'])('opts out for explicit command %s', phrase => {
    expect(botPreferenceCommand(phrase)).toBe('out');
    expect(inboxDisposition(null, 'bot', phrase).runBot).toBe(false);
  });
  it('does not resume opt-out on a greeting, booking request or technical error', () => {
    expect(inboxDisposition(null, 'human', 'hello book appointment', 'Bot processing failed', true).runBot).toBe(false);
    expect(botPreferenceCommand('Is the doctor available?')).toBeNull();
  });
  it('requires explicit opt-in to resume patient-paused replies', () => {
    expect(inboxDisposition(null, 'human', 'START BOT', 'Patient opt-out', true).reactivate).toBe(true);
    expect(inboxDisposition('No credits', 'human', 'START BOT', null, true).runBot).toBe(false);
  });
  it('holds a generated response even when its own escalation occurs after opt-out', () => {
    expect(canSendBotReply({status:'human',bot_opted_out:true,pending_action:{message_id:'m'}},'m',false)).toBe(false);
  });
  it('preserves staff takeover until explicit release', () => {
    expect(inboxDisposition(null, 'human', 'hi appointment', 'Staff takeover').runBot).toBe(false);
  });
});
describe('Quick Rx section routing and exact diagnosis mappings', () => {
  const initial = { medications:[{name:'Existing medicine'}],procedures:[],diagnosis:'Acne',instructions:'Keep advice' } as PrescriptionData;
  it('places stock products only into Products with the exact inventory reference', () => {
    const result = addQuickRxItem(initial,'product',{id:'stock-1',name:'Sunscreen',price:500},'doctor-1');
    expect(result.products?.[0]).toMatchObject({inventory_item_id:'stock-1',name:'Sunscreen',quantity:1,unit_price:500,sold_by:'doctor-1'});
    expect(result.medications).toEqual(initial.medications);
    expect(result.lab_tests).toBeUndefined();
  });
  it('places lab tests only into Labs without silently billing', () => {
    const result = addQuickRxItem(initial,'lab',{id:'test-1',name:'CBC'});
    expect(result.lab_tests).toEqual([{name:'CBC',test_id:'test-1',book_in_lab:false}]);
    expect(result.products).toBeUndefined();
    expect(result.medications).toEqual(initial.medications);
  });
  it('maps by a condition name OR its configured ICD keyword', () => {
    const template = {is_default_for_condition:true,default_condition_name:'Acne vulgaris',condition_keywords:['L70.0']};
    expect(findMappedDiagnosisTemplate([template],'Acne vulgaris')).toBe(template);
    expect(findMappedDiagnosisTemplate([template],'L70.0')).toBe(template);
    expect(diagnosisMatches(template,'Acne','L70.0')).toBe(true);
    expect(findMappedDiagnosisTemplate([template],'Acne scars')).toBeUndefined();
  });
  it('never chooses arbitrarily between multiple mapped regimens', () => {
    const template = {is_default_for_condition:true,default_condition_name:'Melasma'};
    expect(findMappedDiagnosisTemplate([template,{...template}],'Melasma')).toBeUndefined();
  });
});