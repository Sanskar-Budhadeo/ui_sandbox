import { vi } from 'vitest';

function chainable(): any {
  const result = Promise.resolve({ data: [], error: null, count: 0 });
  const handler: any = {
    get(_t: any, prop: string) {
      if (prop === 'then') return result.then.bind(result);
      if (prop === 'catch') return result.catch.bind(result);
      if (prop === 'finally') return result.finally.bind(result);
      return () => proxy;
    },
  };
  const proxy: any = new Proxy(() => proxy, handler);
  return proxy;
}

export const mockSupabase = {
  from: vi.fn(() => chainable()),
  rpc: vi.fn(() => Promise.resolve({ data: null, error: null })),
  auth: {
    getUser: vi.fn(() => Promise.resolve({ data: { user: { id: 'u1', email: 't@test.com' } }, error: null })),
    getSession: vi.fn(() => Promise.resolve({ data: { session: null }, error: null })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    signOut: vi.fn(() => Promise.resolve({ error: null })),
    signInWithPassword: vi.fn(() => Promise.resolve({ data: {}, error: null })),
  },
  channel: vi.fn(() => ({ on: () => ({ subscribe: () => ({ unsubscribe: vi.fn() }) }), subscribe: vi.fn(), unsubscribe: vi.fn() })),
  removeChannel: vi.fn(),
  storage: { from: vi.fn(() => ({ upload: vi.fn(), download: vi.fn(), getPublicUrl: () => ({ data: { publicUrl: '' } }) })) },
  functions: { invoke: vi.fn(() => Promise.resolve({ data: null, error: null })) },
};
