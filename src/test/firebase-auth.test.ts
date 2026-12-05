import { describe, it, expect } from 'vitest';
import { isFirebaseConfigured, firebaseConfig, vapidKey } from '@/lib/firebase';

describe('Firebase Authentication & Push Configuration', () => {
  it('exposes empty config in offline sandbox mode', () => {
    expect(firebaseConfig).toBeDefined();
    expect(firebaseConfig.apiKey).toBe('');
    expect(vapidKey).toBe('');
    expect(isFirebaseConfigured).toBe(false);
  });
});
