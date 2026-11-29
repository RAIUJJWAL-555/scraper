/**
 * Centralized Typed API Client for JobSpy Scraper Backend
 * In extension mode, routes all requests through the background service worker
 * via chrome.runtime.sendMessage to bypass Local Network Access / CORS restrictions.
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

export interface ApiCallOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

const BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_SCRAPER_API_URL ||
  'http://localhost:8000'
).replace(/\/+$/, '');

export function isExtensionEnvironment(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.runtime !== 'undefined' &&
    Boolean(chrome.runtime.id)
  );
}

/**
 * Universal API helper that delegates to chrome.runtime.sendMessage in the extension
 * and falls back to standard fetch in web / testing environments.
 */
export async function callApi<T>(endpoint: string, options: ApiCallOptions = {}): Promise<T> {
  const method = options.method || 'GET';
  const body = options.body;
  const headers = options.headers || {};
  const timeoutMs = options.timeoutMs || 15000;

  // 1. Chrome Extension Environment -> Message Background Service Worker
  if (isExtensionEnvironment()) {
    return new Promise<T>((resolve, reject) => {
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        reject(
          new ApiError(
            408,
            'Request timed out. Please check your backend connection on localhost:8000.',
            'Timeout'
          )
        );
      }, timeoutMs);

      chrome.runtime.sendMessage(
        {
          type: 'API_CALL',
          endpoint,
          method,
          body,
          headers,
        },
        (response) => {
          clearTimeout(timer);
          if (timedOut) return;

          if (chrome.runtime.lastError) {
            return reject(
              new ApiError(
                0,
                chrome.runtime.lastError.message ||
                  'Backend not running. Start the FastAPI server on localhost:8000.',
                chrome.runtime.lastError.message
              )
            );
          }

          if (!response || !response.ok) {
            const status = response?.status || 0;
            const errorMsg =
              response?.error ||
              'Backend not running. Start the FastAPI server on localhost:8000.';
            return reject(new ApiError(status, errorMsg, errorMsg));
          }

          resolve(response.data as T);
        }
      );
    });
  }

  // 2. Web / Testing Fallback -> Direct Fetch
  const url = `${BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const fetchHeaders: Record<string, string> = {
      ...headers,
    };

    let fetchBody: string | undefined = undefined;
    if (body !== undefined && body !== null) {
      if (typeof body === 'object') {
        fetchBody = JSON.stringify(body);
        if (!fetchHeaders['Content-Type']) {
          fetchHeaders['Content-Type'] = 'application/json';
        }
      } else {
        fetchBody = String(body);
      }
    }

    const res = await fetch(url, {
      method,
      signal: controller.signal,
      headers: fetchHeaders,
      body: fetchBody,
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
        // fallback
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
    return isExtensionEnvironment() ? 'http://localhost:8000' : BASE_URL;
  },

  async getHealth(): Promise<HealthResponse> {
    return callApi<HealthResponse>('/health');
  },

  async getModules(): Promise<string[]> {
    return callApi<string[]>('/api/modules');
  },

  async addCustomModule(
    name: string,
    keywords?: string[]
  ): Promise<{ name: string; modules: string[]; message: string }> {
    return callApi<{ name: string; modules: string[]; message: string }>('/api/modules', {
      method: 'POST',
      body: { name, keywords: keywords && keywords.length > 0 ? keywords : undefined },
    });
  },

  async addCustomLocation(
    name: string
  ): Promise<{ name: string; countries: string[]; locations?: string[]; message: string }> {
    return callApi<{ name: string; countries: string[]; locations?: string[]; message: string }>('/api/locations', {
      method: 'POST',
      body: { name },
    });
  },

  async getCities(): Promise<Record<string, string[]>> {
    return callApi<Record<string, string[]>>('/api/locations/cities');
  },

  async addCustomCity(
    country: string,
    city: string
  ): Promise<{ country: string; cities: string[]; added: string[]; message: string }> {
    return callApi<{ country: string; cities: string[]; added: string[]; message: string }>('/api/locations/cities', {
      method: 'POST',
      body: { country, city },
    });
  },

  async createScrape(payload: ScrapeCreatePayload): Promise<ScrapeCreateResponse> {
    return callApi<ScrapeCreateResponse>('/api/scrapes', {
      method: 'POST',
      body: payload,
    });
  },

  async getScrape(scrapeId: string): Promise<ScrapeResponse> {
    return callApi<ScrapeResponse>(`/api/scrapes/${encodeURIComponent(scrapeId)}`);
  },

  async stopScrape(scrapeId: string): Promise<ScrapeStopResponse> {
    return callApi<ScrapeStopResponse>(`/api/scrapes/${encodeURIComponent(scrapeId)}/stop`, {
      method: 'POST',
    });
  },

  async getLogs(scrapeId: string, limit = 200): Promise<ScrapeLogsResponse> {
    return callApi<ScrapeLogsResponse>(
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
    return callApi<JobListResponse>(endpoint);
  },

  async downloadExport(scrapeId: string, filename = `scrape_${scrapeId}.csv`): Promise<void> {
    // 1. Extension environment -> ArrayBuffer via Background Message
    if (isExtensionEnvironment()) {
      const response = await new Promise<{
        ok: boolean;
        status?: number;
        error?: string;
        bytes?: number[];
        contentType?: string;
      }>((resolve, reject) => {
        chrome.runtime.sendMessage(
          {
            type: 'API_CALL',
            endpoint: `/api/scrapes/${encodeURIComponent(scrapeId)}/export`,
            method: 'GET',
          },
          (res) => {
            if (chrome.runtime.lastError) {
              return reject(
                new ApiError(
                  0,
                  chrome.runtime.lastError.message || 'Failed to download export from background worker.'
                )
              );
            }
            resolve(res);
          }
        );
      });

      if (!response.ok || !response.bytes) {
        throw new ApiError(response.status || 0, response.error || 'Failed to download CSV export');
      }

      const u8 = new Uint8Array(response.bytes);
      const blob = new Blob([u8], { type: response.contentType || 'text/csv' });
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
      return;
    }

    // 2. Web fallback -> Standard Fetch & Blob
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
