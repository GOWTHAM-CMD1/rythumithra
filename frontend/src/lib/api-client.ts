import type { ApiErrorResponse, ApiSuccessResponse, AuthUserDto } from '@rythumithra/types';

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1';

let accessTokenMemory: string | null = null;

export function setAccessToken(token: string | null) {
  accessTokenMemory = token;
}

export function getAccessToken(): string | null {
  return accessTokenMemory;
}

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Array<{ field?: string; issue: string }>,
  ) {
    super(message);
  }
}

async function tryRefreshToken(): Promise<AuthUserDto | null> {
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as ApiSuccessResponse<{
      accessToken: string;
      user: AuthUserDto;
    }>;
    setAccessToken(json.data.accessToken);
    return json.data.user;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessTokenMemory && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessTokenMemory}`);
  }

  let response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && !options.skipAuthRefresh) {
    const refreshedUser = await tryRefreshToken();
    if (refreshedUser && accessTokenMemory) {
      headers.set('Authorization', `Bearer ${accessTokenMemory}`);
      response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
        credentials: 'include',
      });
    }
  }

  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as ApiSuccessResponse<T> | ApiErrorResponse) : null;

  if (!response.ok || !parsed || !parsed.success) {
    const errPayload = parsed && !parsed.success ? parsed.error : undefined;
    throw new ApiClientError(
      response.status,
      errPayload?.code ?? 'API_ERROR',
      errPayload?.message ?? `Request failed (${response.status})`,
      errPayload?.details,
    );
  }

  return parsed.data;
}

export { tryRefreshToken };
