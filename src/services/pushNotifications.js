import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { USE_MOCK_DATA } from '@/data/config';
import { post, del } from '@/services/api/client';
import { ENDPOINTS } from '@/services/api/endpoints';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let cachedToken = null;

function isExpoGo() {
  return Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient';
}

async function loadNotificationsModule() {
  if (USE_MOCK_DATA || isExpoGo() || Platform.OS === 'web') return null;
  try {
    return await import('expo-notifications');
  } catch {
    return null;
  }
}

export async function registerDevicePushToken() {
  const Notifications = await loadNotificationsModule();
  if (!Notifications) return null;

  try {
    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }
    if (finalStatus !== 'granted') return null;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Order Alerts',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
      });
    }

    // Use native FCM/APNs device push token for Firebase Admin SDK
    const tokenRes = await Notifications.getDevicePushTokenAsync();
    const rawToken = typeof tokenRes?.data === 'string' ? tokenRes.data.trim() : '';
    if (rawToken.length < 16) return null;

    await post(ENDPOINTS.DEVICES_PUSH_TOKEN, {
      token: rawToken,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      deviceLabel: `Vardhman Admin (${Platform.OS})`,
    });
    cachedToken = rawToken;
    return rawToken;
  } catch {
    // Non-fatal: app stays usable without FCM credentials / dev build
    return null;
  }
}

export async function unregisterDevicePushToken() {
  if (USE_MOCK_DATA || !cachedToken) return;
  const tokenToRemove = cachedToken;
  cachedToken = null;
  try {
    await del(ENDPOINTS.DEVICES_PUSH_TOKEN, { token: tokenToRemove });
  } catch {
    // Non-fatal on logout
  }
}

export function resolvePushRoute(data) {
  if (!data || typeof data !== 'object') return null;
  const orderId = typeof data.orderId === 'string' ? data.orderId.trim() : '';
  if (!UUID_REGEX.test(orderId)) return null;
  if (data.action === 'OPEN_PDF' || data.type === 'NEW_ORDER') {
    return `/orders/${orderId}?openPdf=1`;
  }
  return `/orders/${orderId}`;
}

let lastHandledResponseId = null;

export function attachPushNotificationTapListener(onRoute) {
  let subscription = null;
  let cancelled = false;

  const handleResponse = (response) => {
    if (!response) return;
    const responseId = response?.notification?.request?.identifier ?? null;
    if (responseId && responseId === lastHandledResponseId) return;
    const route = resolvePushRoute(response?.notification?.request?.content?.data);
    if (route) {
      lastHandledResponseId = responseId;
      onRoute(route);
    }
  };

  (async () => {
    const Notifications = await loadNotificationsModule();
    if (!Notifications || cancelled) return;

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });

    // Handle cold-start tap when app was launched directly from a push notification
    try {
      const initialResponse = await Notifications.getLastNotificationResponseAsync();
      if (!cancelled && initialResponse) handleResponse(initialResponse);
    } catch {
      // Non-fatal
    }

    subscription = Notifications.addNotificationResponseReceivedListener(handleResponse);
  })();

  return () => {
    cancelled = true;
    subscription?.remove?.();
  };
}
