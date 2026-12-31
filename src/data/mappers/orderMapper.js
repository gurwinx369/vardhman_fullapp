/**
 * Order, Exchange, Inventory & Dashboard DTO Mapper.
 * Converts between backend API shape and Expo Admin UI model.
 */

import { ORDER_STATUS, ORDER_STATUS_LABELS } from '../../constants';
import { formatShortTime } from '../../utils/format';

function normalizeOrderStatus(status) {
  const raw = String(status || '').toLowerCase();
  if (raw === 'placed' || raw === 'new') return ORDER_STATUS.NEW;
  if (raw === 'out_for_delivery' || raw === 'out-for-delivery') return ORDER_STATUS.OUT_FOR_DELIVERY;
  return raw || ORDER_STATUS.NEW;
}

export function mapOrderFromApi(dto) {
  if (!dto) return dto;
  const status = normalizeOrderStatus(dto.status);
  return {
    id: dto.id ?? '',
    orderNumber: dto.orderNumber ?? dto.number ?? '',
    school: dto.school ?? dto.schoolShort ?? 'Universal',
    schoolFull: dto.schoolFull ?? dto.school ?? 'Universal',
    item: dto.item ?? dto.itemName ?? 'Uniform order',
    time: dto.time ? formatShortTime(dto.time) : '',
    createdAt: dto.time ?? dto.createdAt ?? '',
    amount: Number(dto.amount ?? dto.total) || 0,
    status,
    statusLabel: ORDER_STATUS_LABELS[status] || status,
  };
}

export function mapOrderDetailFromApi(dto) {
  if (!dto) return dto;
  const status = normalizeOrderStatus(dto.status);
  const items = Array.isArray(dto.items)
    ? dto.items.map((item) => ({
        id: item.id ?? '',
        variantId: item.variantId ?? '',
        name: item.name ?? item.nameSnapshot ?? 'Uniform item',
        nameSnapshot: item.nameSnapshot ?? item.name ?? '',
        image: item.imageSnapshot ?? item.image ?? null,
        size: String(item.size ?? ''),
        school: item.schoolSnapshot ?? item.school ?? 'Universal',
        price: Number(item.price) || 0,
        qty: Number(item.qty) || 1,
      }))
    : [];

  const events = Array.isArray(dto.events)
    ? dto.events.map((ev) => ({
        id: ev.id ?? '',
        status: normalizeOrderStatus(ev.status),
        note: ev.note ?? null,
        createdAt: ev.createdAt ?? '',
      }))
    : [];

  const firstSchool = items[0]?.school || 'Universal';

  return {
    id: dto.id ?? '',
    number: dto.number ?? '',
    status,
    statusLabel: ORDER_STATUS_LABELS[status] || status,
    school: dto.school ?? firstSchool,
    subtotal: Number(dto.subtotal) || 0,
    discount: Number(dto.discount) || 0,
    deliveryFee: Number(dto.deliveryFee) || 0,
    total: Number(dto.total) || 0,
    paymentMethod: dto.paymentMethod ?? 'cod',
    paymentStatus: dto.paymentStatus ?? 'pending',
    addressSnapshot: dto.addressSnapshot ?? null,
    couponCode: dto.couponCode ?? null,
    courier: dto.courier ?? null,
    trackingNumber: dto.trackingNumber ?? null,
    eta: dto.eta ?? null,
    cancelReason: dto.cancelReason ?? null,
    deliveryDateTime: dto.deliveryDateTime ?? null,
    adminContactPhone: dto.adminContactPhone ?? null,
    acceptedAt: dto.acceptedAt ?? null,
    rejectedAt: dto.rejectedAt ?? null,
    needsManualRefund: Boolean(dto.needsManualRefund),
    createdAt: dto.createdAt ?? '',
    updatedAt: dto.updatedAt ?? '',
    timeFormatted: dto.createdAt ? formatShortTime(dto.createdAt) : '',
    items,
    events,
  };
}

export function mapExchangeFromApi(dto) {
  if (!dto) return dto;
  return {
    id: dto.id ?? '',
    orderId: dto.orderId ?? '',
    orderNumber: dto.orderNumber ?? '',
    orderItemId: dto.orderItemId ?? '',
    originalVariantId: dto.originalVariantId ?? '',
    originalItemName: dto.originalItemName ?? '',
    originalSize: String(dto.originalSize ?? ''),
    requestedVariantId: dto.requestedVariantId ?? '',
    requestedProductName: dto.requestedProductName ?? '',
    requestedSize: String(dto.requestedSize ?? ''),
    requestedColor: dto.requestedColor ?? 'Default',
    qty: Number(dto.qty) || 1,
    reason: dto.reason ?? '',
    status: dto.status ?? 'requested',
    adminNote: dto.adminNote ?? null,
    restockReturned: Boolean(dto.restockReturned),
    customer: dto.customer ?? null,
    resolvedAt: dto.resolvedAt ?? null,
    createdAt: dto.createdAt ?? '',
    updatedAt: dto.updatedAt ?? '',
    timeFormatted: dto.createdAt ? formatShortTime(dto.createdAt) : '',
  };
}

export function mapLowStockFromApi(dto) {
  if (!dto) return dto;
  const unitsLeft = Number(dto.unitsLeft) || 0;
  const size = String(dto.size ?? '');
  return {
    id: dto.id ?? dto.variantId ?? '',
    variantId: dto.variantId ?? dto.id ?? '',
    name: dto.name ?? '',
    title: dto.name ?? '',
    school: dto.school ?? 'Universal',
    size,
    sizeInfo: size ? `Size ${size}` : '',
    unitsLeft,
    unitsLeftText: unitsLeft === 0 ? 'Out of stock' : `Only ${unitsLeft} left`,
  };
}

export function mapDashboardSummaryFromApi(dto) {
  if (!dto) return dto;
  return {
    ordersToday: Number(dto.ordersToday) || 0,
    ordersDiff: dto.ordersDiff ?? '',
    revenue: Number(dto.revenue) || 0,
    revenueDiff: dto.revenueDiff ?? '',
    activeSkus: Number(dto.activeSkus) || 0,
    schoolsCount: Number(dto.schoolsCount) || 0,
    lowStockCount: Number(dto.lowStockCount) || 0,
    targetPercent: Number(dto.targetPercent) || 0,
    actionItemsCount: Number(dto.actionItemsCount) || 0,
  };
}
