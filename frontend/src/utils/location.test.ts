import { describe, expect, it } from 'vitest';
import { normalizeLocation } from './location';

describe('Location Normalization Utility', () => {
  it('expands all required Indian state abbreviations', () => {
    expect(normalizeLocation('KA, India')).toBe('Karnataka, India');
    expect(normalizeLocation('MH, India')).toBe('Maharashtra, India');
    expect(normalizeLocation('TS, India')).toBe('Telangana, India');
    expect(normalizeLocation('UP, India')).toBe('Uttar Pradesh, India');
    expect(normalizeLocation('TN, India')).toBe('Tamil Nadu, India');
    expect(normalizeLocation('AP, India')).toBe('Andhra Pradesh, India');
    expect(normalizeLocation('DL, India')).toBe('Delhi, India');
    expect(normalizeLocation('GJ, India')).toBe('Gujarat, India');
    expect(normalizeLocation('RJ, India')).toBe('Rajasthan, India');
    expect(normalizeLocation('HR, India')).toBe('Haryana, India');
    expect(normalizeLocation('PB, India')).toBe('Punjab, India');
    expect(normalizeLocation('WB, India')).toBe('West Bengal, India');
    expect(normalizeLocation('KL, India')).toBe('Kerala, India');
    expect(normalizeLocation('MP, India')).toBe('Madhya Pradesh, India');
    expect(normalizeLocation('BR, India')).toBe('Bihar, India');
    expect(normalizeLocation('OD, India')).toBe('Odisha, India');
    expect(normalizeLocation('OR, India')).toBe('Odisha, India');
    expect(normalizeLocation('JH, India')).toBe('Jharkhand, India');
    expect(normalizeLocation('CG, India')).toBe('Chhattisgarh, India');
    expect(normalizeLocation('UK, India')).toBe('Uttarakhand, India');
    expect(normalizeLocation('HP, India')).toBe('Himachal Pradesh, India');
    expect(normalizeLocation('GA, India')).toBe('Goa, India');
  });

  it('preserves city names when available', () => {
    expect(normalizeLocation('Bengaluru, KA, India')).toBe('Bengaluru, Karnataka, India');
    expect(normalizeLocation('Mumbai, MH, India')).toBe('Mumbai, Maharashtra, India');
    expect(normalizeLocation('Hyderabad, TS, India')).toBe('Hyderabad, Telangana, India');
    expect(normalizeLocation('Noida, UP, India')).toBe('Noida, Uttar Pradesh, India');
    expect(normalizeLocation('Chennai, TN, India')).toBe('Chennai, Tamil Nadu, India');
    expect(normalizeLocation('Gurugram, HR, India')).toBe('Gurugram, Haryana, India');
    expect(normalizeLocation('Pune, MH, India')).toBe('Pune, Maharashtra, India');
    expect(normalizeLocation('Kolkata, WB, India')).toBe('Kolkata, West Bengal, India');
    expect(normalizeLocation('Dehradun, UK, India')).toBe('Dehradun, Uttarakhand, India');
    expect(normalizeLocation('Panaji, GA, India')).toBe('Panaji, Goa, India');
  });

  it('expands state without inventing a city when only state is available', () => {
    expect(normalizeLocation('KA, India')).toBe('Karnataka, India');
    expect(normalizeLocation('MH, India')).toBe('Maharashtra, India');
    expect(normalizeLocation('TS, India')).toBe('Telangana, India');
    expect(normalizeLocation('UP, India')).toBe('Uttar Pradesh, India');
    expect(normalizeLocation('KA')).toBe('Karnataka');
    expect(normalizeLocation('MH')).toBe('Maharashtra');
  });

  it('safely handles missing, empty, or whitespace-only locations', () => {
    expect(normalizeLocation(null)).toBe('');
    expect(normalizeLocation(undefined)).toBe('');
    expect(normalizeLocation('')).toBe('');
    expect(normalizeLocation('   ')).toBe('');
  });

  it('preserves valid international locations', () => {
    expect(normalizeLocation('London, UK')).toBe('London, UK');
    expect(normalizeLocation('Bristol, UK')).toBe('Bristol, UK');
    expect(normalizeLocation('Atlanta, GA, USA')).toBe('Atlanta, GA, USA');
    expect(normalizeLocation('Portland, OR, USA')).toBe('Portland, OR, USA');
    expect(normalizeLocation('Singapore, Singapore')).toBe('Singapore, Singapore');
    expect(normalizeLocation('Toronto, Canada')).toBe('Toronto, Canada');
    expect(normalizeLocation('Paris, France')).toBe('Paris, France');
    expect(normalizeLocation('Sydney, Australia')).toBe('Sydney, Australia');
  });

  it('is idempotent when given already normalized locations', () => {
    expect(normalizeLocation('Bengaluru, Karnataka, India')).toBe('Bengaluru, Karnataka, India');
    expect(normalizeLocation('Karnataka, India')).toBe('Karnataka, India');
    expect(normalizeLocation('Mumbai, Maharashtra, India')).toBe('Mumbai, Maharashtra, India');
  });
});
