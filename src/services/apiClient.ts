import Constants from 'expo-constants';
import { Platform } from 'react-native';
import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  saveAuthTokens,
} from '../security/secureStorage';

function normalizeBaseUrl(raw: string): string {
  return raw.replace(/\/+$/, '');
}

/**
 * DEMO-02 / BUG-003 FIX:
 * - If EXPO_PUBLIC_API_BASE_URL is explicitly configured (required for physical devices, UAT & prod), use it.
 * - In local dev ONLY (__DEV__), Android emulator reaches host machine via 10.0.2.2:4000; iOS sim uses localhost:4000.
 * - Release builds NEVER silently fall back to localhost or 10.0.2.2.
 */
export function getApiBaseUrl(): string {
  const configured = (
    (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ||
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    ''
  ).trim();
  if (configured) return normalizeBaseUrl(configured);
  if (__DEV__) {
    return Platform.OS === 'android'
      ? 'http://10.0.2.2:4000/api/v1'
      : 'http://localhost:4000/api/v1';
  }
  return '';
}

export function getApiOrigin(): string {
  return getApiBaseUrl().replace(/\/api\/v1$/, '');
}

export function resolveMediaUrl(relativeOrAbsolute: string | null | undefined): string | null {
  if (!relativeOrAbsolute) return null;
  if (/^https?:\/\//i.test(relativeOrAbsolute)) return relativeOrAbsolute;
  const origin = getApiOrigin();
  if (!origin) return null;
  return `${origin}${relativeOrAbsolute.startsWith('/') ? '' : '/'}${relativeOrAbsolute}`;
}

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
  const baseUrl = getApiBaseUrl();
  if (!refreshToken || !baseUrl) return null;

  const res = await fetch(`${baseUrl}/auth/refresh`, {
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
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new MobileApiError(503, 'CONFIG_ERROR', 'API base URL is not configured for this build.');
  }
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });

  if (
    res.status === 401 &&
    retryOn401 &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/refresh')
  ) {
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
