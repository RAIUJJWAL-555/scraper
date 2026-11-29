import React, { useState, useEffect } from 'react';
import {
  AlertCircle,
  Check,
  CheckSquare,
  Globe,
  Layers,
  MapPin,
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
  const [roleKeywordsMap, setRoleKeywordsMap] = useState<Record<string, string[]>>(() => {
    return storage.get<Record<string, string[]>>('jobspy_role_keywords', {});
  });
  const [newRoleInput, setNewRoleInput] = useState<string>('');
  const [newRoleKeywords, setNewRoleKeywords] = useState<string>('');
  const [isAddingRole, setIsAddingRole] = useState<boolean>(false);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [roleSuccess, setRoleSuccess] = useState<string | null>(null);

  // Custom Locations state
  const [customLocations, setCustomLocations] = useState<string[]>(() => {
    return storage.get<string[]>('jobspy_custom_locations', []);
  });
  const [newLocationInput, setNewLocationInput] = useState<string>('');
  const [isAddingLocation, setIsAddingLocation] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationSuccess, setLocationSuccess] = useState<string | null>(null);

  // Custom Cities state
  const [customCitiesMap, setCustomCitiesMap] = useState<Record<string, string[]>>(() => {
    return storage.get<Record<string, string[]>>('jobspy_custom_cities', {});
  });
  const [newCityInput, setNewCityInput] = useState<string>('');
  const [isAddingCity, setIsAddingCity] = useState<boolean>(false);
  const [cityError, setCityError] = useState<string | null>(null);
  const [citySuccess, setCitySuccess] = useState<string | null>(null);
  const [allConfiguredCities, setAllConfiguredCities] = useState<Record<string, string[]>>({});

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

  // Fetch initial configured cities on mount
  useEffect(() => {
    api.getCities()
      .then((cities) => setAllConfiguredCities(cities))
      .catch(() => {});
  }, []);

  // Background sync any saved custom roles, locations, and cities with backend on mount
  useEffect(() => {
    if (customRoles.length > 0) {
      customRoles.forEach((role) => {
        const kws = roleKeywordsMap[role] || [];
        api.addCustomModule(role, kws).catch(() => {});
      });
    }
    if (customLocations.length > 0) {
      customLocations.forEach((loc) => {
        api.addCustomLocation(loc).catch(() => {});
      });
    }
    if (Object.keys(customCitiesMap).length > 0) {
      Object.entries(customCitiesMap).forEach(([cntry, cList]) => {
        if (cList.length > 0) {
          api.addCustomCity(cntry, cList.join(', ')).catch(() => {});
        }
      });
    }
  }, []);

  const allAvailableModules = Array.from(
    new Set([...supportedModules, ...customRoles])
  );

  const allAvailableCountries = Array.from(
    new Set([...supportedCountries, ...customLocations.map((l) => l.toLowerCase())])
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

    const kwList = newRoleKeywords
      .split(',')
      .map((k) => k.trim())
      .filter((k) => k.length > 0);

    setRoleError(null);
    setIsAddingRole(true);
    try {
      // Register with backend including keywords
      const res = await api.addCustomModule(trimmed, kwList);
      const canonicalName = res.name || trimmed;

      setCustomRoles((prev) => {
        const next = prev.includes(canonicalName) ? prev : [...prev, canonicalName];
        storage.set('jobspy_custom_roles', next);
        return next;
      });

      if (kwList.length > 0) {
        setRoleKeywordsMap((prev) => {
          const next = { ...prev, [canonicalName]: kwList };
          storage.set('jobspy_role_keywords', next);
          return next;
        });
      }

      // Automatically select the new role
      setSelectedCategories((prev) =>
        prev.includes(canonicalName) ? prev : [...prev, canonicalName]
      );

      setNewRoleInput('');
      setNewRoleKeywords('');
      const kwMsg = kwList.length > 0 ? ` with ${kwList.length} keywords` : '';
      setRoleSuccess(`Added "${canonicalName}"${kwMsg}!`);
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
    setRoleKeywordsMap((prev) => {
      const next = { ...prev };
      delete next[cat];
      storage.set('jobspy_role_keywords', next);
      return next;
    });
    setSelectedCategories((prev) => prev.filter((c) => c !== cat));
  };

  const handleAddCustomLocation = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newLocationInput.trim();
    if (!trimmed) {
      setLocationError('Please enter a location name (e.g. Germany, Bangalore, Dubai).');
      return;
    }
    if (trimmed.length < 2) {
      setLocationError('Location must be at least 2 characters long.');
      return;
    }

    setLocationError(null);
    setIsAddingLocation(true);
    try {
      const res = await api.addCustomLocation(trimmed);
      const canonicalName = (res.name || trimmed).toLowerCase();

      setCustomLocations((prev) => {
        const next = prev.includes(canonicalName) ? prev : [...prev, canonicalName];
        storage.set('jobspy_custom_locations', next);
        return next;
      });

      // Automatically select the new location
      setLocation(canonicalName);

      setNewLocationInput('');
      setLocationSuccess(`Added "${canonicalName.toUpperCase()}"!`);
      setTimeout(() => setLocationSuccess(null), 3500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not register location with backend';
      setLocationError(msg);
    } finally {
      setIsAddingLocation(false);
    }
  };

  const handleRemoveCustomLocation = (e: React.MouseEvent, loc: string) => {
    e.stopPropagation();
    const locLower = loc.toLowerCase();
    setCustomLocations((prev) => {
      const next = prev.filter((l) => l.toLowerCase() !== locLower);
      storage.set('jobspy_custom_locations', next);
      return next;
    });
    if (location.toLowerCase() === locLower) {
      setLocation('india');
    }
  };

  const handleAddCustomCity = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const effectiveCountry = location.trim().toLowerCase();
    const trimmedCity = newCityInput.trim();
    if (!effectiveCountry) {
      setCityError('Please select a target country first.');
      return;
    }
    if (!trimmedCity) {
      setCityError('Please enter city name(s) (e.g. Pune, Indore, Berlin).');
      return;
    }
    if (trimmedCity.length < 2) {
      setCityError('City name must be at least 2 characters long.');
      return;
    }

    setCityError(null);
    setIsAddingCity(true);
    try {
      const res = await api.addCustomCity(effectiveCountry, trimmedCity);
      const addedList =
        res.added && res.added.length > 0
          ? res.added
          : trimmedCity.split(',').map((c) => c.trim()).filter((c) => c.length > 0);

      setCustomCitiesMap((prev) => {
        const prevList = prev[effectiveCountry] || [];
        const nextList = Array.from(new Set([...addedList, ...prevList]));
        const next = { ...prev, [effectiveCountry]: nextList };
        storage.set('jobspy_custom_cities', next);
        return next;
      });

      setAllConfiguredCities((prev) => ({
        ...prev,
        [effectiveCountry]: res.cities,
      }));

      setNewCityInput('');
      setCitySuccess(`Added "${addedList.join(', ')}" to ${effectiveCountry.toUpperCase()}!`);
      setTimeout(() => setCitySuccess(null), 3500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not add city to country';
      setCityError(msg);
    } finally {
      setIsAddingCity(false);
    }
  };

  const handleRemoveCustomCity = (country: string, city: string) => {
    const cLower = country.toLowerCase();
    setCustomCitiesMap((prev) => {
      const prevList = prev[cLower] || [];
      const nextList = prevList.filter((c) => c.toLowerCase() !== city.toLowerCase());
      const next = { ...prev, [cLower]: nextList };
      storage.set('jobspy_custom_cities', next);
      return next;
    });

    setAllConfiguredCities((prev) => {
      const prevList = prev[cLower] || [];
      return {
        ...prev,
        [cLower]: prevList.filter((c) => c.toLowerCase() !== city.toLowerCase()),
      };
    });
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
                <Layers size={18} color="#d97706" />
                <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Target Modules & Categories
                </h2>
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#b45309', background: 'rgba(245, 158, 11, 0.12)', padding: '3px 10px', borderRadius: 9999 }}>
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
                  padding: '5px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(245, 158, 11, 0.4)',
                  background: 'rgba(251, 191, 36, 0.15)',
                  color: '#92400e',
                  cursor: 'pointer',
                  fontWeight: 700,
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                SAP Modules
              </button>
              <button
                type="button"
                onClick={selectAllCategories}
                style={{
                  fontSize: '0.75rem',
                  padding: '5px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(255, 255, 255, 0.65)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                Select All ({allAvailableModules.length})
              </button>
              <button
                type="button"
                onClick={clearCategories}
                style={{
                  fontSize: '0.75rem',
                  padding: '5px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(255, 255, 255, 0.65)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                Clear
              </button>
            </div>

            {/* Manual Role Add Box */}
            <div
              style={{
                marginBottom: 16,
                padding: '14px 16px',
                borderRadius: 14,
                border: '1px solid rgba(245, 158, 11, 0.3)',
                background: 'rgba(251, 191, 36, 0.12)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Plus size={14} color="#b45309" />
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#78350f' }}>
                    Add Custom Job Role
                  </span>
                </div>
                <span style={{ fontSize: '0.72rem', color: '#92400e', fontWeight: 500 }}>
                  e.g. Python Developer, DevOps, Cloud Engineer
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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
                      padding: '9px 14px',
                      borderRadius: 10,
                      border: roleError ? '1px solid #ef4444' : '1px solid #cbd5e1',
                      background: 'rgba(255, 255, 255, 0.75)',
                      color: 'var(--text-primary)',
                      fontSize: '0.85rem',
                      outline: 'none',
                      boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.05)',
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
                      padding: '8px 16px',
                      borderRadius: 10,
                      border: 'none',
                      background: newRoleInput.trim()
                        ? 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)'
                        : 'rgba(245, 158, 11, 0.3)',
                      color: '#0f172a',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: newRoleInput.trim() ? 'pointer' : 'not-allowed',
                      whiteSpace: 'nowrap',
                      opacity: isAddingRole ? 0.7 : 1,
                      boxShadow: newRoleInput.trim() ? 'var(--shadow-pill)' : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <Plus size={14} />
                    {isAddingRole ? 'Adding...' : 'Add Role'}
                  </button>
                </div>

                {/* Role Keywords Input */}
                <input
                  type="text"
                  placeholder="Role keywords (comma-separated, e.g. django, fastapi, flask, pandas)..."
                  value={newRoleKeywords}
                  onChange={(e) => setNewRoleKeywords(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomRole();
                    }
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 14px',
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    background: 'rgba(255, 255, 255, 0.75)',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    outline: 'none',
                    boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.04)',
                  }}
                />
              </div>
              {roleError && (
                <div style={{ marginTop: 6, fontSize: '0.75rem', color: '#dc2626', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <AlertCircle size={12} />
                  <span>{roleError}</span>
                </div>
              )}
              {roleSuccess && (
                <div style={{ marginTop: 6, fontSize: '0.75rem', color: '#059669', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Check size={12} />
                  <span>{roleSuccess}</span>
                </div>
              )}
            </div>

            {/* Search Input for categories */}
            <div style={{ position: 'relative', marginBottom: 14 }}>
              <Search size={15} color="#64748b" style={{ position: 'absolute', left: 12, top: 11 }} />
              <input
                type="text"
                placeholder="Search categories..."
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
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
                      borderRadius: 9999,
                      border: isSelected
                        ? '1px solid #f59e0b'
                        : isCustom
                        ? '1px dashed #d97706'
                        : '1px solid var(--border-subtle)',
                      background: isSelected
                        ? 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)'
                        : 'rgba(255, 255, 255, 0.65)',
                      color: isSelected ? '#0f172a' : isCustom ? '#b45309' : 'var(--text-secondary)',
                      fontSize: '0.8rem',
                      fontWeight: isSelected ? 700 : 500,
                      cursor: 'pointer',
                      boxShadow: isSelected ? 'var(--shadow-pill)' : 'var(--shadow-sm)',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {isSelected ? <Check size={13} color="#0f172a" strokeWidth={3} /> : null}
                    {cat}
                    {isCustom && (
                      <span
                        onClick={(e) => handleRemoveCustomRole(e, cat)}
                        title="Remove custom role"
                        style={{
                          marginLeft: 2,
                          display: 'flex',
                          alignItems: 'center',
                          color: '#dc2626',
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
              <Globe size={18} color="#059669" />
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Location / Country
              </h2>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
              The scraper queries primary IT tech hubs and business districts for the selected country or custom location.
            </p>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                background: 'rgba(255, 255, 255, 0.75)',
                color: 'var(--text-primary)',
                fontSize: '0.9rem',
                fontWeight: 600,
                outline: 'none',
                textTransform: 'capitalize',
                cursor: 'pointer',
                boxShadow: 'var(--shadow-sm)',
                marginBottom: 16,
              }}
            >
              {allAvailableCountries.map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()}{customLocations.some(l => l.toLowerCase() === c.toLowerCase()) ? ' (Custom)' : ''}
                </option>
              ))}
            </select>

            {/* Custom Location Input & Quick-Add */}
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.45)',
                borderRadius: 12,
                padding: '12px 14px',
                border: '1px dashed #cbd5e1',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <Plus size={14} color="#059669" />
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Add Custom Location / Hub
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  placeholder="e.g. Germany, Singapore, Tokyo, Dubai..."
                  value={newLocationInput}
                  onChange={(e) => {
                    setNewLocationInput(e.target.value);
                    if (locationError) setLocationError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomLocation();
                    }
                  }}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: 'rgba(255, 255, 255, 0.75)',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    outline: 'none',
                    boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.04)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleAddCustomLocation()}
                  disabled={isAddingLocation || !newLocationInput.trim()}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 8,
                    border: 'none',
                    background: isAddingLocation || !newLocationInput.trim()
                      ? '#cbd5e1'
                      : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: isAddingLocation || !newLocationInput.trim() ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    boxShadow: 'var(--shadow-sm)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Plus size={14} />
                  <span>{isAddingLocation ? 'Adding...' : 'Add'}</span>
                </button>
              </div>

              {locationError && (
                <div style={{ marginTop: 6, fontSize: '0.75rem', color: '#dc2626', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <AlertCircle size={12} />
                  <span>{locationError}</span>
                </div>
              )}
              {locationSuccess && (
                <div style={{ marginTop: 6, fontSize: '0.75rem', color: '#059669', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Check size={12} />
                  <span>{locationSuccess}</span>
                </div>
              )}

              {/* Added Custom Locations List */}
              {customLocations.length > 0 && (
                <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {customLocations.map((loc) => {
                    const isCurrent = location.toLowerCase() === loc.toLowerCase();
                    return (
                      <span
                        key={loc}
                        onClick={() => setLocation(loc.toLowerCase())}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 10px',
                          borderRadius: 9999,
                          border: isCurrent ? '1px solid #059669' : '1px solid #cbd5e1',
                          background: isCurrent ? '#ecfdf5' : 'rgba(255, 255, 255, 0.7)',
                          color: isCurrent ? '#047857' : '#334155',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <span style={{ textTransform: 'capitalize' }}>{loc}</span>
                        <span
                          role="button"
                          title="Remove custom location"
                          onClick={(e) => handleRemoveCustomLocation(e, loc)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 14,
                            height: 14,
                            borderRadius: '50%',
                            background: 'rgba(0,0,0,0.06)',
                            color: '#64748b',
                            cursor: 'pointer',
                          }}
                        >
                          <X size={10} />
                        </span>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Custom Cities Manager for Country */}
            <div
              style={{
                marginTop: 14,
                background: 'rgba(255, 255, 255, 0.45)',
                borderRadius: 12,
                padding: '12px 14px',
                border: '1px dashed #cbd5e1',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MapPin size={14} color="#2563eb" />
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Add City to {location.toUpperCase()}
                  </span>
                </div>
                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
                  Targeted IT hubs
                </span>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  placeholder="e.g. Pune, Indore, Berlin, Munich..."
                  value={newCityInput}
                  onChange={(e) => {
                    setNewCityInput(e.target.value);
                    if (cityError) setCityError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomCity();
                    }
                  }}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    background: 'rgba(255, 255, 255, 0.75)',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    outline: 'none',
                    boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.04)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleAddCustomCity()}
                  disabled={isAddingCity || !newCityInput.trim()}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 8,
                    border: 'none',
                    background: isAddingCity || !newCityInput.trim()
                      ? '#cbd5e1'
                      : 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                    color: '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: isAddingCity || !newCityInput.trim() ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    boxShadow: 'var(--shadow-sm)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Plus size={14} />
                  <span>{isAddingCity ? 'Adding...' : 'Add City'}</span>
                </button>
              </div>

              {cityError && (
                <div style={{ marginTop: 6, fontSize: '0.75rem', color: '#dc2626', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <AlertCircle size={12} />
                  <span>{cityError}</span>
                </div>
              )}
              {citySuccess && (
                <div style={{ marginTop: 6, fontSize: '0.75rem', color: '#059669', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Check size={12} />
                  <span>{citySuccess}</span>
                </div>
              )}

              {/* Display of cities for selected country */}
              {(() => {
                const cKey = location.toLowerCase();
                const defaultList = allConfiguredCities[cKey] || [];
                const userList = customCitiesMap[cKey] || [];
                const mergedCities = Array.from(new Set([...userList, ...defaultList]));

                if (mergedCities.length === 0) return null;

                return (
                  <div style={{ marginTop: 10 }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#64748b', marginBottom: 5 }}>
                      Active IT hubs for {location.toUpperCase()}:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, maxHeight: 110, overflowY: 'auto' }}>
                      {mergedCities.map((c) => {
                        const isCustom = userList.some((u) => u.toLowerCase() === c.toLowerCase());
                        return (
                          <span
                            key={c}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '3px 8px',
                              borderRadius: 9999,
                              border: isCustom ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                              background: isCustom ? '#eff6ff' : 'rgba(255, 255, 255, 0.7)',
                              color: isCustom ? '#1d4ed8' : '#475569',
                              fontSize: '0.72rem',
                              fontWeight: isCustom ? 700 : 500,
                            }}
                          >
                            <span>{c}</span>
                            {isCustom && (
                              <span
                                role="button"
                                title={`Remove ${c}`}
                                onClick={() => handleRemoveCustomCity(location, c)}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  width: 13,
                                  height: 13,
                                  borderRadius: '50%',
                                  background: 'rgba(0,0,0,0.08)',
                                  color: '#64748b',
                                  cursor: 'pointer',
                                }}
                              >
                                <X size={9} />
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Right Column: Parameters and Tuning */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Scrape Parameters Card */}
          <div className="glass-panel" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
              <Sliders size={18} color="#d97706" />
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Search & Freshness Tuning
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* Target Jobs Per Category */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Target Jobs Per Category
                  </label>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#b45309' }}>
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
                  style={{ width: '100%', accentColor: '#f59e0b', cursor: 'pointer' }}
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
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Lookback Freshness (hours)
                  </label>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#059669' }}>
                    {hoursOld} hours {hoursOld >= 24 ? `(${Math.round(hoursOld / 24)}d)` : ''}
                  </span>
                </div>
                <select
                  value={hoursOld}
                  onChange={(e) => setHoursOld(Number(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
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
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Max Searches Per Platform
                  </label>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#b45309' }}>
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
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    background: 'rgba(255, 255, 255, 0.75)',
                    color: 'var(--text-primary)',
                    fontSize: '0.85rem',
                    outline: 'none',
                    boxShadow: 'var(--shadow-sm)',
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
                    style={{ width: 16, height: 16, accentColor: '#f59e0b', cursor: 'pointer' }}
                  />
                  <div>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Include Direct Job Link (25 columns)
                    </span>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Appends original job posting URL as the 25th CSV column.
                    </p>
                  </div>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={sapTitleOnly}
                    onChange={(e) => setSapTitleOnly(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: '#f59e0b', cursor: 'pointer' }}
                  />
                  <div>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      SAP Title Filter Only
                    </span>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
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
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Job Board Platforms
              </h2>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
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
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: isChecked
                        ? `1px solid ${site.color}`
                        : '1px solid var(--border-subtle)',
                      background: isChecked ? `${site.color}15` : 'rgba(255, 255, 255, 0.65)',
                      color: isChecked ? 'var(--text-primary)' : 'var(--text-secondary)',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      textAlign: 'left',
                      boxShadow: isChecked ? 'var(--shadow-sm)' : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {isChecked ? (
                      <CheckSquare size={16} color={site.color} />
                    ) : (
                      <Square size={16} color="#94a3b8" />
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
          padding: '18px 26px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
          border: '1px solid rgba(245, 158, 11, 0.4)',
          background: 'linear-gradient(90deg, rgba(251, 191, 36, 0.12) 0%, rgba(245, 158, 11, 0.08) 100%)',
          borderRadius: 20,
        }}
      >
        <div>
          <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
            Ready to initiate job scrape
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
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
            borderRadius: 9999,
            border: 'none',
            background: isSubmitting
              ? '#cbd5e1'
              : 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
            color: '#0f172a',
            fontWeight: 800,
            fontSize: '0.95rem',
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            boxShadow: 'var(--shadow-pill)',
            transition: 'all 0.18s ease',
          }}
        >
          {isSubmitting ? (
            <>
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  border: '2px solid #0f172a',
                  borderTopColor: 'transparent',
                  animation: 'spin 1s linear infinite',
                }}
              />
              Submitting Task...
            </>
          ) : (
            <>
              <Play size={18} fill="#0f172a" color="#0f172a" />
              Start Scrape Task
            </>
          )}
        </button>
      </div>
    </form>
  );
};
