/**
 * Carevia frontend API client (Phase 1 foundation).
 * All backend calls go through here; keep it the single entry point.
 */

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { next?: Record<string, unknown> },
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
    // Cross-origin API on localhost: send cookies (refresh token) —
    // same-site fetches keep SameSite=Lax cookies working.
    credentials: init?.credentials ?? "include",
    ...("next" in (init ?? {}) ? { next: init!.next } : {}),
  });

  if (!res.ok) {
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      body = await res.text().catch(() => undefined);
    }
    throw new ApiError(res.status, `API ${res.status} on ${path}`, body);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Health probe used by the foundation status page (Terminus response shape). */
export async function getApiHealth(): Promise<{
  status: string;
  info?: { database?: { status: string } };
}> {
  const res = await fetch(`${API_BASE_URL}/health`, { cache: "no-store" });
  if (!res.ok) throw new ApiError(res.status, `Health check failed`);
  return res.json();
}