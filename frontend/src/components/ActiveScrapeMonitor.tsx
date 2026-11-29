import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Copy,
  PauseCircle,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import type { ScrapeResponse } from '../api';

interface ActiveScrapeMonitorProps {
  scrape: ScrapeResponse | null;
  logs: string[];
  isPolling: boolean;
  onStopScrape: () => Promise<void>;
  isStopping: boolean;
  stopMessage: string | null;
  onViewResults: () => void;
  onRefreshLogs: () => void;
}

export const ActiveScrapeMonitor: React.FC<ActiveScrapeMonitorProps> = ({
  scrape,
  logs,
  isPolling,
  onStopScrape,
  isStopping,
  stopMessage,
  onViewResults,
  onRefreshLogs,
}) => {
  const terminalEndRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [countFlash, setCountFlash] = useState<boolean>(false);
  const prevTotalRef = useRef<number>(0);

  // Flash the counter whenever total_jobs increments
  useEffect(() => {
    const current = scrape?.total_jobs ?? 0;
    if (current > prevTotalRef.current) {
      setCountFlash(true);
      const t = setTimeout(() => setCountFlash(false), 600);
      prevTotalRef.current = current;
      return () => clearTimeout(t);
    }
    prevTotalRef.current = current;
  }, [scrape?.total_jobs]);

  useEffect(() => {
    if (autoScroll && terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, autoScroll]);

  const copyScrapeId = () => {
    if (scrape?.scrape_id) {
      navigator.clipboard.writeText(scrape.scrape_id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!scrape) {
    return (
      <div className="glass-panel" style={{ padding: 48, textAlign: 'center' }}>
        <Clock size={40} color="#f59e0b" style={{ margin: '0 auto 16px' }} />
        <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
          No Active Scrape Selected
        </h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Start a new search task or select a previous search from history to view real-time progress.
        </p>
      </div>
    );
  }

  const statusClass = `badge-${scrape.status}`;
  const isTerminal = ['completed', 'partially_completed', 'failed', 'stopped'].includes(scrape.status);
  const isCancellationRequested = scrape.status === 'stopping';
  // Show View Results when there are jobs — even if scrape was stopped mid-run
  const hasResults = scrape.total_jobs > 0 && ['completed', 'partially_completed', 'stopped'].includes(scrape.status);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Top Banner: Status & Overview */}
      <div className="glass-panel" style={{ padding: 26 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <span className={`badge ${statusClass}`} style={{ fontSize: '0.8rem', padding: '5px 14px' }}>
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: 'currentColor',
                    display: 'inline-block',
                    animation: ['running', 'stopping', 'queued'].includes(scrape.status) ? 'pulseGlow 1.5s infinite' : 'none',
                  }}
                />
                {scrape.status.toUpperCase().replace('_', ' ')}
              </span>

              {isPolling && (
                <span style={{ fontSize: '0.75rem', color: '#b45309', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <RefreshCw size={12} className="animate-spin" /> Live polling
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Scrape ID:</span>
              <code style={{ fontSize: '0.88rem', color: '#b45309', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                {scrape.scrape_id}
              </code>
              <button
                type="button"
                onClick={copyScrapeId}
                title="Copy Scrape ID"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: copied ? '#059669' : 'var(--text-muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <Copy size={14} />
              </button>
              {copied && <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 700 }}>Copied!</span>}
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {!isTerminal && !isCancellationRequested && (
              <button
                type="button"
                onClick={onStopScrape}
                disabled={isStopping}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '9px 18px',
                  borderRadius: 9999,
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  background: 'rgba(239, 68, 68, 0.1)',
                  color: '#dc2626',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: isStopping ? 'not-allowed' : 'pointer',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <PauseCircle size={16} />
                {isStopping ? 'Requesting Stop...' : 'Stop Scraping'}
              </button>
            )}

            {isCancellationRequested && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '9px 18px',
                  borderRadius: 9999,
                  border: '1px solid rgba(249, 115, 22, 0.4)',
                  background: 'rgba(249, 115, 22, 0.12)',
                  color: '#c2410c',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                }}
              >
                <RefreshCw size={14} className="animate-spin" />
                Stopping in progress...
              </div>
            )}

            {hasResults && (
              <button
                type="button"
                onClick={onViewResults}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '9px 20px',
                  borderRadius: 9999,
                  border: 'none',
                  background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
                  color: '#0f172a',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  boxShadow: 'var(--shadow-pill)',
                  transition: 'all 0.15s ease',
                }}
              >
                View Job Results ({scrape.total_jobs})
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Honest Stopping Information Notice */}
        {isCancellationRequested && (
          <div
            style={{
              marginTop: 16,
              padding: '12px 16px',
              borderRadius: 12,
              background: 'rgba(249, 115, 22, 0.1)',
              border: '1px solid rgba(249, 115, 22, 0.3)',
              color: '#c2410c',
              fontSize: '0.85rem',
            }}
          >
            <strong>Cancellation Notice:</strong> Active network calls to job boards are blocking and
            cannot be aborted immediately mid-stream. The scraper will safely terminate after the current platform batch finishes.
          </div>
        )}

        {stopMessage && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 10,
              background: '#f1f5f9',
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {stopMessage}
          </div>
        )}

        {/* Progress Info note from backend */}
        {scrape.progress_info && (
          <div
            style={{
              marginTop: 14,
              padding: '10px 14px',
              borderRadius: 10,
              background: 'rgba(251, 191, 36, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.25)',
              fontSize: '0.85rem',
              color: '#92400e',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontWeight: 600,
            }}
          >
            <Clock size={15} color="#d97706" />
            <span>{scrape.progress_info}</span>
          </div>
        )}

        {/* Metrics Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 16,
            marginTop: 20,
            paddingTop: 16,
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Location</div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', textTransform: 'capitalize' }}>
              {scrape.location}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target Per Category</div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {scrape.jobs_per_category} jobs
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Collected</div>
            <div
              style={{
                fontSize: '1.15rem',
                fontWeight: 800,
                color: countFlash ? '#047857' : '#059669',
                transition: 'color 0.3s ease, transform 0.3s ease',
                transform: countFlash ? 'scale(1.15)' : 'scale(1)',
                display: 'inline-block',
              }}
            >
              {scrape.total_jobs} jobs
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Started At</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {scrape.started_at ? new Date(scrape.started_at).toLocaleTimeString() : 'Queued...'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Completed At</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {scrape.completed_at ? new Date(scrape.completed_at).toLocaleTimeString() : 'In progress'}
            </div>
          </div>
        </div>

        {/* Per-Category Counts */}
        {Object.keys(scrape.module_counts || {}).length > 0 && (
          <div style={{ marginTop: 20 }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
              Category Results Breakdown
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {Object.entries(scrape.module_counts).map(([mod, count]) => (
                <div
                  key={mod}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '5px 12px',
                    borderRadius: 8,
                    background: 'rgba(255, 255, 255, 0.65)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.8rem',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{mod}:</span>
                  <span style={{ fontWeight: 800, color: count > 0 ? '#059669' : '#dc2626' }}>
                    {count}/{scrape.jobs_per_category}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Warnings or Errors */}
        {scrape.error && (
          <div
            style={{
              marginTop: 16,
              padding: '12px 16px',
              borderRadius: 10,
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#b91c1c',
              fontSize: '0.85rem',
            }}
          >
            <strong>Error:</strong> {scrape.error}
          </div>
        )}

        {scrape.warnings && scrape.warnings.length > 0 && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 10,
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              color: '#b45309',
              fontSize: '0.85rem',
            }}
          >
            {scrape.warnings.map((w, idx) => (
              <div key={idx}>⚠️ {w}</div>
            ))}
          </div>
        )}
      </div>

      {/* Terminal Logs Panel */}
      <div className="glass-panel" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Terminal size={18} color="#d97706" />
            <h3 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Per-Job Isolated Execution Logs
            </h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>({logs.length} lines)</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
                style={{ accentColor: '#f59e0b', cursor: 'pointer' }}
              />
              Auto-scroll
            </label>

            <button
              type="button"
              onClick={onRefreshLogs}
              title="Refresh logs"
              style={{
                background: 'rgba(255, 255, 255, 0.75)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 8,
                padding: '4px 10px',
                color: 'var(--text-secondary)',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <RefreshCw size={12} />
              Refresh
            </button>
          </div>
        </div>

        {/* Monospace Log Viewer */}
        <div
          style={{
            background: 'var(--bg-terminal)',
            borderRadius: 14,
            border: '1px solid rgba(0, 0, 0, 0.1)',
            padding: '16px 18px',
            height: 380,
            overflowY: 'auto',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.8rem',
            lineHeight: 1.6,
            color: '#e2e8f0',
            boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.4)',
          }}
        >
          {logs.length === 0 ? (
            <div style={{ color: '#64748b', fontStyle: 'italic' }}>
              Waiting for log entries...
            </div>
          ) : (
            logs.map((line, idx) => {
              const isError = line.toLowerCase().includes('failed') || line.toLowerCase().includes('error');
              const isSuccess = line.toLowerCase().includes('target reached') || line.toLowerCase().includes('completed');
              const isPlatform = line.toLowerCase().includes('search ') || line.toLowerCase().includes('platform=');
              
              let color = '#cbd5e1';
              if (isError) color = '#f87171';
              else if (isSuccess) color = '#34d399';
              else if (isPlatform) color = '#fbbf24';

              return (
                <div key={idx} style={{ color, wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
                  {line}
                </div>
              );
            })
          )}
          <div ref={terminalEndRef} />
        </div>
      </div>
    </div>
  );
};
