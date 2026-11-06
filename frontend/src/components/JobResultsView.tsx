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
        <FileSpreadsheet size={40} color="#64748b" style={{ margin: '0 auto 16px' }} />
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc', marginBottom: 8 }}>
          No Completed Scrape Selected
        </h3>
        <p style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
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
        <RefreshCw size={36} color="#818cf8" className="animate-spin" style={{ margin: '0 auto 16px' }} />
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc', marginBottom: 8 }}>
          Scrape In Progress ({scrape.status.toUpperCase()})
        </h3>
        <p style={{ fontSize: '0.85rem', color: '#94a3b8', maxWidth: 480, margin: '0 auto' }}>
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
      <div className="glass-panel" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc', marginBottom: 4 }}>
              Job Dataset ({data?.total ?? scrape.total_jobs} total records)
            </h2>
            <div style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'flex', gap: 12 }}>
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
              padding: '10px 20px',
              borderRadius: 8,
              border: 'none',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: '#fff',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: isDownloading ? 'wait' : 'pointer',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)',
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
              padding: '8px 14px',
              borderRadius: 6,
              background: 'rgba(239, 68, 68, 0.15)',
              color: '#f87171',
              fontSize: '0.8rem',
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
            <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: 10 }} />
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
                padding: '8px 12px 8px 32px',
                borderRadius: 8,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-input)',
                color: '#f8fafc',
                fontSize: '0.85rem',
                outline: 'none',
              }}
            />
          </div>

          {/* Module Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Filter size={14} color="#94a3b8" />
            <select
              value={selectedModule}
              onChange={(e) => {
                setSelectedModule(e.target.value);
                setPage(1);
              }}
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-input)',
                color: '#f8fafc',
                fontSize: '0.85rem',
                outline: 'none',
                cursor: 'pointer',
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
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: 'var(--primary)',
              color: '#fff',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Filter
          </button>

          {/* Page Size */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              style={{
                padding: '4px 8px',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-input)',
                color: '#f8fafc',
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
        <div className="glass-panel" style={{ padding: 16, background: 'rgba(239, 68, 68, 0.15)', color: '#f87171' }}>
          {error}
        </div>
      )}

      {/* Jobs Table */}
      <div className="glass-panel" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 48, textAlign: 'center', color: '#94a3b8' }}>
            <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
            <div>Loading job listings...</div>
          </div>
        ) : !data || data.jobs.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: '#64748b' }}>
            No jobs found matching your filter criteria.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: 'rgba(15, 23, 42, 0.8)', borderBottom: '1px solid var(--border-subtle)', color: '#94a3b8' }}>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Title & Company</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Module</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Location</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Experience</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Skills</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.jobs.map((job, idx) => (
                  <tr
                    key={job.id ? String(job.id) : idx}
                    style={{
                      borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                      transition: 'background 0.15s ease',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.03)')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    onClick={() => setSelectedJob(job)}
                  >
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: 2 }}>
                        {job.job_title || 'Untitled Job'}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                        {job.company_name || 'Confidential'}
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span
                        style={{
                          fontSize: '0.75rem',
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: 'rgba(99, 102, 241, 0.15)',
                          color: '#a5b4fc',
                          border: '1px solid rgba(99, 102, 241, 0.3)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {job.module || 'General'}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', color: '#cbd5e1' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <MapPin size={13} color="#64748b" />
                        <span>{normalizeLocation(job.company_location || job.city) || 'Not specified'}</span>
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span
                        style={{
                          fontSize: '0.75rem',
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: 'rgba(16, 185, 129, 0.12)',
                          color: '#34d399',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {job.exp || '0-3 years'}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', maxWidth: 260 }}>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {job.skills || '—'}
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }} onClick={(e) => e.stopPropagation()}>
                        {job.job_link && (
                          <a
                            href={String(job.job_link)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open original job posting URL"
                            style={{
                              padding: '6px 10px',
                              borderRadius: 6,
                              background: 'rgba(99, 102, 241, 0.15)',
                              color: '#818cf8',
                              textDecoration: 'none',
                              fontSize: '0.75rem',
                              fontWeight: 600,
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
                            padding: '6px 10px',
                            borderRadius: 6,
                            background: 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid var(--border-subtle)',
                            color: '#e2e8f0',
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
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
              padding: '12px 20px',
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.8rem',
              color: '#94a3b8',
            }}
          >
            <div>
              Showing page {data.page} of {data.total_pages} ({data.total} records)
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={data.page <= 1}
                style={{
                  padding: '6px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: data.page <= 1 ? 'transparent' : 'rgba(255,255,255,0.05)',
                  color: data.page <= 1 ? '#475569' : '#f8fafc',
                  cursor: data.page <= 1 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <ChevronLeft size={14} /> Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
                disabled={data.page >= data.total_pages}
                style={{
                  padding: '6px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: data.page >= data.total_pages ? 'transparent' : 'rgba(255,255,255,0.05)',
                  color: data.page >= data.total_pages ? '#475569' : '#f8fafc',
                  cursor: data.page >= data.total_pages ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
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
            background: 'rgba(0, 0, 0, 0.75)',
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
              padding: 28,
              background: '#0d1322',
              position: 'relative',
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
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
              }}
            >
              <X size={20} />
            </button>

            <div style={{ marginBottom: 20 }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  padding: '3px 8px',
                  borderRadius: 6,
                  background: 'rgba(99, 102, 241, 0.2)',
                  color: '#a5b4fc',
                  fontWeight: 600,
                }}
              >
                {selectedJob.module || 'Category'}
              </span>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: '#f8fafc', marginTop: 8 }}>
                {selectedJob.job_title}
              </h2>
              <div style={{ fontSize: '0.95rem', color: '#94a3b8', marginTop: 4 }}>
                {selectedJob.company_name} • {normalizeLocation(selectedJob.company_location || selectedJob.city) || 'Not specified'}
              </div>
            </div>

            {/* Quick Metadata */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: 12,
                padding: '12px 16px',
                borderRadius: 8,
                background: 'rgba(255, 255, 255, 0.03)',
                marginBottom: 20,
                fontSize: '0.8rem',
              }}
            >
              <div>
                <span style={{ color: '#64748b' }}>Experience: </span>
                <span style={{ color: '#34d399', fontWeight: 600 }}>{selectedJob.exp || '0-3 years'}</span>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Salary: </span>
                <span style={{ color: '#e2e8f0' }}>{selectedJob.salary || 'Not disclosed'}</span>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Vacancy: </span>
                <span style={{ color: '#e2e8f0' }}>{selectedJob.vacancy || '1'}</span>
              </div>
              <div>
                <span style={{ color: '#64748b' }}>Added: </span>
                <span style={{ color: '#e2e8f0' }}>{selectedJob.added_on}</span>
              </div>
            </div>

            {selectedJob.skills && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#94a3b8', marginBottom: 6 }}>
                  Extracted Skills
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {selectedJob.skills.split(',').map((s: string, idx: number) => (
                    <span
                      key={idx}
                      style={{
                        fontSize: '0.75rem',
                        padding: '2px 8px',
                        borderRadius: 4,
                        background: 'rgba(255, 255, 255, 0.06)',
                        color: '#cbd5e1',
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
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#94a3b8', marginBottom: 6 }}>
                Job Description (JD)
              </div>
              <div
                style={{
                  fontSize: '0.85rem',
                  lineHeight: 1.6,
                  color: '#cbd5e1',
                  background: 'rgba(0, 0, 0, 0.3)',
                  padding: 16,
                  borderRadius: 8,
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
                    padding: '8px 16px',
                    borderRadius: 8,
                    background: 'var(--primary)',
                    color: '#fff',
                    textDecoration: 'none',
                    fontWeight: 600,
                    fontSize: '0.85rem',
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
