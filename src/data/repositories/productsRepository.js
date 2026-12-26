/**
 * Products Repository — stable interface.
 * Delegates to mock or remote based on EXPO_PUBLIC_USE_MOCK_DATA.
 */

import { USE_MOCK_DATA } from '../config';
import { productsRepository as mockRepo } from '../productsRepository';
import {
  get,
  getWithMeta,
  post,
  patch,
  del,
  ensureUploadedImageUrls,
} from '../../services/api/client';
import { ENDPOINTS } from '../../services/api/endpoints';
import { mapProductFromApi, mapProductToApi } from '../mappers/productMapper';

async function prepareProductPayload(payload) {
  const next = { ...payload };
  if (Array.isArray(next.photos) && next.photos.length > 0) {
    next.photos = await ensureUploadedImageUrls(next.photos, 'products');
  }
  return mapProductToApi(next);
}

const remoteRepo = {
  async list(params) {
    const data = await get(ENDPOINTS.PRODUCTS_LIST, params);
    return (Array.isArray(data) ? data : data?.items || []).map(mapProductFromApi);
  },

  async listWithMeta(params) {
    const { data, totalCount } = await getWithMeta(ENDPOINTS.PRODUCTS_LIST, params);
    const items = (Array.isArray(data) ? data : data?.items || []).map(mapProductFromApi);
    return { items, totalCount: totalCount ?? items.length };
  },

  async get(id) {
    const data = await get(ENDPOINTS.PRODUCTS_BY_ID(id));
    return mapProductFromApi(data);
  },

  async getById(id) {
    return this.get(id);
  },

  async create(payload) {
    const apiBody = await prepareProductPayload(payload);
    const data = await post(ENDPOINTS.PRODUCTS_CREATE, apiBody);
    return mapProductFromApi(data);
  },

  async update(id, payload) {
    const apiBody = await prepareProductPayload(payload);
    const data = await patch(ENDPOINTS.PRODUCTS_UPDATE(id), apiBody);
    return mapProductFromApi(data);
  },

  async delete(id) {
    await del(ENDPOINTS.PRODUCTS_DELETE(id));
    return true;
  },

  async remove(id) {
    return this.delete(id);
  },

  async adjustStock(variantId, { delta, reason = 'Manual adjustment' }) {
    return post(ENDPOINTS.STOCK_ADJUST(variantId), {
      delta: Number.parseInt(delta, 10),
      reason: String(reason || 'Manual adjustment').trim(),
    });
  },

  async publish(id) {
    const data = await patch(ENDPOINTS.PRODUCTS_UPDATE(id), { draft: false });
    return mapProductFromApi(data);
  },
};

const enhancedMockRepo = {
  ...mockRepo,
  listWithMeta: async (params) => {
    const items = await mockRepo.list(params);
    return { items, totalCount: items.length };
  },
  getById: (id) => mockRepo.get(id),
  remove: (id) => mockRepo.delete(id),
  adjustStock: async () => {
    throw new Error('Stock adjustments are handled in useAppStore during demo mode.');
  },
  publish: (id) => mockRepo.update(id, { draft: false }),
};

export const productsRepository = USE_MOCK_DATA ? enhancedMockRepo : remoteRepo;
