import {API_BASE_URL} from '../constants';
// Direct import (not '../store'): the store index also loads the subscription
// store, which imports this client, and the cycle would leave it undefined.
import {useAuthStore} from '../store/authStore';

interface ApiResponse<T> {
  data: T;
}

interface RequestConfig {
  headers?: Record<string, string>;
  // Opt a single call out of the DNS/connect retry below. Nothing sets this
  // today; it exists so a future non-idempotent call can refuse the retry
  // without having to unpick the wrapper.
  noRetry?: boolean;
}

// How many EXTRA attempts a connect-level failure gets, and how long to wait
// before each. Two retries at 0.5s/1.5s costs at most ~2s on a genuinely dead
// link, which is well inside the patience of someone tapping "Create Account".
const CONNECT_RETRY_DELAYS_MS = [500, 1500];

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * True when the request demonstrably never reached the server.
 *
 * On a marginal link the DNS query is a single small UDP packet with a ~1-5s
 * timeout; when it is dropped Android has no "timed out" error to raise and
 * throws `UnknownHostException` instead, which `fetch` surfaces as a plain
 * `TypeError: Network request failed`. That is indistinguishable from a real
 * DNS misconfiguration in the UI, so the user reads a lost packet as
 * "registration is broken".
 *
 * Retrying is safe even for POST precisely because name resolution failed:
 * no connection was opened, so no bytes reached the backend and nothing can
 * have been half-applied. An HTTP error or a timeout is NOT retried here —
 * those mean the request did arrive, or may have.
 */
const isConnectFailure = (error: any): boolean => {
  if (error?.name === 'AbortError') {
    return false;
  }
  const message = String(error?.message ?? '').toLowerCase();
  return (
    message.includes('network request failed') || // RN/Android, incl. DNS
    message.includes('unable to resolve host') || // Android UnknownHostException
    message.includes('could not be found') || // iOS: hostname not found
    message.includes('appears to be offline') // iOS: no route
  );
};

/**
 * Sign out on the next tick rather than inside the failing request: the
 * caller's own error handling (and any open keyboard or form) finishes first,
 * and only then does the app return to the login screen.
 */
const signOutSoon = () => setTimeout(() => useAuthStore.getState().logout(), 0);

/** Error thrown for any non-2xx response, carrying the HTTP status. */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** The backend answers 402 "premium_required" for Premium-only features. */
export const isPremiumRequired = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 402;

/** The backend answers 429 when the account's daily AI limit is used up. */
export const isAIQuotaExceeded = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 429;

class ApiClient {
  private baseURL: string;
  private timeout: number;

  // 90s default: Render's free tier can cold-start in 50s+ on its own, and
  // AI insight/recommendation calls (via Hugging Face Inference Providers)
  // typically take 16-22s once warm — stacked worst-case needs real headroom
  // beyond the old 30s, which was cutting it close even before this.
  constructor(baseURL: string, timeout: number = 90000) {
    this.baseURL = baseURL;
    this.timeout = timeout;
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = useAuthStore.getState().token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }

  private async request<T>(
    method: string,
    url: string,
    data?: unknown,
    config?: RequestConfig
  ): Promise<ApiResponse<T>> {
    const maxRetries = config?.noRetry ? 0 : CONNECT_RETRY_DELAYS_MS.length;

    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, data, config);
      } catch (error: any) {
        if (attempt < maxRetries && isConnectFailure(error)) {
          await sleep(CONNECT_RETRY_DELAYS_MS[attempt]);
          continue;
        }
        // Out of retries. Replace the raw UnknownHostException with something
        // a reader can act on, but keep every other error verbatim — those
        // already carry the backend's own message.
        if (isConnectFailure(error)) {
          throw new Error(
            "Couldn't reach the server. Check your internet connection and try again.",
          );
        }
        throw error;
      }
    }
  }

  private async attempt<T>(
    method: string,
    url: string,
    data?: unknown,
    config?: RequestConfig
  ): Promise<ApiResponse<T>> {
    // A fresh controller per attempt: an AbortController that has already
    // fired stays aborted, so reusing one would kill every retry instantly.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);
    const sentToken = !!useAuthStore.getState().token;

    try {
      const response = await fetch(`${this.baseURL}${url}`, {
        method,
        headers: {
          ...this.getHeaders(),
          ...config?.headers,
        },
        body: data ? JSON.stringify(data) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        const detail = errorBody?.detail;

        if (response.status === 401) {
          // With a token, 401 means the session itself is no longer valid
          // (expired, or the account was deleted): sign out. Without one it is
          // a failed sign-in, and the server's message says why ("Incorrect
          // password", "No account found ..."). A wrong password on a
          // signed-in action is a 400, so it never lands here.
          if (sentToken) {
            signOutSoon();
            throw new ApiError('Your session has expired. Please sign in again.', 401);
          }
          throw new ApiError(
            typeof detail === 'string' ? detail : 'Incorrect email or password.',
            401,
          );
        }

        // An admin deactivated this account while it was signed in: sign out.
        // Matches ACCOUNT_DEACTIVATED in backend/app/services/auth_service.py.
        if (response.status === 403 && detail === 'account_deactivated') {
          signOutSoon();
          throw new ApiError(
            'This account has been deactivated. Please contact the QoLocate team.',
            403,
          );
        }

        // FastAPI's own reply when a protected endpoint gets no token at all.
        if (response.status === 403 && detail === 'Not authenticated') {
          throw new ApiError('Please sign in to continue.', 403);
        }

        // FastAPI returns a plain string for HTTPException, but an array of
        // {loc, msg, type} objects for a 422. Stringifying that array put raw
        // JSON in front of the user, so pull the messages out instead.
        let message: string;
        if (typeof detail === 'string') {
          message = detail;
        } else if (Array.isArray(detail)) {
          message =
            detail
              .map((d: any) =>
                // Pydantic prefixes custom validator messages with
                // "Value error, " — useful in logs, noise on a phone.
                String(d?.msg ?? '').replace(/^Value error,\s*/, ''),
              )
              .filter(Boolean)
              .join(' ') || `Request failed (${response.status})`;
        } else if (detail && typeof detail === 'object') {
          message = JSON.stringify(detail);
        } else {
          message = `Request failed (${response.status})`;
        }
        if (response.status === 402) {
          message = 'This feature is part of QoLocate Premium.';
        }
        // A 500 carries a raw exception text that means nothing on a phone.
        // (502/503 details are written for users, e.g. payment errors.)
        if (response.status === 500) {
          message = 'Something went wrong on our side. Please try again in a moment.';
        }
        throw new ApiError(message, response.status);
      }

      const json = await response.json();
      return {data: json};
    } catch (error: any) {
      clearTimeout(timeoutId);
      if (error?.name === 'AbortError') {
        throw new Error(
          'The server is taking too long to respond. Please check your connection and try again.',
        );
      }
      throw error;
    }
  }

  async get<T>(url: string, config?: RequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>('GET', url, undefined, config);
  }

  async post<T>(url: string, data?: unknown, config?: RequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>('POST', url, data, config);
  }

  async put<T>(url: string, data?: unknown, config?: RequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>('PUT', url, data, config);
  }

  async delete<T>(url: string, config?: RequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>('DELETE', url, undefined, config);
  }
}

const api = new ApiClient(API_BASE_URL);

export default api;
