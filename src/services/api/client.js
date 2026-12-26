/**
 * Centralized API client for all remote data calls.
 *
 * Features:
 * - Base URL from EXPO_PUBLIC_API_BASE_URL (HTTPS enforced outside dev)
 * - Request timeout (configurable)
 * - JSON handling & X-Total-Count metadata extraction
 * - Access + refresh token storage in expo-secure-store
 * - Single-flight token refresh on 401 before firing session-expired callback
 * - Presigned direct-to-object-storage image upload helper
 * - Normalized error objects { code, message, status, details }
 * - Retry-safe GET helper
 */

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { File, UploadType } from 'expo-file-system';
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from '../../data/config';
import { ENDPOINTS } from './endpoints';

export const AUTH_TOKEN_KEY = 'vardhman_auth_token';
export const AUTH_REFRESH_TOKEN_KEY = 'vardhman_refresh_token';

const NO_REFRESH_PATHS = new Set([
  ENDPOINTS.AUTH_LOGIN,
  ENDPOINTS.AUTH_REFRESH,
  ENDPOINTS.AUTH_LOGOUT,
]);

function buildBaseUrl() {
  if (!API_BASE_URL) {
    throw {
      code: 'CONFIG_ERROR',
      message: 'EXPO_PUBLIC_API_BASE_URL is not configured.',
      status: 0,
      details: null,
    };
  }
  const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
  if (!isDev && !API_BASE_URL.startsWith('https://')) {
    throw {
      code: 'INSECURE_BASE_URL',
      message: 'Production API_BASE_URL must use HTTPS.',
      status: 0,
      details: null,
    };
  }
  return API_BASE_URL;
}

/** @type {(() => void) | null} */
let onSessionExpired = null;

/** @type {Promise<string | null> | null} */
let refreshInFlight = null;

/**
 * Register a callback that fires when auth cannot be recovered after 401.
 * @param {(() => void) | null} handler
 */
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

/**
 * Build a normalized error from a failed response or exception.
 */
function buildError(response, error, body) {
  if (error && error.name === 'AbortError') {
    return { code: 'TIMEOUT', message: 'Request timed out', status: 0, details: null };
  }
  if (error && !response) {
    return { code: 'NETWORK', message: error.message || 'Network error', status: 0, details: null };
  }
  const status = response?.status || 0;
  const serverMsg = body?.message || body?.error || response?.statusText || 'Unknown error';
  const serverCode = body?.code || `HTTP_${status}`;
  return { code: serverCode, message: serverMsg, status, details: body?.details || null };
}

export async function getAccessToken() {
  try {
    return await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
  } catch (_) {
    return null;
  }
}

export async function getRefreshToken() {
  try {
    return await SecureStore.getItemAsync(AUTH_REFRESH_TOKEN_KEY);
  } catch (_) {
    return null;
  }
}

export async function setAuthTokens({ token, refreshToken }) {
  try {
    if (token) {
      await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
    }
    if (refreshToken) {
      await SecureStore.setItemAsync(AUTH_REFRESH_TOKEN_KEY, refreshToken);
    }
  } catch (_) {
    // Non-fatal on environments without native keystore (e.g. web preview)
  }
}

export async function clearAuthTokens() {
  try {
    await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
    await SecureStore.deleteItemAsync(AUTH_REFRESH_TOKEN_KEY);
  } catch (_) {
    // Ignore storage cleanup errors
  }
}

async function performTokenRefresh() {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;

  const url = `${buildBaseUrl()}${ENDPOINTS.AUTH_REFRESH}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ refreshToken }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!response.ok) {
      await clearAuthTokens();
      return null;
    }

    const body = await response.json();
    const nextAccess = body?.token || body?.accessToken || null;
    const nextRefresh = body?.refreshToken || refreshToken;
    if (!nextAccess) {
      await clearAuthTokens();
      return null;
    }

    await setAuthTokens({ token: nextAccess, refreshToken: nextRefresh });
    return nextAccess;
  } catch (_) {
    clearTimeout(timer);
    return null;
  }
}

function tryRefreshTokensOnce() {
  if (!refreshInFlight) {
    refreshInFlight = performTokenRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

/**
 * Core request function that returns both parsed JSON data and response metadata.
 * @param {string} path - Relative path (e.g. /api/v1/admin/products)
 * @param {Object} [options]
 * @returns {Promise<{ data: *, totalCount: number | null, status: number }>}
 */
export async function requestWithMeta(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    params,
    timeout = REQUEST_TIMEOUT_MS,
    _retried = false,
  } = options;

  let url = `${buildBaseUrl()}${path}`;
  if (params) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, String(v));
    });
    const qsStr = qs.toString();
    if (qsStr) url += `?${qsStr}`;
  }

  const token = await getAccessToken();

  const reqHeaders = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...headers,
  };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  let response = null;
  let responseBody = null;

  try {
    response = await fetch(url, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    throw buildError(null, err, null);
  }

  clearTimeout(timer);

  try {
    const text = await response.text();
    responseBody = text ? JSON.parse(text) : null;
  } catch (_) {
    responseBody = null;
  }

  if (response.status === 401 && !_retried && !NO_REFRESH_PATHS.has(path)) {
    const refreshedToken = await tryRefreshTokensOnce();
    if (refreshedToken) {
      return requestWithMeta(path, { ...options, _retried: true });
    }
    await clearAuthTokens();
    if (onSessionExpired) onSessionExpired();
    throw buildError(response, null, responseBody);
  }

  if (response.status === 401) {
    if (!NO_REFRESH_PATHS.has(path) && onSessionExpired) {
      onSessionExpired();
    }
    throw buildError(response, null, responseBody);
  }

  if (!response.ok) {
    throw buildError(response, null, responseBody);
  }

  const totalHeader = response.headers?.get?.('x-total-count');
  const parsedTotal =
    totalHeader !== null && totalHeader !== undefined && totalHeader !== ''
      ? Number.parseInt(totalHeader, 10)
      : null;

  return {
    data: responseBody,
    totalCount: Number.isNaN(parsedTotal) ? null : parsedTotal,
    status: response.status,
  };
}

/**
 * Core request function returning parsed JSON body directly.
 */
export async function request(path, options = {}) {
  const { data } = await requestWithMeta(path, options);
  return data;
}

/**
 * GET helper (retry-safe). Retries once on network or timeout error.
 */
export async function get(path, params) {
  try {
    return await request(path, { method: 'GET', params });
  } catch (err) {
    if (err.code === 'NETWORK' || err.code === 'TIMEOUT') {
      return await request(path, { method: 'GET', params });
    }
    throw err;
  }
}

/**
 * GET helper returning `{ data, totalCount }` (reads X-Total-Count).
 */
export async function getWithMeta(path, params) {
  try {
    return await requestWithMeta(path, { method: 'GET', params });
  } catch (err) {
    if (err.code === 'NETWORK' || err.code === 'TIMEOUT') {
      return await requestWithMeta(path, { method: 'GET', params });
    }
    throw err;
  }
}

export async function post(path, body) {
  return request(path, { method: 'POST', body });
}

export async function put(path, body) {
  return request(path, { method: 'PUT', body });
}

export async function patch(path, body) {
  return request(path, { method: 'PATCH', body });
}

export async function del(path) {
  return request(path, { method: 'DELETE' });
}

function inferImageContentType(uri) {
  const clean = String(uri || '').split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export function isRemoteHttpUrl(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value.trim());
}

function detectImageMimeFromBytes(bytes) {
  if (!bytes || bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

/**
 * Uploads a local image asset to object storage via backend presigned URL.
 * Uses native expo-file-system binary upload on Android/iOS so file:// and
 * content:// URIs never suffer from RN fetch().blob() "File not found" issues.
 * Validates real JPEG/PNG/WebP magic bytes BEFORE requesting a presigned URL.
 * If `uri` is already an http(s) URL, returns it unchanged.
 */
export async function uploadImageAsset({ uri, folder, contentType, sizeBytes }) {
  if (!uri) {
    throw new Error('Image URI is required for upload.');
  }
  const trimmed = String(uri).trim();
  if (isRemoteHttpUrl(trimmed)) {
    return trimmed;
  }

  let bytes;
  let nativeFile = null;

  if (Platform.OS === 'web') {
    const localResponse = await fetch(trimmed);
    if (!localResponse.ok) {
      throw new Error(`Could not read selected image (${localResponse.status}).`);
    }
    bytes = new Uint8Array(await localResponse.arrayBuffer());
  } else {
    nativeFile = new File(trimmed);
    if (!nativeFile.exists) {
      throw new Error('Selected image file could not be found on device.');
    }
    bytes = new Uint8Array(await nativeFile.arrayBuffer());
  }

  const detectedMime = detectImageMimeFromBytes(bytes);
  if (!detectedMime) {
    throw new Error('Selected file is not a valid JPEG, PNG, or WebP image.');
  }

  const allowedType =
    detectedMime ||
    (contentType === 'image/png' || contentType === 'image/webp' || contentType === 'image/jpeg'
      ? contentType
      : inferImageContentType(trimmed));
  const resolvedSize = bytes.byteLength > 0 ? bytes.byteLength : Number(sizeBytes) || 0;

  const presigned = await post(ENDPOINTS.UPLOADS_PRESIGN, {
    folder,
    contentType: allowedType,
    sizeBytes: resolvedSize,
  });

  const uploadHeaders = presigned.headers || { 'Content-Type': allowedType };

  if (nativeFile) {
    const uploadResult = await nativeFile.upload(presigned.uploadUrl, {
      httpMethod: 'PUT',
      uploadType: UploadType.BINARY_CONTENT,
      headers: uploadHeaders,
    });
    if (uploadResult.status < 200 || uploadResult.status >= 300) {
      throw {
        code: 'UPLOAD_FAILED',
        message: `Image upload failed with status ${uploadResult.status}.`,
        status: uploadResult.status,
        details: null,
      };
    }
  } else {
    const uploadRes = await fetch(presigned.uploadUrl, {
      method: 'PUT',
      headers: uploadHeaders,
      body: bytes,
    });
    if (!uploadRes.ok) {
      throw {
        code: 'UPLOAD_FAILED',
        message: `Image upload failed with status ${uploadRes.status}.`,
        status: uploadRes.status,
        details: null,
      };
    }
  }

  return presigned.fileUrl;
}

export async function ensureUploadedImageUrls(uris, folder) {
  if (!Array.isArray(uris) || uris.length === 0) return [];
  const results = [];
  for (const uri of uris) {
    if (!uri) continue;
    if (isRemoteHttpUrl(uri)) {
      results.push(String(uri).trim());
    } else {
      const fileUrl = await uploadImageAsset({ uri, folder });
      results.push(fileUrl);
    }
  }
  return results;
}
