import { create } from 'zustand';
import { USE_MOCK_DATA } from '@/data/config';
import { demoAuthService } from '@/demo';
import {
  post,
  get,
  getAccessToken,
  getRefreshToken,
  setAuthTokens,
  clearAuthTokens,
  setSessionExpiredHandler,
} from '@/services/api/client';
import { ENDPOINTS } from '@/services/api/endpoints';
import {
  registerDevicePushToken,
  unregisterDevicePushToken,
} from '@/services/pushNotifications';

const ALLOWED_PORTAL_ROLES = new Set(['admin', 'staff']);

function assertPortalRole(user) {
  if (!user || !ALLOWED_PORTAL_ROLES.has(user.role)) {
    throw new Error('This portal is restricted to Vardhman staff and admin accounts.');
  }
}

/**
 * Auth Store — dual mode:
 * - USE_MOCK_DATA=true: in-memory demo auth (no backend / network calls)
 * - USE_MOCK_DATA=false: real JWT auth via /api/v1/auth/* + expo-secure-store
 */
export const useAuthStore = create((set) => {
  if (!USE_MOCK_DATA) {
    setSessionExpiredHandler(() => {
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        authError: 'Your session expired. Please sign in again.',
      });
    });
  }

  return {
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: !USE_MOCK_DATA,
    authError: null,

    hydrate: async () => {
      if (USE_MOCK_DATA) {
        set({ isLoading: false });
        return;
      }

      set({ isLoading: true });
      const storedToken = await getAccessToken();
      if (!storedToken) {
        set({ user: null, token: null, isAuthenticated: false, isLoading: false });
        return;
      }

      try {
        const me = await get(ENDPOINTS.AUTH_ME);
        const user = me?.user || me;
        assertPortalRole(user);
        const latestToken = (await getAccessToken()) || storedToken;
        set({
          user,
          token: latestToken,
          isAuthenticated: true,
          isLoading: false,
          authError: null,
        });
        registerDevicePushToken();
      } catch (_) {
        await clearAuthTokens();
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoading: false,
        });
      }
    },

    login: async (identifier, password) => {
      set({ authError: null });
      if (USE_MOCK_DATA) {
        try {
          const { user, token } = demoAuthService.loginWithCredentials(identifier, password);
          set({
            user,
            token,
            isAuthenticated: true,
            isLoading: false,
            authError: null,
          });
          return user;
        } catch (err) {
          const message = err?.message || 'Unable to sign in.';
          set({ authError: message });
          throw err;
        }
      }

      try {
        const res = await post(ENDPOINTS.AUTH_LOGIN, {
          username: String(identifier || '').trim().toLowerCase(),
          password: String(password || ''),
        });
        const user = res?.user;
        assertPortalRole(user);

        const token = res?.token || res?.accessToken || null;
        const refreshToken = res?.refreshToken || null;
        if (!token) {
          throw new Error('Authentication response did not include an access token.');
        }

        await setAuthTokens({ token, refreshToken });
        set({
          user,
          token,
          isAuthenticated: true,
          isLoading: false,
          authError: null,
        });
        registerDevicePushToken();
        return user;
      } catch (err) {
        await clearAuthTokens();
        const message = err?.message || 'Invalid username or password.';
        set({ authError: message, isAuthenticated: false, user: null, token: null });
        throw err;
      }
    },

    loginAsDemo: async (role = 'admin') => {
      if (!USE_MOCK_DATA) {
        throw new Error('Demo sign-in is disabled when connected to the live backend.');
      }
      const { user, token } = demoAuthService.loginAsRole(role);
      set({
        user,
        token,
        isAuthenticated: true,
        isLoading: false,
        authError: null,
      });
      return user;
    },

    logout: async () => {
      if (!USE_MOCK_DATA) {
        await unregisterDevicePushToken();
        try {
          const refreshToken = await getRefreshToken();
          await post(ENDPOINTS.AUTH_LOGOUT, refreshToken ? { refreshToken } : {});
        } catch (_) {
          // Always clear local session even if server logout fails
        }
        await clearAuthTokens();
      }
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        authError: null,
      });
    },

    clearError: () => set({ authError: null }),
  };
});
