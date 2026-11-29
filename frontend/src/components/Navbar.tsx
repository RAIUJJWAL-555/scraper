import React from 'react';
import { Activity, CheckCircle2, Compass, RefreshCw, Sparkles, Wifi, WifiOff } from 'lucide-react';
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
    <header
      className="glass-panel"
      style={{
        margin: '16px 20px 24px',
        padding: '12px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 16,
        borderRadius: 24,
      }}
    >
      {/* Brand Section */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            width: 48,
            height: 44,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'transparent',
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
            filter: 'none',
          }}
        >
          <img
            src="./center.png"
            alt="Batman Logo"
            style={{
              width: 44,
              height: 'auto',
              maxHeight: 32,
              objectFit: 'contain',
              display: 'block',
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.15))',
            }}
          />
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h1
              style={{
                fontSize: '1.25rem',
                fontWeight: 800,
                color: 'var(--text-primary)',
                letterSpacing: '-0.03em',
              }}
            >
              JobSpy Hub
            </h1>
            <span
              style={{
                fontSize: '0.68rem',
                padding: '2px 8px',
                borderRadius: 9999,
                background: 'rgba(245, 158, 11, 0.12)',
                color: '#b45309',
                fontWeight: 700,
                border: '1px solid rgba(245, 158, 11, 0.3)',
                letterSpacing: '0.02em',
              }}
            >
              v{health?.version || '1.0.0'}
            </span>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
            Executive Multi-Platform Job Intelligence
          </p>
        </div>
      </div>

      {/* Pill Navigation (Inspired by reference aesthetic) */}
      <nav
        style={{
          display: 'flex',
          gap: 6,
          background: 'rgba(241, 245, 249, 0.9)',
          padding: '5px 6px',
          borderRadius: 9999,
          border: '1px solid var(--border-subtle)',
          boxShadow: 'inset 0 2px 4px rgba(15, 23, 42, 0.04)',
        }}
      >
        <button
          onClick={() => onSelectTab('new')}
          className={activeTab === 'new' ? 'nav-pill-active' : ''}
          style={{
            padding: '8px 18px',
            borderRadius: 9999,
            border: 'none',
            background: activeTab === 'new' ? undefined : 'transparent',
            color: activeTab === 'new' ? '#0f172a' : 'var(--text-secondary)',
            fontWeight: activeTab === 'new' ? 700 : 600,
            fontSize: '0.82rem',
            cursor: 'pointer',
            transition: 'all 0.18s ease',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Compass size={15} />
          New Search
        </button>
        <button
          onClick={() => onSelectTab('monitor')}
          disabled={!hasActiveScrape}
          className={activeTab === 'monitor' ? 'nav-pill-active' : ''}
          style={{
            padding: '8px 18px',
            borderRadius: 9999,
            border: 'none',
            background: activeTab === 'monitor' ? undefined : 'transparent',
            color: activeTab === 'monitor' ? '#0f172a' : hasActiveScrape ? 'var(--text-secondary)' : '#94a3b8',
            fontWeight: activeTab === 'monitor' ? 700 : 600,
            fontSize: '0.82rem',
            cursor: hasActiveScrape ? 'pointer' : 'not-allowed',
            transition: 'all 0.18s ease',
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
          className={activeTab === 'results' ? 'nav-pill-active' : ''}
          style={{
            padding: '8px 18px',
            borderRadius: 9999,
            border: 'none',
            background: activeTab === 'results' ? undefined : 'transparent',
            color: activeTab === 'results' ? '#0f172a' : hasActiveScrape ? 'var(--text-secondary)' : '#94a3b8',
            fontWeight: activeTab === 'results' ? 700 : 600,
            fontSize: '0.82rem',
            cursor: hasActiveScrape ? 'pointer' : 'not-allowed',
            transition: 'all 0.18s ease',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <CheckCircle2 size={15} />
          Results & Export
        </button>
      </nav>

      {/* Backend Status Pill */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 14px',
            borderRadius: 9999,
            background: isHealthy ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.08)',
            border: `1px solid ${isHealthy ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.25)'}`,
            boxShadow: 'var(--shadow-sm)',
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
              <Wifi size={14} color="#059669" />
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#047857' }}>
                Online
              </span>
              {health && (
                <span
                  style={{
                    fontSize: '0.7rem',
                    color: '#64748b',
                    borderLeft: '1px solid rgba(0,0,0,0.08)',
                    paddingLeft: 8,
                    fontWeight: 500,
                  }}
                >
                  Jobs: {health.active_scrapes} active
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
              <WifiOff size={14} color="#dc2626" />
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#b91c1c' }}>
                {healthLoading ? 'Connecting...' : 'Offline'}
              </span>
            </>
          )}
        </div>

        <button
          onClick={onRefreshHealth}
          title="Refresh backend status"
          disabled={healthLoading}
          style={{
            background: '#ffffff',
            border: '1px solid var(--border-subtle)',
            borderRadius: 9999,
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-secondary)',
            cursor: healthLoading ? 'wait' : 'pointer',
            boxShadow: 'var(--shadow-sm)',
            transition: 'all 0.15s ease',
          }}
        >
          <RefreshCw size={14} className={healthLoading ? 'animate-spin' : ''} />
        </button>
      </div>
    </header>
  );
};
