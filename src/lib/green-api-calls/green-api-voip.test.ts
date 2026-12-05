import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GreenApiVoipClient } from './green-api-voip-client';
import { RingingSynthesizer } from './ringing-synthesizer';

describe('GreenApiVoipClient', () => {
  const config = {
    idInstance: '710712345',
    apiTokenInstance: 'fake-token-12345',
    apiUrl: 'https://7103.api.greenapi.com',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('normalizes target phone number and dials via REST callsDial', async () => {
    const client = new GreenApiVoipClient(config);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ idCall: 'call-123' }),
    });
    global.fetch = fetchMock;

    const res = await client.dial('9876543210');
    expect(res).toEqual({ idCall: 'call-123' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://7103.api.greenapi.com/waInstance710712345/callsDial/fake-token-12345',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ chatId: '9876543210@c.us' }),
      })
    );
  });

  it('calls callsAccept endpoint on accept', async () => {
    const client = new GreenApiVoipClient(config);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    global.fetch = fetchMock;

    await client.accept();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://7103.api.greenapi.com/waInstance710712345/callsAccept/fake-token-12345',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('calls callsReject endpoint on reject', async () => {
    const client = new GreenApiVoipClient(config);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    global.fetch = fetchMock;

    await client.reject();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://7103.api.greenapi.com/waInstance710712345/callsReject/fake-token-12345',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('calls callsHangUp endpoint on hangUp', async () => {
    const client = new GreenApiVoipClient(config);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    global.fetch = fetchMock;

    await client.hangUp();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://7103.api.greenapi.com/waInstance710712345/callsHangUp/fake-token-12345',
      expect.objectContaining({ method: 'POST' })
    );
  });
});

describe('RingingSynthesizer', () => {
  it('instantiates and stops safely', () => {
    const synth = new RingingSynthesizer();
    expect(synth).toBeDefined();
    expect(() => synth.stop()).not.toThrow();
  });
});

