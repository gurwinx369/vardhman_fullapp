/**
 * Notification DTO Mapper.
 * Converts between backend API shape (NotificationDto) and UI model.
 */

import { formatShortTime } from '../../utils/format';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function deriveTargetRoute(type, category, meta) {
  const upperType = String(type || '').toUpperCase();
  const lowerCategory = String(category || '').toLowerCase();
  const orderId = meta && typeof meta.orderId === 'string' ? meta.orderId.trim() : '';

  if (upperType === 'NEW_ORDER' && UUID_REGEX.test(orderId)) {
    return `/orders/${orderId}?openPdf=1`;
  }
  if (orderId && UUID_REGEX.test(orderId) && (upperType.includes('ORDER') || lowerCategory === 'orders')) {
    return `/orders/${orderId}`;
  }
  if (upperType.includes('LOW_STOCK') || upperType.includes('STOCK') || lowerCategory === 'inventory') {
    return '/(tabs)/products?lowStock=1';
  }
  if (upperType.includes('EXCHANGE') || lowerCategory === 'exchanges') {
    return '/exchanges';
  }
  return null;
}

export function mapNotificationFromApi(dto) {
  if (!dto) return dto;
  const createdAt = dto.time ?? dto.createdAt ?? '';
  const formattedTime = createdAt ? formatShortTime(createdAt) : '';
  const meta =
    dto.meta && typeof dto.meta === 'object' && !Array.isArray(dto.meta) ? dto.meta : null;
  const type = dto.type ?? (dto.category || '').toUpperCase();
  const category = dto.category ?? '';
  return {
    id: dto.id ?? '',
    category,
    type,
    status: dto.read ? 'read' : 'unread',
    read: Boolean(dto.read),
    group: String(dto.group || 'TODAY').toUpperCase(),
    icon: dto.icon ?? 'notifications',
    iconType: dto.iconType ?? 'neutral',
    title: dto.title ?? '',
    createdAt,
    time: formattedTime || dto.time || '',
    timestamp: formattedTime || dto.timestamp || '',
    body: dto.body ?? '',
    description: dto.body ?? '',
    tags: Array.isArray(dto.tags) ? dto.tags : [],
    meta,
    targetRoute: dto.targetRoute ?? deriveTargetRoute(type, category, meta),
  };
}
