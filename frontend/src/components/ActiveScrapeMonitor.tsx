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
        <Clock size={40} color="#64748b" style={{ margin: '0 auto 16px' }} />
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc', marginBottom: 8 }}>
          No Active Scrape Selected
        </h3>
        <p style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
          Start a new scrape task or select a previous scrape from history to view real-time progress.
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
      <div className="glass-panel" style={{ padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <span className={`badge ${statusClass}`} style={{ fontSize: '0.8rem', padding: '4px 12px' }}>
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
                <span style={{ fontSize: '0.75rem', color: '#6366f1', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <RefreshCw size={12} className="animate-spin" /> Live polling
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Scrape ID:</span>
              <code style={{ fontSize: '0.9rem', color: '#a5b4fc', fontFamily: 'var(--font-mono)' }}>
                {scrape.scrape_id}
              </code>
              <button
                type="button"
                onClick={copyScrapeId}
                title="Copy Scrape ID"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: copied ? '#10b981' : '#64748b',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <Copy size={14} />
              </button>
              {copied && <span style={{ fontSize: '0.75rem', color: '#10b981' }}>Copied!</span>}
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
                  padding: '8px 16px',
                  borderRadius: 8,
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: '#f87171',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: isStopping ? 'not-allowed' : 'pointer',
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
                  padding: '8px 16px',
                  borderRadius: 8,
                  border: '1px solid rgba(249, 115, 22, 0.4)',
                  background: 'rgba(249, 115, 22, 0.15)',
                  color: '#fb923c',
                  fontWeight: 600,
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
                  padding: '8px 18px',
                  borderRadius: 8,
                  border: 'none',
                  background: 'var(--primary)',
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)',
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
              borderRadius: 8,
              background: 'rgba(249, 115, 22, 0.1)',
              border: '1px solid rgba(249, 115, 22, 0.3)',
              color: '#fdba74',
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
              padding: '8px 14px',
              borderRadius: 8,
              background: 'rgba(255, 255, 255, 0.05)',
              fontSize: '0.8rem',
              color: '#cbd5e1',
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
              borderRadius: 8,
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.85rem',
              color: '#93c5fd',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Clock size={15} color="#60a5fa" />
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
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Location</div>
            <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#f8fafc', textTransform: 'capitalize' }}>
              {scrape.location}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Target Per Category</div>
            <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#f8fafc' }}>
              {scrape.jobs_per_category} jobs
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Total Collected</div>
            <div
              style={{
                fontSize: '1.05rem',
                fontWeight: 700,
                color: countFlash ? '#6ee7b7' : '#34d399',
                transition: 'color 0.3s ease, transform 0.3s ease',
                transform: countFlash ? 'scale(1.15)' : 'scale(1)',
                display: 'inline-block',
              }}
            >
              {scrape.total_jobs} jobs
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Started At</div>
            <div style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>
              {scrape.started_at ? new Date(scrape.started_at).toLocaleTimeString() : 'Queued...'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Completed At</div>
            <div style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>
              {scrape.completed_at ? new Date(scrape.completed_at).toLocaleTimeString() : 'In progress'}
            </div>
          </div>
        </div>

        {/* Per-Category Counts */}
        {Object.keys(scrape.module_counts || {}).length > 0 && (
          <div style={{ marginTop: 20 }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#94a3b8', marginBottom: 8 }}>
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
                    padding: '4px 10px',
                    borderRadius: 6,
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.8rem',
                  }}
                >
                  <span style={{ color: '#cbd5e1' }}>{mod}:</span>
                  <span style={{ fontWeight: 700, color: count > 0 ? '#34d399' : '#f87171' }}>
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
              borderRadius: 8,
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              color: '#fca5a5',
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
              borderRadius: 8,
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              color: '#fcd34d',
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
      <div className="glass-panel" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Terminal size={18} color="#818cf8" />
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#f8fafc' }}>
              Per-Job Isolated Execution Logs
            </h3>
            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>({logs.length} lines)</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', color: '#94a3b8', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
                style={{ accentColor: 'var(--primary)', cursor: 'pointer' }}
              />
              Auto-scroll
            </label>

            <button
              type="button"
              onClick={onRefreshLogs}
              title="Refresh logs"
              style={{
                background: 'transparent',
                border: '1px solid var(--border-subtle)',
                borderRadius: 6,
                padding: '4px 8px',
                color: '#94a3b8',
                fontSize: '0.75rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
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
            borderRadius: 10,
            border: '1px solid rgba(255, 255, 255, 0.05)',
            padding: '14px 16px',
            height: 380,
            overflowY: 'auto',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.8rem',
            lineHeight: 1.6,
            color: '#cbd5e1',
          }}
        >
          {logs.length === 0 ? (
            <div style={{ color: '#475569', fontStyle: 'italic' }}>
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
              else if (isPlatform) color = '#93c5fd';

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
