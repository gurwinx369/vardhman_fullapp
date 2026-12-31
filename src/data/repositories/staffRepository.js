/**
 * Staff Repository (Admin-only endpoints) — stable interface.
 */

import { USE_MOCK_DATA } from '../config';
import { getWithMeta, post, patch } from '../../services/api/client';
import { ENDPOINTS } from '../../services/api/endpoints';

const remoteRepo = {
  async list(params) {
    const { data, totalCount } = await getWithMeta(ENDPOINTS.STAFF_LIST, params);
    const items = Array.isArray(data) ? data : data?.items || [];
    return { items, totalCount: totalCount ?? items.length };
  },

  async invite(payload) {
    return post(ENDPOINTS.STAFF_CREATE, payload);
  },

  async update(id, payload) {
    return patch(ENDPOINTS.STAFF_UPDATE(id), payload);
  },

  async resetPassword(id, newPassword) {
    return post(ENDPOINTS.STAFF_RESET_PASSWORD(id), { newPassword });
  },
};

const mockRepo = {
  list: async () => ({ items: [], totalCount: 0 }),
  invite: async () => {
    throw new Error('Staff invite is handled in useAppStore during demo mode.');
  },
  update: async () => {
    throw new Error('Staff update is handled in useAppStore during demo mode.');
  },
  resetPassword: async () => {
    throw new Error('Password reset is handled in live backend mode.');
  },
};

export const staffRepository = USE_MOCK_DATA ? mockRepo : remoteRepo;
