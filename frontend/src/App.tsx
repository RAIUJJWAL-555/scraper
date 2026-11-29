import React, { useEffect, useRef, useState } from 'react';
import type {
  HealthResponse,
  ScrapeCreatePayload,
  ScrapeResponse,
} from './api';
import { api } from './api';
import { ActiveScrapeMonitor } from './components/ActiveScrapeMonitor';
import { JobResultsView } from './components/JobResultsView';
import { Navbar } from './components/Navbar';
import { ScrapeForm } from './components/ScrapeForm';
import { History, Trash2 } from 'lucide-react';
import { storage, StorageProvider } from './utils/storage';

interface RecentScrapeItem {
  scrape_id: string;
  categories: string[];
  location: string;
  created_at: string;
}

export const AppContent: React.FC = () => {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(false);

  const initialActiveId = storage.get<string | null>('jobspy_active_scrape_id', null);
  const [activeScrapeId, setActiveScrapeId] = useState<string | null>(initialActiveId);
  const [activeTab, setActiveTab] = useState<'new' | 'monitor' | 'results'>(
    initialActiveId ? 'monitor' : 'new'
  );

  const [currentScrape, setCurrentScrape] = useState<ScrapeResponse | null>(null);
  const [logs, setLogs] = useState<string[]>([]);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [isStopping, setIsStopping] = useState<boolean>(false);
  const [stopMessage, setStopMessage] = useState<string | null>(null);

  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const [recentScrapes, setRecentScrapes] = useState<RecentScrapeItem[]>(() => {
    return storage.get<RecentScrapeItem[]>('jobspy_recent_scrapes', []);
  });

  const pollingTimerRef = useRef<number | null>(null);

  // Check Health on Mount
  const fetchHealth = async () => {
    setHealthLoading(true);
    try {
      const data = await api.getHealth();
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, 15000);
    return () => clearInterval(interval);
  }, []);

  // Save active scrape ID and recent scrapes to storage adapter
  useEffect(() => {
    if (activeScrapeId) {
      storage.set('jobspy_active_scrape_id', activeScrapeId);
    } else {
      storage.remove('jobspy_active_scrape_id');
    }
  }, [activeScrapeId]);

  useEffect(() => {
    storage.set('jobspy_recent_scrapes', recentScrapes);
  }, [recentScrapes]);

  // Polling for active scrape status and logs
  const fetchScrapeData = async (scrapeId: string) => {
    try {
      const [scrapeData, logsData] = await Promise.all([
        api.getScrape(scrapeId),
        api.getLogs(scrapeId),
      ]);
      setCurrentScrape(scrapeData);
      setLogs(logsData.logs || []);

      const isTerminal = ['completed', 'partially_completed', 'failed', 'stopped'].includes(
        scrapeData.status
      );

      return isTerminal;
    } catch {
      return true; // Stop polling on error
    }
  };

  useEffect(() => {
    if (pollingTimerRef.current) {
      window.clearInterval(pollingTimerRef.current);
      pollingTimerRef.current = null;
    }

    if (!activeScrapeId) {
      setCurrentScrape(null);
      setLogs([]);
      return;
    }

    // Immediate initial fetch
    fetchScrapeData(activeScrapeId).then((isTerminal) => {
      if (isTerminal) return;

      // Start polling interval
      pollingTimerRef.current = window.setInterval(async () => {
        const terminal = await fetchScrapeData(activeScrapeId);
        if (terminal && pollingTimerRef.current) {
          window.clearInterval(pollingTimerRef.current);
          pollingTimerRef.current = null;
        }
      }, 2500);
    });

    return () => {
      if (pollingTimerRef.current) {
        window.clearInterval(pollingTimerRef.current);
        pollingTimerRef.current = null;
      }
    };
  }, [activeScrapeId]);

  // Handlers
  const handleStartScrape = async (payload: ScrapeCreatePayload) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await api.createScrape(payload);
      const newScrapeId = res.scrape_id;

      // Update state
      setActiveScrapeId(newScrapeId);
      setActiveTab('monitor');

      // Add to recent scrapes
      setRecentScrapes((prev) => [
        {
          scrape_id: newScrapeId,
          categories: payload.categories,
          location: payload.location,
          created_at: new Date().toISOString(),
        },
        ...prev.filter((item) => item.scrape_id !== newScrapeId).slice(0, 9),
      ]);
    } catch (err: any) {
      setSubmitError(err?.detail || err?.message || 'Failed to submit scrape task.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStopScrape = async () => {
    if (!activeScrapeId) return;
    setIsStopping(true);
    setStopMessage(null);
    try {
      const res = await api.stopScrape(activeScrapeId);
      setStopMessage(res.message);
      if (currentScrape) {
        setCurrentScrape({ ...currentScrape, status: res.status });
      }
    } catch (err: any) {
      setStopMessage(err?.detail || err?.message || 'Failed to request stop.');
    } finally {
      setIsStopping(false);
    }
  };

  const handleDownloadExport = async () => {
    if (!activeScrapeId) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      await api.downloadExport(activeScrapeId);
    } catch (err: any) {
      setDownloadError(err?.detail || err?.message || 'Failed to download CSV export.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSelectRecentScrape = (scrapeId: string) => {
    setActiveScrapeId(scrapeId);
    setActiveTab('monitor');
  };

  const handleClearHistory = () => {
    setRecentScrapes([]);
    storage.remove('jobspy_recent_scrapes');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar
        health={health}
        healthLoading={healthLoading}
        onRefreshHealth={fetchHealth}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hasActiveScrape={Boolean(activeScrapeId)}
      />

      {/* Main Content Area */}
      <main style={{ flex: 1, maxWidth: 1280, width: '100%', margin: '0 auto', padding: '0 20px 48px' }}>
        {/* Recent Scrapes History Bar */}
        {recentScrapes.length > 0 && (
          <div
            className="glass-panel"
            style={{
              padding: '10px 16px',
              marginBottom: 20,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              overflowX: 'auto',
              fontSize: '0.8rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8', whiteSpace: 'nowrap' }}>
              <History size={14} />
              <span style={{ fontWeight: 600 }}>Recent Scrapes:</span>
            </div>

            <div style={{ display: 'flex', gap: 8, flex: 1, overflowX: 'auto', padding: '2px 0' }}>
              {recentScrapes.map((item) => {
                const isSelected = item.scrape_id === activeScrapeId;
                return (
                  <button
                    key={item.scrape_id}
                    type="button"
                    onClick={() => handleSelectRecentScrape(item.scrape_id)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 6,
                      border: isSelected ? '1px solid rgba(99, 102, 241, 0.6)' : '1px solid var(--border-subtle)',
                      background: isSelected ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                      color: isSelected ? '#a5b4fc' : '#cbd5e1',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: '0.75rem',
                      fontWeight: isSelected ? 600 : 500,
                    }}
                  >
                    <span>{item.categories.slice(0, 2).join(', ')}{item.categories.length > 2 ? ` +${item.categories.length - 2}` : ''}</span>
                    <span style={{ color: '#64748b' }}>({item.location.toUpperCase()})</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleClearHistory}
              title="Clear scrape history"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#64748b',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}

        {/* Tab Content */}
        {activeTab === 'new' && (
          <ScrapeForm
            health={health}
            onSubmit={handleStartScrape}
            isSubmitting={isSubmitting}
            error={submitError}
          />
        )}

        {activeTab === 'monitor' && (
          <ActiveScrapeMonitor
            scrape={currentScrape}
            logs={logs}
            isPolling={Boolean(activeScrapeId && currentScrape && ['queued', 'running', 'stopping'].includes(currentScrape.status))}
            onStopScrape={handleStopScrape}
            isStopping={isStopping}
            stopMessage={stopMessage}
            onViewResults={() => setActiveTab('results')}
            onRefreshLogs={() => activeScrapeId && fetchScrapeData(activeScrapeId)}
          />
        )}

        {activeTab === 'results' && (
          <JobResultsView
            scrape={currentScrape}
            onDownloadExport={handleDownloadExport}
            isDownloading={isDownloading}
            downloadError={downloadError}
          />
        )}
      </main>

      {/* Footer */}
      <footer
        style={{
          borderTop: '1px solid var(--border-subtle)',
          padding: '20px',
          textAlign: 'center',
          fontSize: '0.8rem',
          color: '#64748b',
        }}
      >
        JobSpy Scraper Hub • FastAPI Background Worker Engine • Multi-platform search across LinkedIn, Indeed, Naukri, Glassdoor, Google, HelloWork, ZipRecruiter
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <StorageProvider>
      <AppContent />
    </StorageProvider>
  );
};

export default App;
