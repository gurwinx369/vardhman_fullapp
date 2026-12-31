/**
 * API Endpoints — canonical paths matching backend/openapi.yaml & product_scope/3.apis.md.
 * No screen or component should ever reference these directly.
 */

function encodeId(id) {
  if (id === undefined || id === null || String(id).trim() === '') {
    throw new Error('Invalid resource identifier');
  }
  return encodeURIComponent(String(id).trim());
}

export const ENDPOINTS = {
  // Auth
  AUTH_LOGIN: '/api/v1/auth/login',
  AUTH_REFRESH: '/api/v1/auth/refresh',
  AUTH_LOGOUT: '/api/v1/auth/logout',
  AUTH_ME: '/api/v1/auth/me',

  // Uploads (Admin)
  UPLOADS_PRESIGN: '/api/v1/admin/uploads/presign',

  // Products (Admin)
  PRODUCTS_LIST: '/api/v1/admin/products',
  PRODUCTS_BY_ID: (id) => `/api/v1/admin/products/${encodeId(id)}`,
  PRODUCTS_CREATE: '/api/v1/admin/products',
  PRODUCTS_UPDATE: (id) => `/api/v1/admin/products/${encodeId(id)}`,
  PRODUCTS_DELETE: (id) => `/api/v1/admin/products/${encodeId(id)}`,

  // Schools (Admin)
  SCHOOLS_LIST: '/api/v1/admin/schools',
  SCHOOLS_BY_ID: (id) => `/api/v1/admin/schools/${encodeId(id)}`,
  SCHOOLS_CREATE: '/api/v1/admin/schools',
  SCHOOLS_UPDATE: (id) => `/api/v1/admin/schools/${encodeId(id)}`,
  SCHOOLS_DELETE: (id) => `/api/v1/admin/schools/${encodeId(id)}`,

  // Inventory & Dashboard (Admin)
  STOCK_ADJUST: (variantId) => `/api/v1/admin/variants/${encodeId(variantId)}/stock-adjustments`,
  ORDERS_LOW_STOCK: '/api/v1/admin/inventory/low-stock',
  DASHBOARD_SUMMARY: '/api/v1/admin/dashboard/summary',

  // Orders & After-Sale (Admin)
  ORDERS_RECENT: '/api/v1/admin/orders/recent',
  ORDERS_LIST: '/api/v1/admin/orders',
  ORDERS_BY_ID: (id) => `/api/v1/admin/orders/${encodeId(id)}`,
  ORDERS_STATUS: (id) => `/api/v1/admin/orders/${encodeId(id)}/status`,
  ORDERS_ACCEPT: (id) => `/api/v1/admin/orders/${encodeId(id)}/accept`,
  ORDERS_REJECT: (id) => `/api/v1/admin/orders/${encodeId(id)}/reject`,
  ORDERS_INVOICE: (id) => `/api/v1/orders/${encodeId(id)}/invoice`,
  ORDERS_REFUND: (id) => `/api/v1/admin/orders/${encodeId(id)}/refund`,
  EXCHANGES_LIST: '/api/v1/admin/exchanges',
  EXCHANGES_UPDATE: (id) => `/api/v1/admin/exchanges/${encodeId(id)}`,

  // Staff (Admin-only)
  STAFF_LIST: '/api/v1/admin/staff',
  STAFF_CREATE: '/api/v1/admin/staff',
  STAFF_UPDATE: (id) => `/api/v1/admin/staff/${encodeId(id)}`,
  STAFF_RESET_PASSWORD: (id) => `/api/v1/admin/staff/${encodeId(id)}/reset-password`,

  // Serviceable Pincodes (Bathinda)
  PINCODES_PUBLIC: '/api/v1/serviceable-pincodes',
  PINCODES_ADMIN: '/api/v1/admin/serviceable-pincodes',
  PINCODES_UPDATE: (pincode) => `/api/v1/admin/serviceable-pincodes/${encodeId(pincode)}`,

  // Notifications (Admin)
  NOTIFICATIONS_LIST: '/api/v1/admin/notifications',
  NOTIFICATIONS_MARK_READ: (id) => `/api/v1/admin/notifications/${encodeId(id)}/read`,
  NOTIFICATIONS_MARK_ALL_READ: '/api/v1/admin/notifications/mark-all-read',

  // Devices (Push Tokens)
  DEVICES_PUSH_TOKEN: '/api/v1/devices/push-token',
};
