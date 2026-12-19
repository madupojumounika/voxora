export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    correlation_id?: string;
    retryable?: boolean;
    severityTier?: number;
    helpResources?: string[];
  };
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  retryable: boolean;
  severityTier?: number;
  helpResources?: string[];

  constructor(status: number, payload: ApiErrorPayload['error']) {
    super(payload?.message || 'Request failed. Please try again.');
    this.status = status;
    this.code = payload?.code || 'INTERNAL_ERROR';
    this.retryable = Boolean(payload?.retryable);
    this.severityTier = payload?.severityTier;
    this.helpResources = payload?.helpResources;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('k12_token') : null;
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;

  const headers = new Headers(init.headers || {});
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as ApiErrorPayload & T;
  if (!res.ok) {
    if (!data?.error?.message && res.status >= 500) {
      throw new ApiClientError(res.status, {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Backend API is unreachable. Ensure the Express server is running on port 5000 and MongoDB is connected.',
        retryable: true,
      });
    }
    if (!data?.error?.message && res.status === 404) {
      throw new ApiClientError(res.status, {
        code: 'NOT_FOUND',
        message: `Endpoint not found (${path}). Ensure your local backend on port 5000 is running and NEXT_PUBLIC_API_ORIGIN in frontend/.env.local points to http://localhost:5000.`,
        retryable: false,
      });
    }
    throw new ApiClientError(res.status, data.error);
  }
  return data;
}

export async function apiDownloadFile(
  path: string,
  filename: string,
  errorMessage = 'Failed to download file.'
): Promise<void> {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('k12_token') : null;
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(path, { headers, credentials: 'include' });
  if (!res.ok) {
    throw new Error(errorMessage);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function apiDownloadCsv(path: string, filename: string): Promise<void> {
  return apiDownloadFile(path, filename, 'Failed to export audit logs.');
}

export async function apiFetchBlobUrl(path: string): Promise<string | null> {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('k12_token') : null;
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(path, { headers, credentials: 'include' });
  if (!res.ok) {
    return null;
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
