import { describe, it, expect, vi, beforeEach } from 'vitest';
import { api, ApiError } from './api';

describe('Frontend API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('correctly reports base URL', () => {
    const expectedBase = (
      import.meta.env.VITE_API_URL ||
      import.meta.env.VITE_SCRAPER_API_URL ||
      'http://localhost:8000'
    ).replace(/\/+$/, '');
    expect(api.getBaseUrl()).toBe(expectedBase);
  });

  it('fetches health check successfully', async () => {
    const mockHealth = {
      status: 'healthy',
      scraper_available: true,
      version: '1.0.0',
      supported_modules: ['SAP FICO', 'SAP MM'],
      supported_countries: ['india', 'singapore'],
      active_scrapes: 0,
      queued_scrapes: 0,
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockHealth,
    } as Response);

    const res = await api.getHealth();
    expect(res).toEqual(mockHealth);
  });

  it('submits a new scrape task successfully', async () => {
    const mockResponse = {
      scrape_id: 'test-scrape-123',
      status: 'queued',
      message: 'Scrape task created and queued for background execution.',
      created_at: '2026-10-22T12:00:00Z',
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse,
    } as Response);

    const payload = {
      categories: ['SAP FICO'],
      location: 'India',
      jobs_per_category: 10,
    };

    const res = await api.createScrape(payload);
    expect(res.scrape_id).toBe('test-scrape-123');
    expect(res.status).toBe('queued');
  });

  it('handles backend validation error (422) properly', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 422,
      json: async () => ({
        detail: [{ msg: 'Unsupported category/module' }],
      }),
    } as Response);

    await expect(
      api.createScrape({ categories: ['InvalidCategory'], location: 'India' })
    ).rejects.toThrow(ApiError);
  });

  it('fetches scrape status and details', async () => {
    const mockStatus = {
      scrape_id: 'test-scrape-123',
      status: 'completed',
      created_at: '2026-10-22T12:00:00Z',
      started_at: '2026-10-22T12:00:01Z',
      completed_at: '2026-10-22T12:01:00Z',
      categories: ['SAP FICO'],
      location: 'India',
      jobs_per_category: 10,
      total_jobs: 10,
      module_counts: { 'SAP FICO': 10 },
      error: null,
      warnings: [],
      output_file: 'scrape_test-scrape-123.csv',
      progress_info: 'Scraping completed successfully.',
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockStatus,
    } as Response);

    const res = await api.getScrape('test-scrape-123');
    expect(res.status).toBe('completed');
    expect(res.total_jobs).toBe(10);
  });

  it('requests stop and handles cancellation response', async () => {
    const mockStop = {
      scrape_id: 'test-scrape-123',
      status: 'stopping',
      message: 'Cancellation requested.',
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockStop,
    } as Response);

    const res = await api.stopScrape('test-scrape-123');
    expect(res.status).toBe('stopping');
  });

  it('fetches logs for a scrape', async () => {
    const mockLogs = {
      scrape_id: 'test-scrape-123',
      status: 'running',
      total_logs: 2,
      logs: ['[2026-10-22 12:00:00] Log 1', '[2026-10-22 12:00:01] Log 2'],
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockLogs,
    } as Response);

    const res = await api.getLogs('test-scrape-123');
    expect(res.logs.length).toBe(2);
  });

  it('fetches paginated and filtered jobs', async () => {
    const mockJobs = {
      scrape_id: 'test-scrape-123',
      status: 'completed',
      total: 1,
      page: 1,
      page_size: 10,
      total_pages: 1,
      columns: ['job_title', 'company_name', 'job_link'],
      jobs: [
        {
          id: 1,
          job_title: 'SAP FICO Consultant',
          company_name: 'Acme Corp',
          job_link: 'https://example.com/job/1',
        },
      ],
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockJobs,
    } as Response);

    const res = await api.getJobs('test-scrape-123', { page: 1, search: 'Consultant' });
    expect(res.jobs.length).toBe(1);
    expect(res.jobs[0].job_title).toBe('SAP FICO Consultant');
  });

  it('adds a custom job role with keywords successfully', async () => {
    const mockModuleResponse = {
      name: 'Python Developer',
      modules: ['SAP FICO', 'Python Developer'],
      message: "Custom job role 'Python Developer' successfully added and ready for search.",
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockModuleResponse,
    } as Response);

    const res = await api.addCustomModule('Python Developer', ['Django', 'FastAPI']);
    expect(res.name).toBe('Python Developer');
    expect(res.modules).toContain('Python Developer');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/api/modules'),
      expect.objectContaining({
        body: JSON.stringify({ name: 'Python Developer', keywords: ['Django', 'FastAPI'] }),
      })
    );
  });

  it('adds a custom location successfully', async () => {
    const mockLocationResponse = {
      name: 'Germany',
      locations: ['india', 'germany'],
      message: "Custom location 'Germany' successfully added.",
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockLocationResponse,
    } as Response);

    const res = await api.addCustomLocation('Germany');
    expect(res.name).toBe('Germany');
    expect(res.locations).toContain('germany');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/api/locations'),
      expect.objectContaining({
        body: JSON.stringify({ name: 'Germany' }),
      })
    );
  });

  it('fetches cities mapping and adds custom city to country', async () => {
    const mockCities = {
      india: ['Bengaluru', 'Hyderabad'],
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockCities,
    } as Response);

    const cities = await api.getCities();
    expect(cities.india).toContain('Bengaluru');

    const mockAddCityResponse = {
      country: 'india',
      cities: ['Pune', 'Bengaluru', 'Hyderabad'],
      added: ['Pune'],
      message: 'Added 1 city to India.',
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockAddCityResponse,
    } as Response);

    const addRes = await api.addCustomCity('india', 'Pune');
    expect(addRes.country).toBe('india');
    expect(addRes.cities).toContain('Pune');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/api/locations/cities'),
      expect.objectContaining({
        body: JSON.stringify({ country: 'india', city: 'Pune' }),
      })
    );
  });

  it('handles network failure gracefully', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Failed to fetch'));

    await expect(api.getHealth()).rejects.toThrow(ApiError);
  });
});
