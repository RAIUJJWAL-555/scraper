/**
 * Centralized Typed API Client for JobSpy Scraper Backend
 */

export type ScrapeStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'partially_completed'
  | 'failed'
  | 'stopping'
  | 'stopped';

export interface HealthResponse {
  status: string;
  scraper_available: boolean;
  version: string;
  supported_modules: string[];
  supported_countries: string[];
  active_scrapes: number;
  queued_scrapes: number;
}

export interface ScrapeCreatePayload {
  categories: string[];
  location: string;
  jobs_per_category?: number;
  hours_old?: number;
  sites?: string[];
  max_searches_per_platform?: number;
  include_job_link?: boolean;
  sap_title_only?: boolean;
}

export interface ScrapeCreateResponse {
  scrape_id: string;
  status: ScrapeStatus;
  message: string;
  created_at: string;
}

export interface ScrapeResponse {
  scrape_id: string;
  status: ScrapeStatus;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  categories: string[];
  location: string;
  jobs_per_category: number;
  total_jobs: number;
  module_counts: Record<string, number>;
  error: string | null;
  warnings: string[];
  output_file: string | null;
  progress_info: string | null;
}

export interface ScrapeStopResponse {
  scrape_id: string;
  status: ScrapeStatus;
  message: string;
}

export interface ScrapeLogsResponse {
  scrape_id: string;
  status: ScrapeStatus;
  total_logs: number;
  logs: string[];
}

export interface JobRecordItem {
  id?: string | number;
  job_title?: string;
  company_name?: string;
  company_location?: string;
  city?: string;
  skills?: string;
  salary?: string;
  vacancy?: string | number;
  availabilty?: string;
  exp?: string;
  education?: string;
  added_on?: string;
  module?: string;
  j_discriptin?: string;
  r_discriptin?: string;
  job_link?: string;
  email?: string;
  [key: string]: unknown;
}

export interface JobListResponse {
  scrape_id: string;
  status: ScrapeStatus;
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  columns: string[];
  jobs: JobRecordItem[];
}

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, message: string, detail?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail || message;
  }
}

const BASE_URL = (import.meta.env.VITE_SCRAPER_API_URL || 'http://localhost:8000').replace(/\/+$/, '');

async function request<T>(path: string, options: RequestInit = {}, timeoutMs = 15000): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });

    clearTimeout(id);

    if (!res.ok) {
      let detail = `Request failed with status ${res.status}`;
      try {
        const errJson = await res.json();
        if (typeof errJson.detail === 'string') {
          detail = errJson.detail;
        } else if (Array.isArray(errJson.detail)) {
          detail = errJson.detail.map((e: { msg?: string }) => e.msg || JSON.stringify(e)).join(', ');
        }
      } catch {
        // use fallback detail
      }
      throw new ApiError(res.status, detail, detail);
    }

    return (await res.json()) as T;
  } catch (err: unknown) {
    clearTimeout(id);
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof Error) {
      if (err.name === 'AbortError') {
        throw new ApiError(408, 'Request timed out. Please check your backend connection.', 'Timeout');
      }
      throw new ApiError(0, `Network error: ${err.message}`, err.message);
    }
    throw new ApiError(0, 'An unexpected error occurred.');
  }
}

export const api = {
  getBaseUrl(): string {
    return BASE_URL;
  },

  async getHealth(): Promise<HealthResponse> {
    return request<HealthResponse>('/health');
  },

  async createScrape(payload: ScrapeCreatePayload): Promise<ScrapeCreateResponse> {
    return request<ScrapeCreateResponse>('/api/scrapes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getScrape(scrapeId: string): Promise<ScrapeResponse> {
    return request<ScrapeResponse>(`/api/scrapes/${encodeURIComponent(scrapeId)}`);
  },

  async stopScrape(scrapeId: string): Promise<ScrapeStopResponse> {
    return request<ScrapeStopResponse>(`/api/scrapes/${encodeURIComponent(scrapeId)}/stop`, {
      method: 'POST',
    });
  },

  async getLogs(scrapeId: string, limit = 200): Promise<ScrapeLogsResponse> {
    return request<ScrapeLogsResponse>(
      `/api/scrapes/${encodeURIComponent(scrapeId)}/logs?limit=${encodeURIComponent(limit)}`
    );
  },

  async getJobs(
    scrapeId: string,
    params: { search?: string; module?: string; page?: number; page_size?: number } = {}
  ): Promise<JobListResponse> {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.module) query.set('module', params.module);
    if (params.page) query.set('page', String(params.page));
    if (params.page_size) query.set('page_size', String(params.page_size));

    const qs = query.toString();
    const endpoint = `/api/scrapes/${encodeURIComponent(scrapeId)}/jobs${qs ? `?${qs}` : ''}`;
    return request<JobListResponse>(endpoint);
  },

  async downloadExport(scrapeId: string, filename = `scrape_${scrapeId}.csv`): Promise<void> {
    const url = `${BASE_URL}/api/scrapes/${encodeURIComponent(scrapeId)}/export`;
    const res = await fetch(url);
    if (!res.ok) {
      let detail = `Failed to download CSV: status ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson.detail) detail = errJson.detail;
      } catch {
        // fallback
      }
      throw new ApiError(res.status, detail);
    }

    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  },
};
