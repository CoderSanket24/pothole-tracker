import { clearAuthSession, getAuthToken } from '../lib/auth';
import { getClientId } from '../lib/clientId';
import type {
  AuthUserResponse,
  CreateReportRequest,
  DetectionPreviewResponse,
  HealthSnapshot,
  LoginResponse,
  NearbyReportDto,
  PagedResponse,
  ProblemDetailPayload,
  ReportDetailResponse,
  ReportStatus,
  ReportSummaryResponse,
  ReverseGeocodeResponse,
  SeverityLevel,
  StatsResponse,
  UpdateReportStatusRequest,
  UpvoteResponse,
} from '../types/api';

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
export const API_BASE_URL = RAW_BASE;

export class ApiClientError extends Error {
  readonly status: number;
  readonly title: string;
  readonly correlationId?: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(
    status: number,
    title: string,
    detail: string,
    correlationId?: string,
    fieldErrors?: Record<string, string>,
  ) {
    super(detail);
    this.name = 'ApiClientError';
    this.status = status;
    this.title = title;
    this.correlationId = correlationId;
    this.fieldErrors = fieldErrors;
  }
}

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

function buildUrl(path: string, params?: Record<string, string | number | undefined | null>): string {
  const full = `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
  if (!params) return full;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `${full}?${qs}` : full;
}

async function parseError(res: Response): Promise<ApiClientError> {
  const corrHeader = res.headers.get('X-Correlation-ID') ?? undefined;
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('json')) {
    try {
      const payload = (await res.json()) as ProblemDetailPayload;
      return new ApiClientError(
        res.status,
        payload.title || `HTTP ${res.status}`,
        payload.detail || 'The server rejected the request.',
        payload.correlationId || corrHeader,
        payload.errors,
      );
    } catch {
      // Fallback below
    }
  }
  return new ApiClientError(
    res.status,
    `HTTP ${res.status}`,
    res.statusText || 'Unexpected server error.',
    corrHeader,
  );
}

async function requestJson<T>(
  path: string,
  options?: RequestInit,
  params?: Record<string, string | number | undefined | null>,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(buildUrl(path, params), options);
  } catch {
    throw new ApiClientError(
      0,
      'Network Error',
      'Could not reach the backend API. Make sure Spring Boot is running on port 8080.',
    );
  }
  if (!res.ok) {
    throw await parseError(res);
  }
  return (await res.json()) as T;
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getAuthToken();
  const headers: Record<string, string> = { ...extra };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function requestVoid(path: string, options?: RequestInit): Promise<void> {
  let res: Response;
  try {
    res = await fetch(buildUrl(path), options);
  } catch {
    throw new ApiClientError(
      0,
      'Network Error',
      'Could not reach the backend API. Make sure Spring Boot is running on port 8080.',
    );
  }
  if (!res.ok) {
    if (res.status === 401) {
      clearAuthSession();
    }
    throw await parseError(res);
  }
}

export interface ReportFilterParams {
  status?: ReportStatus | '';
  severity?: SeverityLevel | '';
  area?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  sort?: string;
  page?: number;
  size?: number;
}

export const api = {
  async checkHealth(): Promise<HealthSnapshot> {
    try {
      const res = await fetch(buildUrl('/actuator/health'), { cache: 'no-store' });
      const data = (await res.json()) as {
        status?: string;
        components?: {
          db?: { status?: string };
          mlService?: { status?: string; details?: { modelName?: string } };
        };
      };
      return {
        status: data.status === 'UP' ? 'UP' : 'DOWN',
        dbStatus: data.components?.db?.status ?? 'UNKNOWN',
        mlStatus: data.components?.mlService?.status ?? 'UNKNOWN',
        modelName: data.components?.mlService?.details?.modelName ?? null,
      };
    } catch {
      return {
        status: 'UNKNOWN',
        dbStatus: 'UNKNOWN',
        mlStatus: 'UNKNOWN',
        modelName: null,
      };
    }
  },

  detectPhoto(file: File, conf: number): Promise<DetectionPreviewResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return requestJson<DetectionPreviewResponse>(
      '/api/detect',
      { method: 'POST', body: formData },
      { conf: conf.toFixed(2) },
    );
  },

  createReport(payload: CreateReportRequest): Promise<ReportDetailResponse> {
    return requestJson<ReportDetailResponse>('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  listReports(filters: ReportFilterParams = {}): Promise<PagedResponse<ReportSummaryResponse>> {
    return requestJson<PagedResponse<ReportSummaryResponse>>('/api/reports', undefined, {
      status: filters.status || undefined,
      severity: filters.severity || undefined,
      area: filters.area || undefined,
      search: filters.search || undefined,
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
      sort: filters.sort || 'newest',
      page: filters.page ?? 0,
      size: filters.size ?? 12,
    });
  },

  getExportCsvUrl(filters: ReportFilterParams = {}): string {
    return buildUrl('/api/reports/export', {
      status: filters.status || undefined,
      severity: filters.severity || undefined,
      area: filters.area || undefined,
      search: filters.search || undefined,
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
      sort: filters.sort || 'newest',
    });
  },

  getReport(id: string): Promise<ReportDetailResponse> {
    return requestJson<ReportDetailResponse>(`/api/reports/${encodeURIComponent(id)}`);
  },

  getNearbyReports(lat: number, lon: number, radiusM = 25): Promise<NearbyReportDto[]> {
    return requestJson<NearbyReportDto[]>('/api/reports/nearby', undefined, {
      lat: lat.toFixed(6),
      lon: lon.toFixed(6),
      radiusM,
    });
  },

  upvoteReport(id: string): Promise<UpvoteResponse> {
    return requestJson<UpvoteResponse>(`/api/reports/${encodeURIComponent(id)}/upvote`, {
      method: 'POST',
      headers: { 'X-Client-Id': getClientId() },
    });
  },

  reverseGeocode(lat: number, lon: number): Promise<ReverseGeocodeResponse> {
    return requestJson<ReverseGeocodeResponse>('/api/geocode/reverse', undefined, {
      lat: lat.toFixed(6),
      lon: lon.toFixed(6),
    });
  },

  getStats(days = 30): Promise<StatsResponse> {
    return requestJson<StatsResponse>('/api/stats', undefined, { days });
  },

  login(username: string, password: string): Promise<LoginResponse> {
    return requestJson<LoginResponse>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
  },

  async getMe(): Promise<AuthUserResponse> {
    try {
      return await requestJson<AuthUserResponse>('/api/auth/me', {
        headers: authHeaders(),
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        clearAuthSession();
      }
      throw err;
    }
  },

  updateReportStatus(
    id: string,
    payload: UpdateReportStatusRequest,
  ): Promise<ReportDetailResponse> {
    return requestJson<ReportDetailResponse>(`/api/reports/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
  },

  uploadRepairPhoto(id: string, file: File): Promise<ReportDetailResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return requestJson<ReportDetailResponse>(
      `/api/reports/${encodeURIComponent(id)}/repair-photo`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: formData,
      },
    );
  },

  deleteReport(id: string): Promise<void> {
    return requestVoid(`/api/reports/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
  },
};
