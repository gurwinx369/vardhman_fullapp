/**
 * Notification DTO Mapper.
 * Converts between backend API shape (NotificationDto) and UI model.
 */

import { formatShortTime } from '../../utils/format';

export function mapNotificationFromApi(dto) {
  if (!dto) return dto;
  const createdAt = dto.time ?? dto.createdAt ?? '';
  const formattedTime = createdAt ? formatShortTime(createdAt) : '';
  return {
    id: dto.id ?? '',
    category: dto.category ?? '',
    type: dto.type ?? (dto.category || '').toUpperCase(),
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
  };
}
