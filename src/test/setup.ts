import '@testing-library/jest-dom';
import { vi } from 'vitest';

if (typeof window !== 'undefined') Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});

class IO {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
}
(globalThis as any).IntersectionObserver = IO;
(globalThis as any).ResizeObserver = IO;

if (!(globalThis as any).crypto) (globalThis as any).crypto = {} as any;
if (!(globalThis as any).crypto.randomUUID) {
  (globalThis as any).crypto.randomUUID = () => 'test-' + Math.random().toString(36).slice(2);
}

if (typeof HTMLCanvasElement !== 'undefined') (HTMLCanvasElement.prototype as any).getContext = vi.fn(() => null);
if (typeof HTMLMediaElement !== 'undefined') {
  (HTMLMediaElement.prototype as any).play = vi.fn(() => Promise.resolve());
  (HTMLMediaElement.prototype as any).pause = vi.fn();
}
