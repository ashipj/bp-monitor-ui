import { createApiClient, MESSAGES } from '../client';

type Call = { url: string; init: RequestInit };

function mockFetch(status: number, body?: unknown) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return {
      status,
      text: async () => (body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body)),
    } as Response;
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

const make = (status: number, body?: unknown) => {
  const m = mockFetch(status, body);
  return { ...m, api: createApiClient({ apiUrl: 'https://x.example.com/', appKey: 'k', fetchImpl: m.fetchImpl }) };
};

describe('API client requests', () => {
  it('R1 sends x-app-key, JSON body and Content-Type', async () => {
    const { api, calls } = make(201, { reading: { id: '1' } });
    const res = await api.createReading({ systolic: 120, diastolic: 80, pulse: null, takenAt: '2026-11-30T08:00:00+05:30' });
    expect(res.ok).toBe(true);
    expect(calls[0].url).toBe('https://x.example.com/readings');
    expect(calls[0].init.method).toBe('POST');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers['x-app-key']).toBe('k');
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('requests without a body send no Content-Type (R4)', async () => {
    const { api, calls } = make(200, { date: '2026-11-30', confirmedAt: 'x', alreadyConfirmed: true });
    await api.confirmMedicineTaken();
    expect(calls[0].url).toBe('https://x.example.com/medicine/taken');
    expect((calls[0].init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
    expect(calls[0].init.body).toBeUndefined();
  });

  it.each([
    ['getTodayReadings', [], 'GET', '/readings/today'],
    ['deleteReading', ['abc'], 'DELETE', '/readings/abc'],
    ['getPause', [], 'GET', '/pause'],
    ['setPause', [{ endDate: '2026-12-05' }], 'PUT', '/pause'],
    ['endPause', [], 'DELETE', '/pause'],
    ['getSummary', [], 'GET', '/summary'],
    ['getReadings', ['2026-11-24', '2026-11-30'], 'GET', '/readings?from=2026-11-24&to=2026-11-30'],
    ['getMedicine', ['2026-11-24', '2026-11-30'], 'GET', '/medicine?from=2026-11-24&to=2026-11-30'],
    ['registerDevice', [{ fcmToken: 't' }], 'PUT', '/device'],
  ] as const)('%s -> %s %s', async (fn, args, method, path) => {
    const { api, calls } = make(200, {});
    await (api[fn] as (...a: unknown[]) => Promise<unknown>)(...args);
    expect(calls[0].init.method).toBe(method);
    expect(calls[0].url).toBe(`https://x.example.com${path}`);
  });

  it('204 has no body', async () => {
    const { api } = make(204);
    expect(await api.deleteReading('abc')).toEqual({ ok: true, status: 204, data: undefined });
  });
});

describe('API client status mapping (sections 6.3, 6.4)', () => {
  it('401 from API Gateway -> setup message', async () => {
    const res = await make(401, { message: 'Unauthorized' }).api.getSummary();
    expect(res).toMatchObject({ ok: false, kind: 'auth', message: MESSAGES.setup });
  });

  it('403 Forbidden and 403 FORBIDDEN_ROLE -> setup message', async () => {
    expect(await make(403, { message: 'Forbidden' }).api.getSummary()).toMatchObject({ kind: 'auth', message: MESSAGES.setup });
    expect(await make(403, { error: 'FORBIDDEN_ROLE', message: 'x' }).api.getSummary()).toMatchObject({
      kind: 'auth',
      message: MESSAGES.setup,
    });
  });

  it('400 VALIDATION_FAILED keeps the field details', async () => {
    const details = [{ field: 'systolic', code: 'out_of_range', message: 'The upper number (systolic) must be between 90 and 250.' }];
    const res = await make(400, { error: 'VALIDATION_FAILED', message: 'Invalid', details }).api.createReading({
      systolic: 1,
      diastolic: 1,
      takenAt: 'x',
    });
    expect(res).toMatchObject({ ok: false, kind: 'validation', details });
  });

  it('400 BAD_REQUEST', async () => {
    const details = [{ field: 'from', code: 'from_after_to', message: 'm' }];
    const res = await make(400, { error: 'BAD_REQUEST', message: 'Bad', details }).api.getReadings('2026-12-01', '2026-11-01');
    expect(res).toMatchObject({ kind: 'bad_request', details });
  });

  it('404 NOT_FOUND', async () => {
    expect(await make(404, { error: 'NOT_FOUND', message: 'nf' }).api.deleteReading('x')).toMatchObject({ kind: 'not_found' });
  });

  it('500 INTERNAL and unknown statuses -> server message', async () => {
    expect(await make(500, { error: 'INTERNAL', message: 'x' }).api.getSummary()).toMatchObject({
      kind: 'server',
      message: MESSAGES.server,
    });
    expect(await make(502, 'not json').api.getSummary()).toMatchObject({ kind: 'server' });
  });

  it('network failure -> offline', async () => {
    const fetchImpl = (async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    const res = await createApiClient({ apiUrl: 'https://x', appKey: 'k', fetchImpl }).getSummary();
    expect(res).toMatchObject({ ok: false, kind: 'offline', status: null });
  });

  it('timeout after 10 s -> offline', async () => {
    jest.useFakeTimers();
    const fetchImpl = ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      })) as unknown as typeof fetch;
    const p = createApiClient({ apiUrl: 'https://x', appKey: 'k', fetchImpl }).getSummary();
    jest.advanceTimersByTime(10_000);
    expect(await p).toMatchObject({ kind: 'offline' });
    jest.useRealTimers();
  });

  it('missing config -> setup message without calling the network', async () => {
    const { fetchImpl, calls } = mockFetch(200, {});
    const res = await createApiClient({ apiUrl: '', appKey: '', fetchImpl }).getSummary();
    expect(res).toMatchObject({ kind: 'auth', message: MESSAGES.setup });
    expect(calls).toHaveLength(0);
  });
});
