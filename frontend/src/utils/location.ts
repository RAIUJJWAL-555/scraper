/**
 * Indian state abbreviation to full name mapping.
 */
export const INDIAN_STATE_MAP: Record<string, string> = {
  AP: 'Andhra Pradesh',
  AR: 'Arunachal Pradesh',
  AS: 'Assam',
  BR: 'Bihar',
  CG: 'Chhattisgarh',
  CT: 'Chhattisgarh',
  CH: 'Chandigarh',
  DL: 'Delhi',
  GA: 'Goa',
  GJ: 'Gujarat',
  HR: 'Haryana',
  HP: 'Himachal Pradesh',
  JH: 'Jharkhand',
  JK: 'Jammu and Kashmir',
  KA: 'Karnataka',
  KL: 'Kerala',
  LA: 'Ladakh',
  MP: 'Madhya Pradesh',
  MH: 'Maharashtra',
  MN: 'Manipur',
  ML: 'Meghalaya',
  MZ: 'Mizoram',
  NL: 'Nagaland',
  OD: 'Odisha',
  OR: 'Odisha',
  PB: 'Punjab',
  PY: 'Puducherry',
  RJ: 'Rajasthan',
  SK: 'Sikkim',
  TN: 'Tamil Nadu',
  TS: 'Telangana',
  TG: 'Telangana',
  TR: 'Tripura',
  UK: 'Uttarakhand',
  UA: 'Uttarakhand',
  UP: 'Uttar Pradesh',
  WB: 'West Bengal',
};

const AMBIGUOUS_INTERNATIONAL_CODES = new Set(['UK', 'OR', 'GA', 'LA', 'AR']);

/**
 * Normalizes location strings to expand Indian state abbreviations into full names
 * while preserving city names, avoiding inventing cities, and preserving international locations.
 */
export function normalizeLocation(location?: string | null, country?: string | null): string {
  if (!location || typeof location !== 'string' || !location.trim()) {
    return '';
  }

  const rawParts = location
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  if (rawParts.length === 0) {
    return '';
  }

  const hasIndiaPart = rawParts.some((p) => ['india', 'in'].includes(p.toLowerCase()));
  const isIndiaCountry = Boolean(country && ['india', 'in'].includes(country.trim().toLowerCase()));
  const hasUnambiguousIndianState = rawParts.some((p) => {
    const code = p.toUpperCase().replace(/\./g, '');
    return code in INDIAN_STATE_MAP && !AMBIGUOUS_INTERNATIONAL_CODES.has(code);
  });

  const isIndia = hasIndiaPart || isIndiaCountry || hasUnambiguousIndianState;

  const normalized = rawParts.map((p) => {
    const code = p.toUpperCase().replace(/\./g, '');
    if (code in INDIAN_STATE_MAP) {
      if (isIndia || !AMBIGUOUS_INTERNATIONAL_CODES.has(code)) {
        return INDIAN_STATE_MAP[code];
      }
    }
    return p;
  });

  return normalized.join(', ');
}
