import type { UserRole } from '@bluehub/shared';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let activeRefreshPromise: Promise<boolean> | null = null;

async function attemptSessionRefresh(): Promise<boolean> {
  if (!activeRefreshPromise) {
    activeRefreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        activeRefreshPromise = null;
      });
  }
  return activeRefreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<T> {
  const { skipAuthRefresh = false, headers, body, ...rest } = options;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const mergedHeaders: HeadersInit = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(headers ?? {}),
  };

  const execute = async (): Promise<Response> => {
    try {
      return await fetch(`${API_BASE_URL}${path}`, {
        ...rest,
        body,
        headers: mergedHeaders,
        credentials: 'include',
      });
    } catch {
      throw new ApiError(
        503,
        'Cannot reach the BlueHub API server. Please ensure apps/api is running on port 4000.',
      );
    }
  };

  let response = await execute();

  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/register') &&
    !path.startsWith('/auth/refresh')
  ) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      response = await execute();
    }
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    let fieldErrors: Record<string, string> | undefined;

    try {
      const errorJson = (await response.json()) as {
        message?: string | string[];
        errors?: Record<string, string>;
      };
      if (Array.isArray(errorJson.message)) {
        message = errorJson.message.join('. ');
      } else if (typeof errorJson.message === 'string') {
        message = errorJson.message;
      }
      if (errorJson.errors && typeof errorJson.errors === 'object') {
        fieldErrors = errorJson.errors;
      }
    } catch {
      // Ignore JSON parse error for non-JSON error responses
    }

    throw new ApiError(response.status, message, fieldErrors);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export interface SessionUser {
  id: string;
  email: string;
  role: UserRole;
  status: string;
  onboardingCompleted: boolean;
  createdAt: string;
  profile: {
    fullName: string;
    phone: string | null;
    county: string | null;
    town: string | null;
    bio: string | null;
  } | null;
}

export interface SessionSummaryResponse {
  user: SessionUser;
  businesses: Array<{
    id: string;
    name: string;
    slug: string;
    memberRole: string;
  }>;
  hasInvestorProfile: boolean;
}

