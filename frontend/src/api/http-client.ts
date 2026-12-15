import type { ProblemDetailsDto } from './generated/models';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const TOKEN_STORAGE_KEY = 'tajamarconnect.auth.token';

export interface ApiClientResponse<TData> {
  data: TData;
  status: number;
  headers: Headers;
}

export class ApiError extends Error {
  readonly status: number;
  readonly problem?: ProblemDetailsDto;

  constructor(message: string, status: number, problem?: ProblemDetailsDto) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }
}

export const getAuthToken = (): string | null => localStorage.getItem(TOKEN_STORAGE_KEY);

export const setAuthToken = (token: string): void => {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
};

export const clearAuthToken = (): void => {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
};

const parseBody = async (response: Response): Promise<unknown> => {
  const raw = await response.text();
  if (raw.length === 0) return undefined;

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return raw;

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
};

const isProblemDetails = (value: unknown): value is ProblemDetailsDto => {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as { title?: unknown; status?: unknown };
  return typeof candidate.title === 'string' && typeof candidate.status === 'number';
};

export const customFetch = async <TResponse>(
  url: string,
  options?: RequestInit,
): Promise<TResponse> => {
  const targetUrl = url.startsWith('http') ? url : `${API_BASE_URL}${url}`;
  const headers = new Headers(options?.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');

  const token = getAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(targetUrl, { ...options, headers });
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'No se pudo conectar con el servidor.';
    throw new ApiError(detail, 0);
  }

  const data = await parseBody(response);
  if (!response.ok) {
    const problem = isProblemDetails(data) ? data : undefined;
    const message = problem?.detail ?? problem?.title ?? `Error ${response.status} en la petición.`;
    throw new ApiError(message, response.status, problem);
  }

  return {
    data,
    status: response.status,
    headers: response.headers,
  } as TResponse;
};
