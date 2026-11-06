import React from 'react';
import { Activity, CheckCircle2, Cpu, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import type { HealthResponse } from '../api';

interface NavbarProps {
  health: HealthResponse | null;
  healthLoading: boolean;
  onRefreshHealth: () => void;
  activeTab: 'new' | 'monitor' | 'results';
  onSelectTab: (tab: 'new' | 'monitor' | 'results') => void;
  hasActiveScrape: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  health,
  healthLoading,
  onRefreshHealth,
  activeTab,
  onSelectTab,
  hasActiveScrape,
}) => {
  const isHealthy = health?.status === 'healthy';

  return (
    <header className="glass-panel" style={{ margin: '16px 20px', padding: '14px 24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(99, 102, 241, 0.4)',
            }}
          >
            <Cpu size={22} color="#fff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h1 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#f8fafc', letterSpacing: '-0.02em' }}>
                JobSpy Hub
              </h1>
              <span
                style={{
                  fontSize: '0.7rem',
                  padding: '2px 8px',
                  borderRadius: 6,
                  background: 'rgba(99, 102, 241, 0.2)',
                  color: '#a5b4fc',
                  fontWeight: 600,
                  border: '1px solid rgba(99, 102, 241, 0.3)',
                }}
              >
                FastAPI v{health?.version || '1.0.0'}
              </span>
            </div>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              Multi-Platform Concurrent Job Scraper & Analytics
            </p>
          </div>
        </div>

        {/* Tab Navigation */}
        <nav style={{ display: 'flex', gap: 8, background: 'rgba(10, 15, 26, 0.6)', padding: 4, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
          <button
            onClick={() => onSelectTab('new')}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: activeTab === 'new' ? 'var(--primary)' : 'transparent',
              color: activeTab === 'new' ? '#fff' : '#94a3b8',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            New Scrape
          </button>
          <button
            onClick={() => onSelectTab('monitor')}
            disabled={!hasActiveScrape}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: activeTab === 'monitor' ? 'var(--primary)' : 'transparent',
              color: activeTab === 'monitor' ? '#fff' : hasActiveScrape ? '#94a3b8' : '#475569',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: hasActiveScrape ? 'pointer' : 'not-allowed',
              transition: 'all 0.15s ease',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Activity size={15} />
            Live Monitor
          </button>
          <button
            onClick={() => onSelectTab('results')}
            disabled={!hasActiveScrape}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: activeTab === 'results' ? 'var(--primary)' : 'transparent',
              color: activeTab === 'results' ? '#fff' : hasActiveScrape ? '#94a3b8' : '#475569',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: hasActiveScrape ? 'pointer' : 'not-allowed',
              transition: 'all 0.15s ease',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <CheckCircle2 size={15} />
            Job Results & CSV
          </button>
        </nav>

        {/* Backend Status Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 12px',
              borderRadius: 9999,
              background: isHealthy ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
              border: `1px solid ${isHealthy ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
            }}
          >
            {isHealthy ? (
              <>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#10b981',
                    boxShadow: '0 0 8px #10b981',
                    display: 'inline-block',
                  }}
                />
                <Wifi size={14} color="#10b981" />
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#34d399' }}>
                  Backend Connected
                </span>
                {health && (
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8', borderLeft: '1px solid rgba(255,255,255,0.1)', paddingLeft: 8 }}>
                    Active: {health.active_scrapes} | Queued: {health.queued_scrapes}
                  </span>
                )}
              </>
            ) : (
              <>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#ef4444',
                    display: 'inline-block',
                  }}
                />
                <WifiOff size={14} color="#ef4444" />
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#f87171' }}>
                  {healthLoading ? 'Connecting...' : 'Backend Disconnected'}
                </span>
              </>
            )}
          </div>

          <button
            onClick={onRefreshHealth}
            title="Refresh backend status"
            disabled={healthLoading}
            style={{
              background: 'transparent',
              border: '1px solid var(--border-subtle)',
              borderRadius: 8,
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
              cursor: healthLoading ? 'wait' : 'pointer',
            }}
          >
            <RefreshCw size={14} className={healthLoading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>
    </header>
  );
};
