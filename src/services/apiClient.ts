import Constants from 'expo-constants';
import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  saveAuthTokens,
} from '../security/secureStorage';

const apiBaseUrl =
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ?? 'http://localhost:4000/api/v1';

export class MobileApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function tryRefresh(): Promise<string | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;

  const res = await fetch(`${apiBaseUrl}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) {
    await clearAuthTokens();
    return null;
  }
  const json = (await res.json()) as {
    data?: { accessToken?: string; refreshToken?: string };
  };
  if (json.data?.accessToken && json.data?.refreshToken) {
    await saveAuthTokens(json.data.accessToken, json.data.refreshToken);
    return json.data.accessToken;
  }
  return null;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  retryOn401 = true,
): Promise<T> {
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${apiBaseUrl}${path}`, { ...init, headers });

  if (res.status === 401 && retryOn401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/refresh')) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return apiFetch<T>(path, init, false);
    }
  }

  if (!res.ok) {
    let message = res.statusText || `API error ${res.status}`;
    let code = 'HTTP_ERROR';
    try {
      const errBody = (await res.json()) as { error?: { code?: string; message?: string } };
      if (errBody.error?.message) message = errBody.error.message;
      if (errBody.error?.code) code = errBody.error.code;
    } catch {
      // Non-JSON response
    }
    throw new MobileApiError(res.status, code, message);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
