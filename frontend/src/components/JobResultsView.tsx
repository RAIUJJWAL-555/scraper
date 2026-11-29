import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Filter,
  MapPin,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { JobListResponse, JobRecordItem, ScrapeResponse } from '../api';
import { api } from '../api';
import { normalizeLocation } from '../utils/location';

interface JobResultsViewProps {
  scrape: ScrapeResponse | null;
  onDownloadExport: () => Promise<void>;
  isDownloading: boolean;
  downloadError: string | null;
}

export const JobResultsView: React.FC<JobResultsViewProps> = ({
  scrape,
  onDownloadExport,
  isDownloading,
  downloadError,
}) => {
  const [data, setData] = useState<JobListResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState<string>('');
  const [selectedModule, setSelectedModule] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [selectedJob, setSelectedJob] = useState<JobRecordItem | null>(null);

  const scrapeId = scrape?.scrape_id;

  const fetchJobs = useCallback(async () => {
    if (!scrapeId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getJobs(scrapeId, {
        search: search.trim() || undefined,
        module: selectedModule || undefined,
        page,
        page_size: pageSize,
      });
      setData(res);
    } catch (err: unknown) {
      const msg = (err && typeof err === 'object' && ('detail' in err || 'message' in err))
        ? String((err as Record<string, unknown>).detail || (err as Record<string, unknown>).message)
        : 'Failed to load jobs from backend.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [scrapeId, search, selectedModule, page, pageSize]);

  useEffect(() => {
    if (scrapeId) {
      void fetchJobs();
    }
  }, [scrapeId, fetchJobs]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchJobs();
  };

  if (!scrape) {
    return (
      <div className="glass-panel" style={{ padding: 48, textAlign: 'center' }}>
        <FileSpreadsheet size={40} color="#f59e0b" style={{ margin: '0 auto 16px' }} />
        <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
          No Completed Scrape Selected
        </h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Select or complete a scrape to inspect records and download the CSV dataset.
        </p>
      </div>
    );
  }

  const isCompleted = ['completed', 'partially_completed'].includes(scrape.status) ||
    (scrape.status === 'stopped' && scrape.total_jobs > 0);

  if (!isCompleted) {
    return (
      <div className="glass-panel" style={{ padding: 48, textAlign: 'center' }}>
        <RefreshCw size={36} color="#d97706" className="animate-spin" style={{ margin: '0 auto 16px' }} />
        <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
          Scrape In Progress ({scrape.status.toUpperCase()})
        </h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', maxWidth: 480, margin: '0 auto' }}>
          {scrape.progress_info || 'The scraping worker is currently querying job boards. Results and CSV exports will be ready once completed.'}
        </p>
      </div>
    );
  }

  const hasJobLink = data?.columns?.includes('job_link');
  const columnCount = data?.columns?.length || 24;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Top Controls: CSV Export & Filters */}
      <div className="glass-panel" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
              Job Dataset ({data?.total ?? scrape.total_jobs} total records)
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', gap: 12, fontWeight: 500 }}>
              <span>Output schema: {columnCount} columns</span>
              <span>•</span>
              <span>{hasJobLink ? 'Job link column included' : 'Standard 24-column template'}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onDownloadExport}
            disabled={isDownloading}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '11px 24px',
              borderRadius: 9999,
              border: 'none',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '0.88rem',
              cursor: isDownloading ? 'wait' : 'pointer',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
              transition: 'all 0.15s ease',
            }}
          >
            {isDownloading ? (
              <>
                <RefreshCw size={15} className="animate-spin" />
                Preparing CSV Download...
              </>
            ) : (
              <>
                <Download size={16} />
                Download CSV ({columnCount} Cols)
              </>
            )}
          </button>
        </div>

        {downloadError && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 8,
              background: 'rgba(239, 68, 68, 0.1)',
              color: '#b91c1c',
              fontSize: '0.8rem',
              fontWeight: 600,
            }}
          >
            {downloadError}
          </div>
        )}

        {/* Search & Filter Toolbar */}
        <form
          onSubmit={handleSearchSubmit}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginTop: 18,
            paddingTop: 16,
            borderTop: '1px solid var(--border-subtle)',
            flexWrap: 'wrap',
          }}
        >
          {/* Keyword Search */}
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search size={14} color="#64748b" style={{ position: 'absolute', left: 12, top: 11 }} />
            <input
              type="text"
              placeholder="Search title, company, skills, or description..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{
                width: '100%',
                padding: '9px 12px 9px 34px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                background: 'rgba(255, 255, 255, 0.75)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                outline: 'none',
                boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.04)',
              }}
            />
          </div>

          {/* Module Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Filter size={14} color="var(--text-secondary)" />
            <select
              value={selectedModule}
              onChange={(e) => {
                setSelectedModule(e.target.value);
                setPage(1);
              }}
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                background: 'rgba(255, 255, 255, 0.75)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
                outline: 'none',
                cursor: 'pointer',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <option value="">All Categories ({scrape.categories.length})</option>
              {scrape.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Submit Search */}
          <button
            type="submit"
            style={{
              padding: '9px 18px',
              borderRadius: 10,
              border: 'none',
              background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
              color: '#0f172a',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: 'var(--shadow-pill)',
            }}
          >
            Filter
          </button>

          {/* Page Size */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              style={{
                padding: '6px 10px',
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                background: 'rgba(255, 255, 255, 0.75)',
                color: 'var(--text-primary)',
                fontSize: '0.8rem',
                outline: 'none',
              }}
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
        </form>
      </div>

      {/* Error state */}
      {error && (
        <div className="glass-panel" style={{ padding: 16, background: 'rgba(239, 68, 68, 0.1)', color: '#b91c1c', fontWeight: 600 }}>
          {error}
        </div>
      )}

      {/* Jobs Table */}
      <div className="glass-panel" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-secondary)' }}>
            <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px', color: '#f59e0b' }} />
            <div>Loading job listings...</div>
          </div>
        ) : !data || data.jobs.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
            No jobs found matching your filter criteria.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: 'rgba(241, 245, 249, 0.65)', borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <th style={{ padding: '14px 18px', fontWeight: 700 }}>Title & Company</th>
                  <th style={{ padding: '14px 18px', fontWeight: 700 }}>Module</th>
                  <th style={{ padding: '14px 18px', fontWeight: 700 }}>Location</th>
                  <th style={{ padding: '14px 18px', fontWeight: 700 }}>Experience</th>
                  <th style={{ padding: '14px 18px', fontWeight: 700 }}>Skills</th>
                  <th style={{ padding: '14px 18px', fontWeight: 700, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.jobs.map((job, idx) => (
                  <tr
                    key={job.id ? String(job.id) : idx}
                    style={{
                      borderBottom: '1px solid var(--border-subtle)',
                      transition: 'background 0.15s ease',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(251, 191, 36, 0.06)')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    onClick={() => setSelectedJob(job)}
                  >
                    <td style={{ padding: '14px 18px' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 2 }}>
                        {job.job_title || 'Untitled Job'}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                        {job.company_name || 'Confidential'}
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      <span
                        style={{
                          fontSize: '0.75rem',
                          padding: '3px 10px',
                          borderRadius: 9999,
                          background: 'rgba(245, 158, 11, 0.12)',
                          color: '#b45309',
                          border: '1px solid rgba(245, 158, 11, 0.3)',
                          whiteSpace: 'nowrap',
                          fontWeight: 700,
                        }}
                      >
                        {job.module || 'General'}
                      </span>
                    </td>
                    <td style={{ padding: '14px 18px', color: 'var(--text-secondary)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <MapPin size={13} color="#64748b" />
                        <span>{normalizeLocation(job.company_location || job.city) || 'Not specified'}</span>
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      <span
                        style={{
                          fontSize: '0.75rem',
                          padding: '3px 10px',
                          borderRadius: 9999,
                          background: 'rgba(16, 185, 129, 0.12)',
                          color: '#047857',
                          whiteSpace: 'nowrap',
                          fontWeight: 700,
                        }}
                      >
                        {job.exp || '0-3 years'}
                      </span>
                    </td>
                    <td style={{ padding: '14px 18px', maxWidth: 260 }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {job.skills || '—'}
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }} onClick={(e) => e.stopPropagation()}>
                        {job.job_link && (
                          <a
                            href={String(job.job_link)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open original job posting URL"
                            style={{
                              padding: '6px 12px',
                              borderRadius: 8,
                              background: 'rgba(245, 158, 11, 0.12)',
                              color: '#b45309',
                              textDecoration: 'none',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <ExternalLink size={12} />
                            View URL
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedJob(job)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: 8,
                            background: '#ffffff',
                            border: '1px solid var(--border-subtle)',
                            color: 'var(--text-primary)',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            boxShadow: 'var(--shadow-sm)',
                          }}
                        >
                          <Eye size={12} />
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {data && data.total_pages > 1 && (
          <div
            style={{
              padding: '14px 22px',
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
            }}
          >
            <div style={{ fontWeight: 500 }}>
              Showing page {data.page} of {data.total_pages} ({data.total} records)
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={data.page <= 1}
                style={{
                  padding: '6px 14px',
                  borderRadius: 8,
                  border: '1px solid var(--border-subtle)',
                  background: data.page <= 1 ? 'transparent' : '#ffffff',
                  color: data.page <= 1 ? '#94a3b8' : 'var(--text-primary)',
                  cursor: data.page <= 1 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontWeight: 600,
                  boxShadow: data.page <= 1 ? 'none' : 'var(--shadow-sm)',
                }}
              >
                <ChevronLeft size={14} /> Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
                disabled={data.page >= data.total_pages}
                style={{
                  padding: '6px 14px',
                  borderRadius: 8,
                  border: '1px solid var(--border-subtle)',
                  background: data.page >= data.total_pages ? 'transparent' : '#ffffff',
                  color: data.page >= data.total_pages ? '#94a3b8' : 'var(--text-primary)',
                  cursor: data.page >= data.total_pages ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontWeight: 600,
                  boxShadow: data.page >= data.total_pages ? 'none' : 'var(--shadow-sm)',
                }}
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Job Details Viewer */}
      {selectedJob && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 20,
          }}
          onClick={() => setSelectedJob(null)}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: 720,
              maxHeight: '85vh',
              overflowY: 'auto',
              padding: 32,
              background: '#ffffff',
              position: 'relative',
              borderRadius: 24,
              boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedJob(null)}
              style={{
                position: 'absolute',
                top: 20,
                right: 20,
                background: '#f1f5f9',
                border: 'none',
                borderRadius: '50%',
                width: 32,
                height: 32,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              <X size={18} />
            </button>

            <div style={{ marginBottom: 20 }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  padding: '4px 10px',
                  borderRadius: 9999,
                  background: 'rgba(245, 158, 11, 0.15)',
                  color: '#b45309',
                  fontWeight: 700,
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                }}
              >
                {selectedJob.module || 'Category'}
              </span>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: 10 }}>
                {selectedJob.job_title}
              </h2>
              <div style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', marginTop: 4, fontWeight: 500 }}>
                {selectedJob.company_name} • {normalizeLocation(selectedJob.company_location || selectedJob.city) || 'Not specified'}
              </div>
            </div>

            {/* Quick Metadata */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: 12,
                padding: '14px 18px',
                borderRadius: 14,
                background: '#f8fafc',
                border: '1px solid var(--border-subtle)',
                marginBottom: 20,
                fontSize: '0.82rem',
              }}
            >
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Experience: </span>
                <span style={{ color: '#059669', fontWeight: 700 }}>{selectedJob.exp || '0-3 years'}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Salary: </span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{selectedJob.salary || 'Not disclosed'}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Vacancy: </span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{selectedJob.vacancy || '1'}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Added: </span>
                <span style={{ color: 'var(--text-secondary)' }}>{selectedJob.added_on}</span>
              </div>
            </div>

            {selectedJob.skills && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>
                  Extracted Skills
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {selectedJob.skills.split(',').map((s: string, idx: number) => (
                    <span
                      key={idx}
                      style={{
                        fontSize: '0.75rem',
                        padding: '4px 10px',
                        borderRadius: 9999,
                        background: '#f1f5f9',
                        color: 'var(--text-secondary)',
                        fontWeight: 600,
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {s.trim()}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Job Description */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>
                Job Description (JD)
              </div>
              <div
                style={{
                  fontSize: '0.85rem',
                  lineHeight: 1.6,
                  color: 'var(--text-secondary)',
                  background: '#f8fafc',
                  border: '1px solid var(--border-subtle)',
                  padding: 16,
                  borderRadius: 12,
                  whiteSpace: 'pre-wrap',
                  maxHeight: 250,
                  overflowY: 'auto',
                }}
              >
                {selectedJob.j_discriptin || 'No description available.'}
              </div>
            </div>

            {selectedJob.job_link && (
              <div style={{ paddingTop: 16, borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end' }}>
                <a
                  href={String(selectedJob.job_link)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '10px 20px',
                    borderRadius: 9999,
                    background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
                    color: '#0f172a',
                    textDecoration: 'none',
                    fontWeight: 800,
                    fontSize: '0.85rem',
                    boxShadow: 'var(--shadow-pill)',
                  }}
                >
                  <ExternalLink size={14} />
                  Open Original Job Posting
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
