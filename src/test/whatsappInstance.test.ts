import { describe, expect, it } from 'vitest';
import {
  resolveClinicInstance,
  connectionStatus,
  voiceTariff,
  isInstanceDeviceLinked,
  isBookingCreatedAfterLink,
} from '../../supabase/functions/_shared/whatsapp-instance';

const own = { clinic_id: 'clinic-a', instance_id: '770000000001', connected_phone: '+919000000001', is_active: true, use_platform_default: false };

describe('clinic WhatsApp instance rules', () => {
  it('resolves an omitted instance to the clinic connection', () => expect(resolveClinicInstance([own], 'clinic-a')).toBe('770000000001'));
  it('resolves the connected phone to the instance ID', () => expect(resolveClinicInstance([own], 'clinic-a', '++919000000001')).toBe('770000000001'));
  it('rejects another clinic instance', () => expect(resolveClinicInstance([own], 'clinic-b', '770000000001')).toBeNull());
  it('rejects a shared platform connection', () => expect(resolveClinicInstance([{ ...own, use_platform_default: true }], 'clinic-a')).toBeNull());
  it('rejects inactive instances', () => expect(resolveClinicInstance([{ ...own, is_active: false }], 'clinic-a')).toBeNull());
  it('maps authorized pairing to connected', () => expect(connectionStatus('authorized')).toBe('connected'));
  it('maps lost authorization to disconnected', () => expect(connectionStatus('notAuthorized')).toBe('disconnected'));
  it('does not enable voice for standard messaging', () => expect(voiceTariff('standard')).toBe(false));
  it('recognizes the requested calls plan', () => expect(voiceTariff('calls_ultra')).toBe(true));

  describe('isInstanceDeviceLinked', () => {
    it('returns true when connected and device_linked_at is present', () => {
      expect(isInstanceDeviceLinked({
        connection_status: 'connected',
        partner_instance_state: 'authorized',
        device_linked_at: '2026-11-24T10:00:00Z',
        is_active: true,
      })).toBe(true);
    });

    it('returns false when instance has no linked device (e.g. notAuthorized / disconnected)', () => {
      expect(isInstanceDeviceLinked({
        connection_status: 'disconnected',
        partner_instance_state: 'notAuthorized',
        device_linked_at: null,
        is_active: true,
      })).toBe(false);

      expect(isInstanceDeviceLinked({
        connection_status: 'unpaired',
        partner_instance_state: null,
        device_linked_at: null,
        is_active: true,
      })).toBe(false);
    });

    it('returns false when instance is inactive', () => {
      expect(isInstanceDeviceLinked({
        connection_status: 'connected',
        partner_instance_state: 'authorized',
        device_linked_at: '2026-11-24T10:00:00Z',
        is_active: false,
      })).toBe(false);
    });

    it('returns false when config is null or undefined', () => {
      expect(isInstanceDeviceLinked(null)).toBe(false);
      expect(isInstanceDeviceLinked(undefined)).toBe(false);
    });
  });

  describe('isBookingCreatedAfterLink', () => {
    const linkTime = '2026-11-24T12:00:00.000Z';

    it('returns true when booking is created after device was linked', () => {
      const bookingAfter = '2026-11-24T12:05:00.000Z';
      expect(isBookingCreatedAfterLink(bookingAfter, linkTime)).toBe(true);
    });

    it('returns true when booking is created at the exact same time as link', () => {
      expect(isBookingCreatedAfterLink(linkTime, linkTime)).toBe(true);
    });

    it('returns false when booking was created before device was linked (stale historical booking)', () => {
      const bookingDaysBefore = '2026-11-22T09:00:00.000Z';
      expect(isBookingCreatedAfterLink(bookingDaysBefore, linkTime)).toBe(false);

      const bookingSecondsBefore = '2026-11-24T11:59:59.000Z';
      expect(isBookingCreatedAfterLink(bookingSecondsBefore, linkTime)).toBe(false);
    });

    it('returns false when either timestamp is missing or invalid', () => {
      expect(isBookingCreatedAfterLink(null, linkTime)).toBe(false);
      expect(isBookingCreatedAfterLink(undefined, linkTime)).toBe(false);
      expect(isBookingCreatedAfterLink('2026-11-24T12:05:00.000Z', null)).toBe(false);
      expect(isBookingCreatedAfterLink('invalid-date', linkTime)).toBe(false);
    });
  });
});