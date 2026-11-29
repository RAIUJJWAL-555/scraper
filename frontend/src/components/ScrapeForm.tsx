import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  Check,
  CheckSquare,
  Globe,
  Layers,
  Play,
  Plus,
  Search,
  Sliders,
  Square,
  X,
} from 'lucide-react';
import { api, type HealthResponse, type ScrapeCreatePayload } from '../api';
import { storage } from '../utils/storage';

const DEFAULT_MODULES = [
  'SAP FICO',
  'SAP MM',
  'SAP PM',
  'SAP PP',
  'SAP ABAP',
  'SAP BASIS',
  'SAP HCM',
  'SAP SUCCESSFACTORS',
  'SAP SD',
  'SAP EWM',
  'Salesforce',
  'SAP Web Dynpro',
  'SAP Workflow',
  'SAP Ariba',
  'Digital Marketing',
  'SAP QM',
  'Machine Learning',
  'Data Science',
  'SAP SUCCESSFACTORS LMS',
  'MERN',
  'Workday LMS',
  'Python Developer',
  'SAP Security with GRC',
  'SAP GRC',
  'SAP BTP',
];

const DEFAULT_COUNTRIES = [
  'australia',
  'canada',
  'india',
  'malaysia',
  'new zealand',
  'oman',
  'qatar',
  'saudi arabia',
  'singapore',
  'south africa',
  'united arab emirates',
  'united kingdom',
];

const ALL_SITES = [
  { id: 'indeed', label: 'Indeed', color: '#2164f3' },
  { id: 'linkedin', label: 'LinkedIn', color: '#0a66c2' },
  { id: 'naukri', label: 'Naukri', color: '#0078d4' },
  { id: 'glassdoor', label: 'Glassdoor', color: '#0caa41' },
  { id: 'google', label: 'Google Jobs', color: '#ea4335' },
  { id: 'hellowork', label: 'HelloWork', color: '#f59e0b' },
  { id: 'ziprecruiter', label: 'ZipRecruiter', color: '#8b5cf6' },
];

interface ScrapeFormProps {
  health: HealthResponse | null;
  onSubmit: (payload: ScrapeCreatePayload) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
}

export const ScrapeForm: React.FC<ScrapeFormProps> = ({
  health,
  onSubmit,
  isSubmitting,
  error,
}) => {
  const supportedModules = health?.supported_modules?.length ? health.supported_modules : DEFAULT_MODULES;
  const supportedCountries = health?.supported_countries?.length ? health.supported_countries : DEFAULT_COUNTRIES;

  const [customRoles, setCustomRoles] = useState<string[]>(() => {
    return storage.get<string[]>('jobspy_custom_roles', []);
  });
  const [newRoleInput, setNewRoleInput] = useState<string>('');
  const [isAddingRole, setIsAddingRole] = useState<boolean>(false);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [roleSuccess, setRoleSuccess] = useState<string | null>(null);

  const [selectedCategories, setSelectedCategories] = useState<string[]>(['SAP FICO', 'SAP MM']);
  const [location, setLocation] = useState<string>('india');
  const [jobsPerCategory, setJobsPerCategory] = useState<number>(20);
  const [hoursOld, setHoursOld] = useState<number>(24);
  const [selectedSites, setSelectedSites] = useState<string[]>([
    'indeed',
    'linkedin',
    'naukri',
    'glassdoor',
    'google',
    'hellowork',
    'ziprecruiter',
  ]);
  const [maxSearches, setMaxSearches] = useState<number>(5);
  const [includeJobLink, setIncludeJobLink] = useState<boolean>(true);
  const [sapTitleOnly, setSapTitleOnly] = useState<boolean>(false);
  const [categorySearch, setCategorySearch] = useState<string>('');

  // Background sync any saved custom roles with backend on mount
  useEffect(() => {
    if (customRoles.length > 0) {
      customRoles.forEach((role) => {
        api.addCustomModule(role).catch(() => {});
      });
    }
  }, []);

  const allAvailableModules = Array.from(
    new Set([...supportedModules, ...customRoles])
  );

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const selectAllCategories = () => {
    setSelectedCategories([...allAvailableModules]);
  };

  const selectSapModules = () => {
    setSelectedCategories(allAvailableModules.filter((m) => m.toLowerCase().includes('sap')));
  };

  const clearCategories = () => {
    setSelectedCategories([]);
  };

  const handleAddCustomRole = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newRoleInput.trim();
    if (!trimmed) {
      setRoleError('Please enter a role name (e.g. Python Developer).');
      return;
    }
    if (trimmed.length < 2) {
      setRoleError('Role name must be at least 2 characters long.');
      return;
    }

    setRoleError(null);
    setIsAddingRole(true);
    try {
      // Register with backend so API validation immediately accepts it
      const res = await api.addCustomModule(trimmed);
      const canonicalName = res.name || trimmed;

      setCustomRoles((prev) => {
        const next = prev.includes(canonicalName) ? prev : [...prev, canonicalName];
        storage.set('jobspy_custom_roles', next);
        return next;
      });

      // Automatically select the new role
      setSelectedCategories((prev) =>
        prev.includes(canonicalName) ? prev : [...prev, canonicalName]
      );

      setNewRoleInput('');
      setRoleSuccess(`Added "${canonicalName}"!`);
      setTimeout(() => setRoleSuccess(null), 3500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not register role with backend';
      setRoleError(msg);
    } finally {
      setIsAddingRole(false);
    }
  };

  const handleRemoveCustomRole = (e: React.MouseEvent, cat: string) => {
    e.stopPropagation();
    setCustomRoles((prev) => {
      const next = prev.filter((r) => r !== cat);
      storage.set('jobspy_custom_roles', next);
      return next;
    });
    setSelectedCategories((prev) => prev.filter((c) => c !== cat));
  };

  const toggleSite = (siteId: string) => {
    setSelectedSites((prev) =>
      prev.includes(siteId) ? prev.filter((s) => s !== siteId) : [...prev, siteId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (selectedCategories.length === 0) {
      alert('Please select at least one category to scrape.');
      return;
    }

    if (selectedSites.length === 0) {
      alert('Please select at least one job platform to query.');
      return;
    }

    const payload: ScrapeCreatePayload = {
      categories: selectedCategories,
      location,
      jobs_per_category: jobsPerCategory,
      hours_old: hoursOld,
      sites: selectedSites,
      max_searches_per_platform: maxSearches,
      include_job_link: includeJobLink,
      sap_title_only: sapTitleOnly,
    };

    await onSubmit(payload);
  };

  const filteredCategories = allAvailableModules.filter((m) =>
    m.toLowerCase().includes(categorySearch.toLowerCase().trim())
  );

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Error Banner */}
      {error && (
        <div
          className="glass-panel"
          style={{
            padding: '14px 20px',
            background: 'rgba(239, 68, 68, 0.15)',
            borderColor: 'rgba(239, 68, 68, 0.4)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            color: '#fca5a5',
          }}
        >
          <AlertCircle size={20} color="#ef4444" style={{ flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Submission Error</div>
            <div style={{ fontSize: '0.85rem' }}>{error}</div>
          </div>
        </div>
      )}

      {/* Main Grid: Form Sections */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 24 }}>
        {/* Left Column: Categories and Locations */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Categories Card */}
          <div className="glass-panel" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Layers size={18} color="#818cf8" />
                <h2 style={{ fontSize: '1rem', fontWeight: 700, color: '#f8fafc' }}>
                  Target Modules & Categories
                </h2>
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#818cf8', background: 'rgba(99, 102, 241, 0.1)', padding: '2px 8px', borderRadius: 9999 }}>
                {selectedCategories.length} selected
              </span>
            </div>

            {/* Quick Actions */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={selectSapModules}
                style={{
                  fontSize: '0.75rem',
                  padding: '4px 10px',
                  borderRadius: 6,
                  border: '1px solid rgba(99, 102, 241, 0.4)',
                  background: 'rgba(99, 102, 241, 0.15)',
                  color: '#c7d2fe',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                SAP Modules
              </button>
              <button
                type="button"
                onClick={selectAllCategories}
                style={{
                  fontSize: '0.75rem',
                  padding: '4px 10px',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(255, 255, 255, 0.05)',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  fontWeight: 500,
                }}
              >
                Select All ({allAvailableModules.length})
              </button>
              <button
                type="button"
                onClick={clearCategories}
                style={{
                  fontSize: '0.75rem',
                  padding: '4px 10px',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(255, 255, 255, 0.05)',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  fontWeight: 500,
                }}
              >
                Clear
              </button>
            </div>

            {/* Manual Role Add Box */}
            <div
              style={{
                marginBottom: 14,
                padding: '12px 14px',
                borderRadius: 10,
                border: '1px solid rgba(99, 102, 241, 0.3)',
                background: 'rgba(99, 102, 241, 0.07)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Plus size={14} color="#a5b4fc" />
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#e0e7ff' }}>
                    Add Custom Job Role
                  </span>
                </div>
                <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                  e.g. Python Developer, DevOps, Cloud Engineer
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  placeholder="Enter custom job role (e.g. Python Developer)..."
                  value={newRoleInput}
                  onChange={(e) => {
                    setNewRoleInput(e.target.value);
                    if (roleError) setRoleError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomRole();
                    }
                  }}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: roleError ? '1px solid #f87171' : '1px solid var(--border-subtle)',
                    background: 'var(--bg-input)',
                    color: '#f8fafc',
                    fontSize: '0.85rem',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddCustomRole}
                  disabled={isAddingRole || !newRoleInput.trim()}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '8px 14px',
                    borderRadius: 8,
                    border: '1px solid rgba(99, 102, 241, 0.6)',
                    background: newRoleInput.trim()
                      ? 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)'
                      : 'rgba(99, 102, 241, 0.2)',
                    color: '#fff',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: newRoleInput.trim() ? 'pointer' : 'not-allowed',
                    whiteSpace: 'nowrap',
                    opacity: isAddingRole ? 0.7 : 1,
                    transition: 'all 0.15s ease',
                  }}
                >
                  <Plus size={14} />
                  {isAddingRole ? 'Adding...' : 'Add Role'}
                </button>
              </div>
              {roleError && (
                <div style={{ marginTop: 6, fontSize: '0.75rem', color: '#f87171', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <AlertCircle size={12} />
                  <span>{roleError}</span>
                </div>
              )}
              {roleSuccess && (
                <div style={{ marginTop: 6, fontSize: '0.75rem', color: '#34d399', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Check size={12} />
                  <span>{roleSuccess}</span>
                </div>
              )}
            </div>

            {/* Search Input for categories */}
            <div style={{ position: 'relative', marginBottom: 14 }}>
              <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: 10 }} />
              <input
                type="text"
                placeholder="Search categories..."
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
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

            {/* Category Chips Container */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                maxHeight: 260,
                overflowY: 'auto',
                padding: '4px',
              }}
            >
              {filteredCategories.map((cat) => {
                const isSelected = selectedCategories.includes(cat);
                const isCustom = customRoles.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 12px',
                      borderRadius: 8,
                      border: isSelected
                        ? '1px solid rgba(99, 102, 241, 0.6)'
                        : isCustom
                        ? '1px dashed rgba(99, 102, 241, 0.4)'
                        : '1px solid var(--border-subtle)',
                      background: isSelected ? 'rgba(99, 102, 241, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                      color: isSelected ? '#e0e7ff' : isCustom ? '#c7d2fe' : '#94a3b8',
                      fontSize: '0.8rem',
                      fontWeight: isSelected ? 600 : 500,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {isSelected ? <Check size={13} color="#818cf8" /> : null}
                    {cat}
                    {isCustom && (
                      <span
                        onClick={(e) => handleRemoveCustomRole(e, cat)}
                        title="Remove custom role"
                        style={{
                          marginLeft: 2,
                          display: 'flex',
                          alignItems: 'center',
                          color: '#f87171',
                          borderRadius: '50%',
                          padding: 2,
                        }}
                      >
                        <X size={12} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Location & Target Country */}
          <div className="glass-panel" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <Globe size={18} color="#34d399" />
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: '#f8fafc' }}>
                Location / Country
              </h2>
            </div>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: 12 }}>
              The scraper queries primary IT tech hubs and business districts for the selected country.
            </p>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 8,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-input)',
                color: '#f8fafc',
                fontSize: '0.9rem',
                fontWeight: 600,
                outline: 'none',
                textTransform: 'capitalize',
                cursor: 'pointer',
              }}
            >
              {supportedCountries.map((c) => (
                <option key={c} value={c} style={{ background: '#0f172a', color: '#fff' }}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right Column: Parameters and Tuning */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Scrape Parameters Card */}
          <div className="glass-panel" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
              <Sliders size={18} color="#a855f7" />
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: '#f8fafc' }}>
                Search & Freshness Tuning
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* Target Jobs Per Category */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#e2e8f0' }}>
                    Target Jobs Per Category
                  </label>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#818cf8' }}>
                    {jobsPerCategory} jobs
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={200}
                  step={5}
                  value={jobsPerCategory}
                  onChange={(e) => setJobsPerCategory(Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--primary)', cursor: 'pointer' }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b' }}>
                  <span>1 (Fast Test)</span>
                  <span>50</span>
                  <span>100</span>
                  <span>200</span>
                </div>
              </div>

              {/* Lookback Freshness Window */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#e2e8f0' }}>
                    Lookback Freshness (hours)
                  </label>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#34d399' }}>
                    {hoursOld} hours {hoursOld >= 24 ? `(${Math.round(hoursOld / 24)}d)` : ''}
                  </span>
                </div>
                <select
                  value={hoursOld}
                  onChange={(e) => setHoursOld(Number(e.target.value))}
                  style={{
                    width: '100%',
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
                  <option value={12}>Last 12 hours</option>
                  <option value={24}>Last 24 hours (1 day)</option>
                  <option value={48}>Last 48 hours (2 days)</option>
                  <option value={72}>Last 72 hours (3 days)</option>
                  <option value={168}>Last 168 hours (7 days)</option>
                  <option value={720}>Last 30 days</option>
                </select>
              </div>

              {/* Max Searches per platform */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#e2e8f0' }}>
                    Max Searches Per Platform
                  </label>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#f59e0b' }}>
                    {maxSearches} calls cap
                  </span>
                </div>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={maxSearches}
                  onChange={(e) => setMaxSearches(Math.max(1, Number(e.target.value)))}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-input)',
                    color: '#f8fafc',
                    fontSize: '0.85rem',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Options Toggles */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={includeJobLink}
                    onChange={(e) => setIncludeJobLink(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--primary)', cursor: 'pointer' }}
                  />
                  <div>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#f8fafc' }}>
                      Include Direct Job Link (25 columns)
                    </span>
                    <p style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      Appends original job posting URL as the 25th CSV column.
                    </p>
                  </div>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={sapTitleOnly}
                    onChange={(e) => setSapTitleOnly(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--primary)', cursor: 'pointer' }}
                  />
                  <div>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#f8fafc' }}>
                      SAP Title Filter Only
                    </span>
                    <p style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      Filters out any postings whose title does not explicitly mention SAP.
                    </p>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Platforms Selection Card */}
          <div className="glass-panel" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: '#f8fafc' }}>
                Job Board Platforms
              </h2>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                {selectedSites.length} of {ALL_SITES.length} active
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
              {ALL_SITES.map((site) => {
                const isChecked = selectedSites.includes(site.id);
                return (
                  <button
                    key={site.id}
                    type="button"
                    onClick={() => toggleSite(site.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: isChecked
                        ? `1px solid ${site.color}88`
                        : '1px solid var(--border-subtle)',
                      background: isChecked ? `${site.color}18` : 'rgba(15, 23, 42, 0.4)',
                      color: isChecked ? '#fff' : '#94a3b8',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {isChecked ? (
                      <CheckSquare size={16} color={site.color} />
                    ) : (
                      <Square size={16} color="#475569" />
                    )}
                    {site.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Submit Bar */}
      <div
        className="glass-panel"
        style={{
          padding: '16px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
          border: '1px solid rgba(99, 102, 241, 0.4)',
          background: 'linear-gradient(90deg, rgba(99, 102, 241, 0.1) 0%, rgba(168, 85, 247, 0.1) 100%)',
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#f8fafc' }}>
            Ready to initiate job scrape
          </div>
          <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            Will query {selectedSites.length} platforms across {selectedCategories.length} categories in {location.toUpperCase()}.
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || selectedCategories.length === 0 || selectedSites.length === 0}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 28px',
            borderRadius: 10,
            border: 'none',
            background: isSubmitting
              ? '#475569'
              : 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
            color: '#fff',
            fontWeight: 700,
            fontSize: '0.95rem',
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            boxShadow: '0 4px 16px rgba(99, 102, 241, 0.4)',
            transition: 'all 0.15s ease',
          }}
        >
          {isSubmitting ? (
            <>
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  border: '2px solid #fff',
                  borderTopColor: 'transparent',
                  animation: 'spin 1s linear infinite',
                }}
              />
              Submitting Task...
            </>
          ) : (
            <>
              <Play size={18} fill="#fff" />
              Start Scrape Task
            </>
          )}
        </button>
      </div>
    </form>
  );
};
