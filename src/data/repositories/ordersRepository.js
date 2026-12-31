/**
 * Orders, Exchanges, Inventory & Dashboard Repository — stable interface.
 * Delegates to mock or remote based on EXPO_PUBLIC_USE_MOCK_DATA.
 */

import { USE_MOCK_DATA } from '../config';
import { ordersRepository as mockRepo } from '../ordersRepository';
import { get, getWithMeta, post, patch, downloadAuthenticatedPdf } from '../../services/api/client';
import { ENDPOINTS } from '../../services/api/endpoints';
import {
  mapOrderFromApi,
  mapOrderDetailFromApi,
  mapExchangeFromApi,
  mapLowStockFromApi,
  mapDashboardSummaryFromApi,
} from '../mappers/orderMapper';

const remoteRepo = {
  async listRecent(params) {
    const data = await get(ENDPOINTS.ORDERS_RECENT, params);
    return (Array.isArray(data) ? data : data?.items || []).map(mapOrderFromApi);
  },

  async list(params) {
    const { data, totalCount } = await getWithMeta(ENDPOINTS.ORDERS_LIST, params);
    const items = (Array.isArray(data) ? data : data?.items || []).map(mapOrderDetailFromApi);
    return { items, totalCount: totalCount ?? items.length };
  },

  async getById(id) {
    const data = await get(ENDPOINTS.ORDERS_BY_ID(id));
    return mapOrderDetailFromApi(data);
  },

  async openInvoicePdf(id, orderNumber) {
    const safeNumber = String(orderNumber || id).replace(/[^A-Za-z0-9._-]/g, '');
    return downloadAuthenticatedPdf({
      path: ENDPOINTS.ORDERS_INVOICE(id),
      filename: `invoice-${safeNumber || 'order'}.pdf`,
    });
  },

  async updateStatus(id, payload) {
    const apiStatus = payload?.status === 'new' ? 'placed' : payload?.status;
    const body = { ...payload, status: apiStatus };
    const data = await patch(ENDPOINTS.ORDERS_STATUS(id), body);
    return mapOrderDetailFromApi(data);
  },

  async acceptOrder(id, payload) {
    const data = await post(ENDPOINTS.ORDERS_ACCEPT(id), payload);
    return mapOrderDetailFromApi(data);
  },

  async rejectOrder(id, payload) {
    const data = await post(ENDPOINTS.ORDERS_REJECT(id), payload);
    return mapOrderDetailFromApi(data);
  },

  async refund(id, payload) {
    return post(ENDPOINTS.ORDERS_REFUND(id), payload);
  },

  async listExchanges(params) {
    const { data, totalCount } = await getWithMeta(ENDPOINTS.EXCHANGES_LIST, params);
    const items = (Array.isArray(data) ? data : data?.items || []).map(mapExchangeFromApi);
    return { items, totalCount: totalCount ?? items.length };
  },

  async updateExchangeStatus(id, payload) {
    const data = await patch(ENDPOINTS.EXCHANGES_UPDATE(id), payload);
    return mapExchangeFromApi(data);
  },

  async listLowStock(params) {
    const data = await get(ENDPOINTS.ORDERS_LOW_STOCK, params);
    return (Array.isArray(data) ? data : data?.items || []).map(mapLowStockFromApi);
  },

  async getDashboardSummary() {
    const data = await get(ENDPOINTS.DASHBOARD_SUMMARY);
    return mapDashboardSummaryFromApi(data);
  },
};

const enhancedMockRepo = {
  ...mockRepo,
  openInvoicePdf: async () => {
    throw new Error('Invoice PDF preview is available when connected to the live backend.');
  },
  acceptOrder: async () => {
    throw new Error('Accept order requires the live backend.');
  },
  rejectOrder: async () => {
    throw new Error('Reject order requires the live backend.');
  },
};

export const ordersRepository = USE_MOCK_DATA ? enhancedMockRepo : remoteRepo;
