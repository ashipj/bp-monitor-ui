import type {
  ApiError,
  CreateReadingResponse,
  FieldError,
  MedicineRangeResponse,
  MedicineTakenResponse,
  NewReadingRequest,
  PauseResponse,
  ReadingsRangeResponse,
  RegisterDeviceRequest,
  SetPauseRequest,
  SummaryResponse,
  TodayReadingsResponse,
} from './types';

/** Section 6.1: requests time out after 10 s and are treated as offline. */
export const REQUEST_TIMEOUT_MS = 10_000;

/** User-facing messages (section 6.4). */
export const MESSAGES = {
  setup: 'This app is not set up correctly. Please reinstall it.',
  server: 'Something went wrong. Please try again later.',
  entryOffline: 'Could not save. Please check your internet and try again later.',
  viewerOffline: 'Could not connect. Please check your internet.',
  notFound: 'Not found.',
} as const;

/**
 * Outcome of a call, mapped from sections 6.3 and 6.4:
 * - offline:     no response or timeout
 * - auth:        401 / 403 (API Gateway or FORBIDDEN_ROLE), or the app has no URL/key
 * - validation:  400 VALIDATION_FAILED (details per field)
 * - bad_request: 400 BAD_REQUEST
 * - not_found:   404 NOT_FOUND
 * - server:      500 INTERNAL or anything unexpected
 */
export type FailureKind = 'offline' | 'auth' | 'validation' | 'bad_request' | 'not_found' | 'server';

export type ApiFailure = {
  ok: false;
  status: number | null;
  kind: FailureKind;
  message: string;
  details: FieldError[];
  error?: ApiError;
};

export type ApiResult<T> = { ok: true; status: number; data: T } | ApiFailure;

export interface ApiClientOptions {
  apiUrl: string;
  appKey: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

function isApiError(body: unknown): body is ApiError {
  return (
    typeof body === 'object' &&
    body !== null &&
    typeof (body as ApiError).error === 'string' &&
    typeof (body as ApiError).message === 'string'
  );
}

function failure(kind: FailureKind, status: number | null, message: string, error?: ApiError): ApiFailure {
  return { ok: false, kind, status, message, details: error?.details ?? [], error };
}

/** Maps a non-2xx response to a failure. Exported for tests. */
export function mapErrorResponse(status: number, body: unknown): ApiFailure {
  const apiError = isApiError(body) ? body : undefined;
  if (status === 401 || status === 403) return failure('auth', status, MESSAGES.setup, apiError);
  if (status === 400) {
    if (apiError?.error === 'VALIDATION_FAILED') return failure('validation', status, apiError.message, apiError);
    return failure('bad_request', status, apiError?.message ?? MESSAGES.server, apiError);
  }
  if (status === 404) return failure('not_found', status, MESSAGES.notFound, apiError);
  return failure('server', status, MESSAGES.server, apiError);
}

export function createApiClient(opts: ApiClientOptions) {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const timeoutMs = opts.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const base = opts.apiUrl.replace(/\/+$/, '');

  async function request<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
    if (!base || !opts.appKey) return failure('auth', null, MESSAGES.setup);

    const headers: Record<string, string> = { 'x-app-key': opts.appKey, Accept: 'application/json' };
    let payload: string | undefined;
    if (body !== undefined) {
      // Requests without a body send no Content-Type (section 6.1).
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetchImpl(base + path, { method, headers, body: payload, signal: controller.signal });
    } catch {
      return failure('offline', null, MESSAGES.entryOffline);
    } finally {
      clearTimeout(timer);
    }

    let parsed: unknown;
    if (res.status !== 204) {
      try {
        const text = await res.text();
        parsed = text ? JSON.parse(text) : undefined;
      } catch {
        parsed = undefined;
      }
    }

    if (res.status >= 200 && res.status < 300) return { ok: true, status: res.status, data: parsed as T };
    return mapErrorResponse(res.status, parsed);
  }

  const range = (from: string, to: string) => `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;

  return {
    /** R1 POST /readings (entry) */
    createReading: (body: NewReadingRequest) => request<CreateReadingResponse>('POST', '/readings', body),
    /** R2 GET /readings/today (entry) */
    getTodayReadings: () => request<TodayReadingsResponse>('GET', '/readings/today'),
    /** R3 DELETE /readings/{id} (entry) */
    deleteReading: (id: string) => request<void>('DELETE', `/readings/${encodeURIComponent(id)}`),
    /** R4 POST /medicine/taken (entry), no body */
    confirmMedicineTaken: () => request<MedicineTakenResponse>('POST', '/medicine/taken'),
    /** R5 GET /pause (entry) */
    getPause: () => request<PauseResponse>('GET', '/pause'),
    /** R6 PUT /pause (entry) */
    setPause: (body: SetPauseRequest) => request<PauseResponse>('PUT', '/pause', body),
    /** R7 DELETE /pause (entry) */
    endPause: () => request<void>('DELETE', '/pause'),
    /** R8 GET /summary (viewer) */
    getSummary: () => request<SummaryResponse>('GET', '/summary'),
    /** R9 GET /readings?from&to (viewer) */
    getReadings: (from: string, to: string) => request<ReadingsRangeResponse>('GET', `/readings${range(from, to)}`),
    /** R10 GET /medicine?from&to (viewer) */
    getMedicine: (from: string, to: string) => request<MedicineRangeResponse>('GET', `/medicine${range(from, to)}`),
    /** R11 PUT /device (viewer) */
    registerDevice: (body: RegisterDeviceRequest) => request<void>('PUT', '/device', body),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
