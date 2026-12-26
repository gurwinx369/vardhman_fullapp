/**
 * Data layer configuration.
 * This is the single switch that controls whether the app uses
 * mock data (default) or real backend APIs.
 */

const envFlag = process.env.EXPO_PUBLIC_USE_MOCK_DATA;
const isDev = typeof __DEV__ !== 'undefined' && __DEV__;

// Fail open to mock data only in development; production builds require explicit opt-in.
export const USE_MOCK_DATA =
  envFlag === undefined ? isDev : envFlag === 'true' || envFlag === '1';

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

export const REQUEST_TIMEOUT_MS = 15000;
