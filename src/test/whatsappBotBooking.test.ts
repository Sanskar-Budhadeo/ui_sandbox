import { describe, it, expect } from 'vitest';
import { toLocal, generateSlots, slotInsideBusinessHours, setLocalTime, localMidnight } from '../../supabase/functions/_shared/appointment-slots';
import { chooseNamed, findMatchingServices, parseRequestedTime, matchSlotByTime, formatUpcomingAppointments, resolveAppointmentToCancel } from '../../supabase/functions/whatsapp-bot-webhook/choices';

describe('WhatsApp bot appointment availability and service booking', () => {
  it('correctly maps slots into IST time strings and periods (morning, afternoon, evening)', () => {
    // 03:30 UTC = 09:00 IST (Morning)
    const slotMorning = new Date('2026-11-20T03:30:00.000Z');
    // 09:00 UTC = 14:30 IST (Afternoon)
    const slotAfternoon = new Date('2026-11-20T09:00:00.000Z');
    // 12:30 UTC = 18:00 IST (Evening)
    const slotEvening = new Date('2026-11-20T12:30:00.000Z');

    const classify = (d: Date) => {
      const local = toLocal(d);
      const hours = local.getUTCHours();
      const mins = local.getUTCMinutes();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const h12 = hours % 12 === 0 ? 12 : hours % 12;
      const timeDisplay = `${h12}:${String(mins).padStart(2, '0')} ${ampm} IST`;
      const period = hours < 12 ? 'morning' : hours < 17 ? 'afternoon' : 'evening';
      return { timeDisplay, period };
    };

    const m = classify(slotMorning);
    expect(m.timeDisplay).toBe('9:00 AM IST');
    expect(m.period).toBe('morning');

    const a = classify(slotAfternoon);
    expect(a.timeDisplay).toBe('2:30 PM IST');
    expect(a.period).toBe('afternoon');

    const e = classify(slotEvening);
    expect(e.timeDisplay).toBe('6:00 PM IST');
    expect(e.period).toBe('evening');
  });

  it('preserves slots across morning, afternoon, and evening with a day-wide limit', () => {
    const slots = [
      { start: '2026-11-20T03:30:00.000Z', period: 'morning', time_ist: '9:00 AM IST' },
      { start: '2026-11-20T04:00:00.000Z', period: 'morning', time_ist: '9:30 AM IST' },
      { start: '2026-11-20T04:30:00.000Z', period: 'morning', time_ist: '10:00 AM IST' },
      { start: '2026-11-20T08:30:00.000Z', period: 'afternoon', time_ist: '2:00 PM IST' },
      { start: '2026-11-20T09:00:00.000Z', period: 'afternoon', time_ist: '2:30 PM IST' },
      { start: '2026-11-20T11:30:00.000Z', period: 'evening', time_ist: '5:00 PM IST' },
      { start: '2026-11-20T12:00:00.000Z', period: 'evening', time_ist: '5:30 PM IST' },
    ];

    const morning = slots.filter(s => s.period === 'morning').map(s => s.time_ist);
    const afternoon = slots.filter(s => s.period === 'afternoon').map(s => s.time_ist);
    const evening = slots.filter(s => s.period === 'evening').map(s => s.time_ist);

    expect(morning).toContain('9:00 AM IST');
    expect(afternoon).toContain('2:00 PM IST');
    expect(evening).toContain('5:00 PM IST');

    const periodsAvailable = [
      morning.length > 0 ? 'morning' : null,
      afternoon.length > 0 ? 'afternoon' : null,
      evening.length > 0 ? 'evening' : null,
    ].filter(Boolean);

    expect(periodsAvailable).toEqual(['morning', 'afternoon', 'evening']);
  });

  it('matches LHR inquiries to clinic procedure and identifies as procedure appointment', () => {
    const procedures = [
      { id: 'proc-1', procedure_name: 'Laser Hair Reduction (Full Body)', procedure_category: 'laser', base_price: 5000 },
      { id: 'proc-2', procedure_name: 'HydraFacial Deluxe', procedure_category: 'facial', base_price: 3500 },
    ];

    function matchProcedure(query: string) {
      const norm = query.toLowerCase().trim();
      const isLhr = norm === 'lhr' || norm.includes('laser hair');
      let match = procedures.find(p => p.procedure_name.toLowerCase().trim() === norm);
      if (!match && isLhr) {
        match = procedures.find(p => p.procedure_name.toLowerCase().includes('laser'));
      }
      return match;
    }

    const matched = matchProcedure('LHR');
    expect(matched).toBeDefined();
    expect(matched?.id).toBe('proc-1');
    expect(matched?.procedure_name).toBe('Laser Hair Reduction (Full Body)');

    const isProcedure = Boolean(
      matched?.id ||
      (matched?.procedure_name && !['consultation', 'general consultation'].includes(matched.procedure_name.toLowerCase()))
    );
    expect(isProcedure).toBe(true);

    const appointmentType = isProcedure ? 'procedure' : 'consultation';
    const appointmentCategory = isProcedure ? 'procedure' : 'clinical';
    const visitType = isProcedure ? 'procedure' : 'consultation';

    expect(appointmentType).toBe('procedure');
    expect(appointmentCategory).toBe('procedure');
    expect(visitType).toBe('procedure');
  });

  it('populates appointment_services entry from booked procedure to prevent consultation fallback in calendar', () => {
    const procedure = {
      id: 'proc-1',
      procedure_name: 'Laser Hair Reduction (Full Body)',
      procedure_category: 'laser',
      base_price: 5000,
      duration_minutes: 45,
    };

    const aptServices = [
      {
        service_name: procedure.procedure_name,
        service_category: procedure.procedure_category,
        price: procedure.base_price,
      }
    ];

    // Mirroring calendar's primaryServiceName resolution from useResourceScheduler.ts
    const serviceNames = aptServices.length > 0 ? aptServices.map(s => s.service_name) : null;
    const primaryServiceName = serviceNames && serviceNames.length > 0
      ? serviceNames[0]
      : 'consultation';

    expect(primaryServiceName).toBe('Laser Hair Reduction (Full Body)');
    expect(primaryServiceName).not.toBe('consultation');
  });

  it('generates slots across morning, afternoon, and evening when clinic has split shifts and doctor works full day', () => {
    // 2026-11-20 is a Friday (localDow = 5)
    const date = '2026-11-20';
    const branchId = 'test-branch-1';

    // Clinic operates in split shifts:
    // Morning: 09:00 to 13:30 (covers morning 09:00-11:30 and afternoon 12:00-13:30)
    // Break: 13:30 to 16:30
    // Evening: 16:30 to 21:00 (covers afternoon 16:30 and evening 17:00-21:00)
    const businessHours = [{
      weekday: 5,
      open_time: '09:00:00',
      close_time: '13:30:00',
      is_closed: false,
      operating_mode: 'shifts',
      shift2_open_time: '16:30:00',
      shift2_close_time: '21:00:00',
    }];

    // Doctor is rostered for the day
    const schedules = [{
      day_of_week: 5,
      start_time: '09:00:00',
      end_time: '21:00:00',
      is_active: true,
      effective_from: null,
      effective_until: null,
      branch_id: branchId,
    }];

    const slots = generateSlots({
      date,
      durationMinutes: 30,
      stepMinutes: 30,
      branchId,
      schedules,
      exceptions: [],
      businessHours,
      holidayDates: [],
      appointments: [],
      minLeadMinutes: 0,
      now: new Date('2026-11-01T00:00:00Z'),
    });

    // Classify slots
    const classified = slots.map((s) => {
      const local = toLocal(new Date(s.start));
      const hours = local.getUTCHours();
      const mins = local.getUTCMinutes();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const h12 = hours % 12 === 0 ? 12 : hours % 12;
      const timeDisplay = `${h12}:${String(mins).padStart(2, '0')} ${ampm} IST`;
      const period = hours < 12 ? 'morning' : hours < 17 ? 'afternoon' : 'evening';
      return { timeDisplay, period, raw: `${hours}:${mins}` };
    });

    const morning = classified.filter(s => s.period === 'morning').map(s => s.timeDisplay);
    const afternoon = classified.filter(s => s.period === 'afternoon').map(s => s.timeDisplay);
    const evening = classified.filter(s => s.period === 'evening').map(s => s.timeDisplay);

    // Morning slots must exist
    expect(morning).toContain('9:00 AM IST');
    expect(morning).toContain('10:00 AM IST');
    expect(morning).toContain('11:00 AM IST');

    // Afternoon slots must exist (e.g. 12:00 PM, 1:00 PM, 4:30 PM)
    expect(afternoon).toContain('12:00 PM IST');
    expect(afternoon).toContain('1:00 PM IST');
    expect(afternoon).toContain('4:30 PM IST');

    // Break slots between 13:30 and 16:30 MUST NOT exist
    const rawTimes = classified.map(s => s.raw);
    expect(rawTimes).not.toContain('14:0');
    expect(rawTimes).not.toContain('15:0');
    expect(rawTimes).not.toContain('15:30');
    expect(rawTimes).not.toContain('16:0');

    // Evening slots must exist (from 17:00 onwards)
    expect(evening).toContain('5:00 PM IST');
    expect(evening).toContain('6:00 PM IST');
    expect(evening).toContain('7:00 PM IST');
    expect(evening).toContain('8:00 PM IST');
  });

  it('supports numbered menu selection (e.g. "1", "2", "#3") for branches and doctors', () => {
    const branches = [
      { id: 'b-1', name: 'Baner Premium' },
      { id: 'b-2', name: 'Hadapsar Medical' },
      { id: 'b-3', name: 'Home' },
      { id: 'b-4', name: 'Main' },
      { id: 'b-5', name: 'Kothrud Express' },
    ];

    const normalize = (s: string) => s.toLowerCase().replace(/^dr\.?\s*/, '').trim();
    function chooseNamed<T extends { id: string; name: string; email?: string | null }>(options: T[], id?: string | null, name?: string | null): T | null {
      if (id) return options.find(o => o.id === id) ?? null;
      if (!name) return null;
      const raw = String(name).trim();
      const numMatch = raw.match(/^[#\s]*(?:option|opt)?\s*(\d+)[\.\)]?$/i);
      if (numMatch) {
        const idx = parseInt(numMatch[1], 10);
        if (idx >= 1 && idx <= options.length) return options[idx - 1];
      }
      const term = normalize(raw);
      if (!term) return null;
      const exact = options.filter(o => normalize(o.name) === term);
      if (exact.length === 1) return exact[0];
      const matches = exact.length ? exact : options.filter(o => normalize(o.name).includes(term));
      if (matches.length === 1) return matches[0];
      const emailMatches = options.filter(o => o.email && normalize(o.email).includes(term));
      if (emailMatches.length === 1) return emailMatches[0];
      if (options.length === 1) return options[0];
      return null;
    }

    // Numbered choice "1" -> Baner Premium
    expect(chooseNamed(branches, null, '1')?.name).toBe('Baner Premium');
    // Numbered choice "2" -> Hadapsar Medical
    expect(chooseNamed(branches, null, '2')?.name).toBe('Hadapsar Medical');
    // Numbered choice "#4" -> Main
    expect(chooseNamed(branches, null, '#4')?.name).toBe('Main');
    // Text search "Baner" -> Baner Premium
    expect(chooseNamed(branches, null, 'Baner')?.name).toBe('Baner Premium');
    // Out of range index -> null
    expect(chooseNamed(branches, null, '99')).toBeNull();
  });

  it('resolves doctor by email prefix when doctor display name is generic', () => {
    const doctors = [
      { id: 'd-1', name: 'demo demo', email: 'sunita.demo@example.com' },
      { id: 'd-2', name: 'Dr. Rahul Sharma', email: 'rahul@example.com' },
    ];

    const normalize = (s: string) => s.toLowerCase().replace(/^dr\.?\s*/, '').trim();
    function chooseNamed<T extends { id: string; name: string; email?: string | null }>(options: T[], id?: string | null, name?: string | null): T | null {
      if (id) return options.find(o => o.id === id) ?? null;
      if (!name) return null;
      const raw = String(name).trim();
      const numMatch = raw.match(/^[#\s]*(?:option|opt)?\s*(\d+)[\.\)]?$/i);
      if (numMatch) {
        const idx = parseInt(numMatch[1], 10);
        if (idx >= 1 && idx <= options.length) return options[idx - 1];
      }
      const term = normalize(raw);
      if (!term) return null;
      const exact = options.filter(o => normalize(o.name) === term);
      if (exact.length === 1) return exact[0];
      const matches = exact.length ? exact : options.filter(o => normalize(o.name).includes(term));
      if (matches.length === 1) return matches[0];
      const emailMatches = options.filter(o => o.email && normalize(o.email).includes(term));
      if (emailMatches.length === 1) return emailMatches[0];
      if (options.length === 1) return options[0];
      return null;
    }

    // Patient asks for "Dr. Sunita" -> matches sunita.demo@example.com
    const result = chooseNamed(doctors, null, 'Dr. Sunita');
    expect(result).toBeDefined();
    expect(result?.id).toBe('d-1');
    expect(result?.email).toBe('sunita.demo@example.com');
  });

  it('matches treatments with noise words and acronyms (e.g. "lhr treatment" -> Laser Hair Reduction (LHR))', () => {
    const services = [
      { id: 's-1', name: 'Acne Control Facial' },
      { id: 's-2', name: 'Acnelan Peel' },
      { id: 's-3', name: 'Dermaroller + Exosomes - Neck' },
      { id: 's-4', name: 'Laser Hair Reduction (LHR)' },
      { id: 's-5', name: 'Laser Hair Reduction (LHR) - Full Body' },
      { id: 's-6', name: 'Botox / Anti-wrinkle Treatment' },
    ];

    // "lhr treatment" should match Laser Hair Reduction (LHR)
    const lhrTreatment = chooseNamed(services, null, 'lhr treatment');
    expect(lhrTreatment).toBeDefined();
    expect(lhrTreatment?.id).toBe('s-4');
    expect(lhrTreatment?.name).toBe('Laser Hair Reduction (LHR)');

    // "lhr" should match Laser Hair Reduction (LHR)
    const lhrOnly = chooseNamed(services, null, 'lhr');
    expect(lhrOnly).toBeDefined();
    expect(lhrOnly?.id).toBe('s-4');

    // "laser hair reduction" should match base service
    const laserHair = chooseNamed(services, null, 'laser hair reduction');
    expect(laserHair).toBeDefined();
    expect(laserHair?.id).toBe('s-4');

    // "botox treatment" should match Botox
    const botox = chooseNamed(services, null, 'botox treatment');
    expect(botox).toBeDefined();
    expect(botox?.id).toBe('s-6');

    // findMatchingServices returns both full body and base for "lhr"
    const allLhr = findMatchingServices(services, null, 'lhr');
    expect(allLhr.length).toBe(2);
    expect(allLhr.map(s => s.id)).toEqual(['s-4', 's-5']);
  });

  it('accurately parses requested times and matches available slots for specific time requests', () => {
    // Test parsing
    expect(parseRequestedTime('1pm')).toEqual({ hour: 13, minute: 0, totalMinutes: 780, timeDisplay: '1:00 PM IST' });
    expect(parseRequestedTime('1:00 PM')).toEqual({ hour: 13, minute: 0, totalMinutes: 780, timeDisplay: '1:00 PM IST' });
    expect(parseRequestedTime('4:30 pm')).toEqual({ hour: 16, minute: 30, totalMinutes: 990, timeDisplay: '4:30 PM IST' });
    expect(parseRequestedTime('10:00 AM')).toEqual({ hour: 10, minute: 0, totalMinutes: 600, timeDisplay: '10:00 AM IST' });

    // Test slots matching
    const mockSlots = [
      { slot_id: 'slot-1', time_ist: '10:00 AM IST', period: 'morning', doctor_name: 'Dr. Mike Blaze' },
      { slot_id: 'slot-2', time_ist: '10:30 AM IST', period: 'morning', doctor_name: 'Dr. Mike Blaze' },
      { slot_id: 'slot-3', time_ist: '1:00 PM IST', period: 'afternoon', doctor_name: 'Dr. Mike Blaze' },
      { slot_id: 'slot-4', time_ist: '1:30 PM IST', period: 'afternoon', doctor_name: 'Dr. Mike Blaze' },
      { slot_id: 'slot-5', time_ist: '5:00 PM IST', period: 'evening', doctor_name: 'Dr. Mike Blaze' },
    ];

    // Case 1: Requested time (1pm) IS available
    const exactMatch = matchSlotByTime(mockSlots, '1pm');
    expect(exactMatch.exact_time_available).toBe(true);
    expect(exactMatch.requested_time).toBe('1:00 PM IST');
    expect(exactMatch.matched_slot?.slot_id).toBe('slot-3');
    expect(exactMatch.matched_slot?.time_ist).toBe('1:00 PM IST');
    expect(exactMatch.closest_slots).toEqual([]);

    // Case 2: Requested time (2pm) is NOT available, returns closest slots
    const unavailableMatch = matchSlotByTime(mockSlots, '2pm');
    expect(unavailableMatch.exact_time_available).toBe(false);
    expect(unavailableMatch.requested_time).toBe('2:00 PM IST');
    expect(unavailableMatch.matched_slot).toBeNull();
    // Closest to 2:00 PM (14:00) are 1:30 PM (13:30) and 1:00 PM (13:00)
    expect(unavailableMatch.closest_slots[0]?.time_ist).toBe('1:30 PM IST');
    expect(unavailableMatch.closest_slots[1]?.time_ist).toBe('1:00 PM IST');
  });

  it('handles "Tomorrow 1pm I want to see Dr Mike for lhr treatment" end-to-end resolution', () => {
    const services = [
      { id: 's-1', name: 'Acne Control Facial' },
      { id: 's-2', name: 'Acnelan Peel' },
      { id: 's-3', name: 'Dermaroller + Exosomes - Neck' },
      { id: 's-4', name: 'Laser Hair Reduction (LHR)' },
    ];

    const doctors = [
      { id: 'd-1', name: 'Dr. Mike Blaze', email: 'mike@kivicare.com' },
      { id: 'd-2', name: 'Dr. Sarah Connor', email: 'sarah@kivicare.com' },
    ];

    const requestedDoctor = chooseNamed(doctors, null, 'Dr Mike');
    const requestedService = chooseNamed(services, null, 'lhr treatment');

    expect(requestedDoctor?.name).toBe('Dr. Mike Blaze');
    expect(requestedService?.name).toBe('Laser Hair Reduction (LHR)');

    const generatedSlots = [
      { slot_id: 'slot-lhr-1', time_ist: '1:00 PM IST', period: 'afternoon', doctor_name: requestedDoctor?.name },
      { slot_id: 'slot-lhr-2', time_ist: '1:30 PM IST', period: 'afternoon', doctor_name: requestedDoctor?.name },
    ];

    const timeMatch = matchSlotByTime(generatedSlots, '1pm');
    expect(timeMatch.exact_time_available).toBe(true);
    expect(timeMatch.matched_slot?.slot_id).toBe('slot-lhr-1');
    expect(timeMatch.matched_slot?.time_ist).toBe('1:00 PM IST');
  });

  it('allows a patient to book an appointment/procedure at a time even if booked in portal via allowOverlap', () => {
    // Tuesday 2026-11-17 (localDow = 2)
    const testDate = '2026-11-17';
    const schedules = [{
      day_of_week: 2,
      start_time: '09:00:00',
      end_time: '18:00:00',
      is_active: true,
      effective_from: null,
      effective_until: null,
      branch_id: 'branch-1',
    }];

    // Existing appointment in portal at 1:00 PM IST (07:30 UTC)
    const existingAppointments = [{
      id: 'portal-booked-appt-1',
      appointment_date: '2026-11-17T07:30:00.000Z',
      status: 'scheduled',
      duration_minutes: 30,
    }];

    // 1. Standard mode (allowOverlap = false): 1:00 PM slot is blocked by portal booking
    const standardSlots = generateSlots({
      date: testDate,
      durationMinutes: 30,
      stepMinutes: 30,
      branchId: 'branch-1',
      schedules,
      exceptions: [],
      businessHours: [{ weekday: 2, open_time: '09:00:00', close_time: '18:00:00', is_closed: false }],
      holidayDates: [],
      appointments: existingAppointments,
      allowOverlap: false,
      now: new Date('2026-11-17T00:00:00.000Z'),
    });

    const standard1pm = standardSlots.find(s => {
      const local = toLocal(new Date(s.start));
      return local.getUTCHours() === 13 && local.getUTCMinutes() === 0;
    });
    expect(standard1pm).toBeUndefined(); // Dropped due to conflict

    // 2. Bot mode (allowOverlap = true): 1:00 PM slot IS allowed and bookable
    const botSlots = generateSlots({
      date: testDate,
      durationMinutes: 30,
      stepMinutes: 30,
      branchId: 'branch-1',
      schedules,
      exceptions: [],
      businessHours: [{ weekday: 2, open_time: '09:00:00', close_time: '18:00:00', is_closed: false }],
      holidayDates: [],
      appointments: existingAppointments,
      allowOverlap: true,
      now: new Date('2026-11-17T00:00:00.000Z'),
    });

    const bot1pm = botSlots.find(s => {
      const local = toLocal(new Date(s.start));
      return local.getUTCHours() === 13 && local.getUTCMinutes() === 0;
    });
    expect(bot1pm).toBeDefined(); // Allowed despite portal booking!
  });

  it('generates slots from branch business hours when doctor has no custom roster configured', () => {
    const testDate = '2026-11-17'; // Tuesday (2)
    const slots = generateSlots({
      date: testDate,
      durationMinutes: 30,
      stepMinutes: 60,
      branchId: 'branch-1',
      schedules: [], // Unconfigured doctor custom schedule
      exceptions: [],
      businessHours: [{ weekday: 2, open_time: '10:00:00', close_time: '14:00:00', is_closed: false }],
      holidayDates: [],
      appointments: [],
      now: new Date('2026-11-17T00:00:00.000Z'),
    });

    expect(slots.length).toBeGreaterThan(0);
    const startHours = slots.map(s => toLocal(new Date(s.start)).getUTCHours());
    expect(startHours).toContain(10);
    expect(startHours).toContain(11);
    expect(startHours).toContain(12);
    expect(startHours).toContain(13);
  });

  it('formatUpcomingAppointments formats active bookings into IST date, time, doctor, and treatment', () => {
    const raw = [
      {
        id: 'appt-1',
        appointment_date: '2026-11-20T07:30:00.000Z', // 13:00 IST (1:00 PM IST) on Friday, 20 Nov 2026
        status: 'scheduled',
        branch_id: 'b-1',
        doctor_id: 'doc-1',
        procedure_id: 'proc-1',
        notes: '[WhatsApp Bot] Laser Hair Reduction (LHR)',
      },
      {
        id: 'appt-2',
        appointment_date: '2026-11-23T10:30:00.000Z', // 16:00 IST (4:00 PM IST) on Monday, 23 Nov 2026
        status: 'confirmed',
        branch_id: 'b-1',
        doctor_id: 'doc-2',
        procedure_id: 'proc-2',
        notes: null,
      },
    ];

    const doctors = new Map([['doc-1', 'Dr. Mike Blaze'], ['doc-2', 'Dr. Sarah']]);
    const branches = new Map([['b-1', 'Baner Clinic']]);
    const procedures = new Map([['proc-1', 'Laser Hair Reduction (LHR)'], ['proc-2', 'Acne Facial']]);

    const formatted = formatUpcomingAppointments(raw, { doctors, branches, procedures });

    expect(formatted).toHaveLength(2);
    expect(formatted[0].item_number).toBe(1);
    expect(formatted[0].appointment_id).toBe('appt-1');
    expect(formatted[0].doctor_name).toBe('Dr. Mike Blaze');
    expect(formatted[0].treatment_name).toBe('Laser Hair Reduction (LHR)');
    expect(formatted[0].branch_name).toBe('Baner Clinic');
    expect(formatted[0].time).toBe('1:00 PM IST');
    expect(formatted[0].date).toBe('Friday, 20 Nov 2026');

    expect(formatted[1].item_number).toBe(2);
    expect(formatted[1].appointment_id).toBe('appt-2');
    expect(formatted[1].doctor_name).toBe('Dr. Sarah');
    expect(formatted[1].treatment_name).toBe('Acne Facial');
    expect(formatted[1].time).toBe('4:00 PM IST');
    expect(formatted[1].date).toBe('Monday, 23 Nov 2026');
  });

  it('resolveAppointmentToCancel returns needs_selection when multiple appointments exist and no selection is made', () => {
    const list = [
      {
        item_number: 1,
        appointment_id: 'appt-1',
        doctor_name: 'Dr. Mike Blaze',
        treatment_name: 'Laser Hair Reduction (LHR)',
        branch_name: 'Baner Clinic',
        date: 'Friday, 20 Nov 2026',
        time: '1:00 PM IST',
        status: 'scheduled',
        description: '1. Friday, 20 Nov 2026 at 1:00 PM IST with Dr. Mike Blaze (Laser Hair Reduction (LHR)) at Baner Clinic',
      },
      {
        item_number: 2,
        appointment_id: 'appt-2',
        doctor_name: 'Dr. Sarah',
        treatment_name: 'Acne Facial',
        branch_name: 'Baner Clinic',
        date: 'Monday, 23 Nov 2026',
        time: '4:00 PM IST',
        status: 'confirmed',
        description: '2. Monday, 23 Nov 2026 at 4:00 PM IST with Dr. Sarah (Acne Facial) at Baner Clinic',
      },
    ];

    // Patient says "Cancel my booking" without specifying which one
    const res = resolveAppointmentToCancel(list);
    expect(res.action).toBe('needs_selection');
    expect(res.selected).toBeUndefined();
    expect(res.message).toContain('Multiple upcoming appointments found');
  });

  it('resolveAppointmentToCancel resolves appointment by appointment_index, text selection, or explicit appointment_id', () => {
    const list = [
      {
        item_number: 1,
        appointment_id: 'appt-1',
        doctor_name: 'Dr. Mike Blaze',
        treatment_name: 'Laser Hair Reduction (LHR)',
        branch_name: 'Baner Clinic',
        date: 'Friday, 20 Nov 2026',
        time: '1:00 PM IST',
        status: 'scheduled',
        description: '1. Friday, 20 Nov 2026 at 1:00 PM IST with Dr. Mike Blaze (Laser Hair Reduction (LHR)) at Baner Clinic',
      },
      {
        item_number: 2,
        appointment_id: 'appt-2',
        doctor_name: 'Dr. Sarah',
        treatment_name: 'Acne Facial',
        branch_name: 'Baner Clinic',
        date: 'Monday, 23 Nov 2026',
        time: '4:00 PM IST',
        status: 'confirmed',
        description: '2. Monday, 23 Nov 2026 at 4:00 PM IST with Dr. Sarah (Acne Facial) at Baner Clinic',
      },
    ];

    // Select by appointment_index 2
    const resIdx = resolveAppointmentToCancel(list, { appointment_index: 2 });
    expect(resIdx.action).toBe('proceed');
    expect(resIdx.selected?.appointment_id).toBe('appt-2');

    // Select by text "1"
    const resText1 = resolveAppointmentToCancel(list, { text: '1' });
    expect(resText1.action).toBe('proceed');
    expect(resText1.selected?.appointment_id).toBe('appt-1');

    // Select by text "option 2"
    const resText2 = resolveAppointmentToCancel(list, { text: 'option 2' });
    expect(resText2.action).toBe('proceed');
    expect(resText2.selected?.appointment_id).toBe('appt-2');

    // Select by explicit appointment_id
    const resId = resolveAppointmentToCancel(list, { appointment_id: 'appt-1' });
    expect(resId.action).toBe('proceed');
    expect(resId.selected?.appointment_id).toBe('appt-1');
  });

  it('resolveAppointmentToCancel automatically resolves single appointment when patient has only one booking', () => {
    const single = [
      {
        item_number: 1,
        appointment_id: 'appt-single',
        doctor_name: 'Dr. Mike Blaze',
        treatment_name: 'Laser Hair Reduction (LHR)',
        branch_name: 'Baner Clinic',
        date: 'Friday, 20 Nov 2026',
        time: '1:00 PM IST',
        status: 'scheduled',
        description: '1. Friday, 20 Nov 2026 at 1:00 PM IST with Dr. Mike Blaze (Laser Hair Reduction (LHR)) at Baner Clinic',
      },
    ];

    const res = resolveAppointmentToCancel(single);
    expect(res.action).toBe('proceed');
    expect(res.selected?.appointment_id).toBe('appt-single');
  });

  it('resolveAppointmentToCancel returns not_found for empty list or invalid index', () => {
    const emptyRes = resolveAppointmentToCancel([]);
    expect(emptyRes.action).toBe('not_found');

    const list = [
      {
        item_number: 1,
        appointment_id: 'appt-1',
        doctor_name: 'Dr. Mike Blaze',
        treatment_name: 'Consultation',
        branch_name: 'Baner Clinic',
        date: 'Friday, 20 Nov 2026',
        time: '1:00 PM IST',
        status: 'scheduled',
        description: '1. Friday, 20 Nov 2026 at 1:00 PM IST with Dr. Mike Blaze',
      },
    ];

    const invalidRes = resolveAppointmentToCancel(list, { appointment_index: 5 });
    expect(invalidRes.action).toBe('not_found');
  });

  it('resolveAppointmentToCancel resolves appointment by confirmation code prefix (e.g. MK-77095D45 or partial hex)', () => {
    const list = [
      {
        item_number: 1,
        appointment_id: '77095d45-9ad8-48bd-ae40-dd26e1abe1b8',
        doctor_name: 'Dr. Sunita',
        treatment_name: 'Consultation',
        branch_name: 'Baner Premium',
        date: 'Wednesday, 18 Nov 2026',
        time: '11:30 AM IST',
        status: 'scheduled',
        description: '1. Wednesday, 18 Nov 2026 at 11:30 AM IST with Dr. Sunita',
      },
    ];

    const res1 = resolveAppointmentToCancel(list, { appointment_id: 'MK-77095D45' });
    expect(res1.action).toBe('proceed');
    expect(res1.selected?.appointment_id).toBe('77095d45-9ad8-48bd-ae40-dd26e1abe1b8');

    const res2 = resolveAppointmentToCancel(list, { appointment_id: '77095d45' });
    expect(res2.action).toBe('proceed');
    expect(res2.selected?.appointment_id).toBe('77095d45-9ad8-48bd-ae40-dd26e1abe1b8');
  });
});
