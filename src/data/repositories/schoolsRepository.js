/**
 * Schools Repository — stable interface.
 * Delegates to mock or remote based on EXPO_PUBLIC_USE_MOCK_DATA.
 */

import { USE_MOCK_DATA } from '../config';
import { schoolsRepository as mockRepo } from '../schoolsRepository';
import {
  get,
  getWithMeta,
  post,
  patch,
  del,
  uploadImageAsset,
  isRemoteHttpUrl,
} from '../../services/api/client';
import { ENDPOINTS } from '../../services/api/endpoints';
import { mapSchoolFromApi, mapSchoolToApi } from '../mappers/schoolMapper';

async function prepareSchoolPayload(payload) {
  const next = { ...payload };
  const rawLogo = next.logoUrl ?? next.logoUri;
  if (rawLogo && !isRemoteHttpUrl(rawLogo)) {
    next.logoUrl = await uploadImageAsset({ uri: rawLogo, folder: 'schools' });
  }
  return mapSchoolToApi(next);
}

const remoteRepo = {
  async list(params) {
    const data = await get(ENDPOINTS.SCHOOLS_LIST, params);
    return (Array.isArray(data) ? data : data?.items || []).map(mapSchoolFromApi);
  },

  async listWithMeta(params) {
    const { data, totalCount } = await getWithMeta(ENDPOINTS.SCHOOLS_LIST, params);
    const items = (Array.isArray(data) ? data : data?.items || []).map(mapSchoolFromApi);
    return { items, totalCount: totalCount ?? items.length };
  },

  async get(id) {
    const data = await get(ENDPOINTS.SCHOOLS_BY_ID(id));
    return mapSchoolFromApi(data);
  },

  async getById(id) {
    return this.get(id);
  },

  async create(payload) {
    const apiBody = await prepareSchoolPayload(payload);
    const data = await post(ENDPOINTS.SCHOOLS_CREATE, apiBody);
    return mapSchoolFromApi(data);
  },

  async update(id, payload) {
    const apiBody = await prepareSchoolPayload(payload);
    const data = await patch(ENDPOINTS.SCHOOLS_UPDATE(id), apiBody);
    return mapSchoolFromApi(data);
  },

  async delete(id) {
    await del(ENDPOINTS.SCHOOLS_DELETE(id));
    return true;
  },

  async remove(id) {
    return this.delete(id);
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
};

export const schoolsRepository = USE_MOCK_DATA ? enhancedMockRepo : remoteRepo;
