import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  Alert,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '@/theme';
import { AppHeader } from '@/components/layout';
import { Card, StatusBadge, Button, FormField, BottomSheet } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { ordersRepository } from '@/data/repositories';
import { USE_MOCK_DATA } from '@/data/config';
import { ALLOWED_ORDER_NEXT, ORDER_STATUS_LABELS } from '@/constants';
import { formatINR, formatShortTime } from '@/utils/format';

export default function OrderDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const orderId = params.id ? String(params.id) : '';
  const autoOpenPdf = params.openPdf === '1';

  const allOrders = useAppStore((s) => s.allOrders);
  const fetchOrderById = useAppStore((s) => s.fetchOrderById);
  const updateOrderStatus = useAppStore((s) => s.updateOrderStatus);
  const acceptOrder = useAppStore((s) => s.acceptOrder);
  const rejectOrder = useAppStore((s) => s.rejectOrder);

  const cachedOrder = useMemo(() => {
    const found = allOrders.find((o) => String(o.id) === orderId);
    return found ? { ...found, timeFormatted: formatShortTime(found.createdAt) } : null;
  }, [allOrders, orderId]);

  const [fetchedOrder, setFetchedOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const autoOpenedRef = useRef(false);

  const order = useMemo(() => {
    if (fetchedOrder && String(fetchedOrder.id) === orderId) {
      return { ...fetchedOrder, timeFormatted: formatShortTime(fetchedOrder.createdAt) };
    }
    if (cachedOrder) return cachedOrder;
    return null;
  }, [cachedOrder, fetchedOrder, orderId]);

  useEffect(() => {
    autoOpenedRef.current = false;
    setFetchedOrder(null);
    setLoadFailed(false);
  }, [orderId]);

  const loadOrder = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (USE_MOCK_DATA || !orderId) return;
      if (isRefresh) setRefreshing(true);
      else setLoadingOrder(true);
      setLoadFailed(false);
      try {
        const res = await fetchOrderById(orderId);
        if (res) setFetchedOrder(res);
        else setLoadFailed(true);
      } catch (_) {
        if (!cachedOrder) setLoadFailed(true);
        else if (isRefresh) {
          Alert.alert('Refresh Failed', 'Could not refresh order details.');
        }
      } finally {
        if (isRefresh) setRefreshing(false);
        else setLoadingOrder(false);
      }
    },
    [orderId, fetchOrderById, cachedOrder]
  );

  useEffect(() => {
    if (USE_MOCK_DATA || !orderId) return;
    loadOrder({ isRefresh: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const [targetStatus, setTargetStatus] = useState(null);
  const [courier, setCourier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [eta, setEta] = useState('');
  const [note, setNote] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryTime, setDeliveryTime] = useState('17:00');
  const [sheetError, setSheetError] = useState('');
  const [updating, setUpdating] = useState(false);
  const [openingPdf, setOpeningPdf] = useState(false);

  const handleOpenPdf = useCallback(async () => {
    if (!order || openingPdf) return;
    setOpeningPdf(true);
    try {
      await ordersRepository.openInvoicePdf(order.id, order.number);
    } catch (err) {
      Alert.alert('PDF Unavailable', err?.message || 'Could not open order invoice PDF.');
    } finally {
      setOpeningPdf(false);
    }
  }, [order, openingPdf]);

  useEffect(() => {
    if (autoOpenPdf && order && !autoOpenedRef.current && !USE_MOCK_DATA) {
      autoOpenedRef.current = true;
      handleOpenPdf();
    }
  }, [autoOpenPdf, order, handleOpenPdf]);

  const openStatusUpdate = (nextStatus) => {
    setTargetStatus(nextStatus);
    setCourier(order?.courier || '');
    setTrackingNumber(order?.trackingNumber || '');
    setEta(order?.eta || '');
    setNote('');
    setCancelReason('');
    setSheetError('');
    if (nextStatus === 'accepted') {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      setDeliveryDate(tomorrow.toISOString().slice(0, 10));
      setDeliveryTime('17:00');
    } else {
      setDeliveryDate('');
      setDeliveryTime('17:00');
    }
  };

  const handleConfirmStatus = async () => {
    if (!order || !targetStatus) return;

    setSheetError('');
    if (targetStatus === 'accepted' && !USE_MOCK_DATA) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate.trim()) || !/^\d{2}:\d{2}$/.test(deliveryTime.trim())) {
        setSheetError('Use YYYY-MM-DD for date and HH:MM (24-hour IST) for time.');
        return;
      }
      const parsedDate = new Date(`${deliveryDate.trim()}T${deliveryTime.trim()}:00+05:30`);
      if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
        setSheetError('Delivery date & time must be in the future.');
        return;
      }
    } else if (targetStatus === 'rejected') {
      if (cancelReason.trim().length < 3) {
        setSheetError('Enter a rejection reason (at least 3 characters).');
        return;
      }
    }

    setUpdating(true);
    try {
      let updated;
      if (targetStatus === 'accepted') {
        const parsedDate = !USE_MOCK_DATA
          ? new Date(`${deliveryDate.trim()}T${deliveryTime.trim()}:00+05:30`)
          : new Date(Date.now() + 24 * 60 * 60 * 1000);
        updated = await acceptOrder(order.id, {
          deliveryDateTime: parsedDate.toISOString(),
          ...(note.trim() ? { note: note.trim() } : {}),
        });
      } else if (targetStatus === 'rejected') {
        updated = await rejectOrder(order.id, { reason: cancelReason.trim() });
      } else {
        const payload = { status: targetStatus };
        if (courier.trim()) payload.courier = courier.trim();
        if (trackingNumber.trim()) payload.trackingNumber = trackingNumber.trim();
        if (eta.trim()) payload.eta = eta.trim();
        if (note.trim()) payload.note = note.trim();
        if (targetStatus === 'cancelled' && cancelReason.trim()) {
          payload.cancelReason = cancelReason.trim();
        }
        updated = await updateOrderStatus(order.id, payload);
      }

      setFetchedOrder(updated);
      setTargetStatus(null);
      Alert.alert(
        'Status Updated',
        `Order #${updated.number} moved to ${ORDER_STATUS_LABELS[updated.status] || updated.status}.`
      );
    } catch (err) {
      setSheetError(err?.message || 'Could not update order status.');
    } finally {
      setUpdating(false);
    }
  };

  const nextStatuses = order ? ALLOWED_ORDER_NEXT[order.status] || [] : [];
  const addr = order?.addressSnapshot;

  return (
    <View style={styles.screen}>
      <AppHeader
        title={order ? `Order #${order.number}` : 'Order Detail'}
        subtitle={
          order
            ? `Placed ${order.timeFormatted}${USE_MOCK_DATA ? ' • Demo' : ''}`
            : loadingOrder
            ? 'Loading...'
            : 'Not found'
        }
        showBack
      />

      {!order ? (
        <View style={styles.centerBox}>
          {loadingOrder && !loadFailed ? (
            <>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.metaLine}>Loading order details...</Text>
            </>
          ) : (
            <>
              <Text style={styles.errorText}>
                {loadFailed
                  ? 'Could not load order details.'
                  : USE_MOCK_DATA
                    ? 'Demo order not found.'
                    : 'Order not found.'}
              </Text>
              {loadFailed && !USE_MOCK_DATA && (
                <Button
                  title="RETRY"
                  onPress={() => loadOrder({ isRefresh: false })}
                  size="sm"
                  style={{ marginTop: 12 }}
                />
              )}
              <Button
                title="BACK TO ORDERS"
                onPress={() => router.replace('/orders')}
                variant={loadFailed && !USE_MOCK_DATA ? 'outline' : 'primary'}
                size="sm"
                style={{ marginTop: 8 }}
              />
            </>
          )}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 24 },
          ]}
          refreshControl={
            !USE_MOCK_DATA ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadOrder({ isRefresh: true })}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            ) : undefined
          }
        >
          {/* Summary */}
          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Status &amp; Payment</Text>
              <StatusBadge
                status={order.status}
                onPress={() =>
                  router.push({ pathname: '/orders', params: { status: order.status } })
                }
              />
            </View>
            <Text style={styles.metaLine}>
              Payment: {order.paymentMethod.toUpperCase()} • {order.paymentStatus.toUpperCase()}
            </Text>
            {order.courier ? (
              <Text style={styles.metaLine}>
                Courier: {order.courier}
                {order.trackingNumber ? ` (${order.trackingNumber})` : ''}
              </Text>
            ) : null}
            {order.eta ? <Text style={styles.metaLine}>ETA: {order.eta}</Text> : null}
            {order.deliveryDateTime ? (
              <Text style={styles.metaLine}>
                Scheduled Delivery: {formatShortTime(order.deliveryDateTime)}
              </Text>
            ) : null}
            {order.adminContactPhone ? (
              <Text style={styles.metaLine}>Contact Shown: {order.adminContactPhone}</Text>
            ) : null}
            {order.needsManualRefund ? (
              <Text style={styles.cancelText}>Manual refund review required</Text>
            ) : null}
            {order.cancelReason ? (
              <Text style={styles.cancelText}>
                {order.status === 'rejected' ? 'Reject reason' : 'Cancel reason'}: {order.cancelReason}
              </Text>
            ) : null}

            {nextStatuses.length > 0 && (
              <View style={styles.actionRow}>
                {nextStatuses.map((st) => (
                  <Button
                    key={st}
                    title={
                      st === 'accepted'
                        ? 'ACCEPT ORDER'
                        : st === 'rejected'
                        ? 'REJECT ORDER'
                        : `MARK ${ORDER_STATUS_LABELS[st]?.toUpperCase() || st.toUpperCase()}`
                    }
                    onPress={() => openStatusUpdate(st)}
                    variant={st === 'cancelled' || st === 'rejected' ? 'outline' : 'primary'}
                    size="sm"
                    style={styles.statusBtn}
                  />
                ))}
              </View>
            )}

            <Button
              title={openingPdf ? 'OPENING PDF...' : 'VIEW ORDER PDF'}
              onPress={handleOpenPdf}
              variant="outline"
              size="sm"
              loading={openingPdf}
              disabled={openingPdf}
              style={{ marginTop: 10 }}
            />
          </Card>

          {/* Address */}
          {addr && (
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Delivery Address</Text>
              <Text style={styles.boldLine}>{addr.name}</Text>
              <Text style={styles.metaLine}>
                {addr.line}, {addr.city}, {addr.state} - {addr.pincode}
              </Text>
              {addr.phone ? <Text style={styles.metaLine}>Phone: {addr.phone}</Text> : null}
            </Card>
          )}

          {/* Items */}
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Items ({order.items.length})</Text>
            {order.items.map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.boldLine}>{item.name}</Text>
                  <Text style={styles.metaLine}>
                    {item.school} • Size {item.size} × {item.qty}
                  </Text>
                </View>
                <Text style={styles.boldLine}>{formatINR(item.price * item.qty)}</Text>
              </View>
            ))}

            <View style={styles.totalsWrap}>
              <View style={styles.rowBetween}>
                <Text style={styles.metaLine}>Subtotal</Text>
                <Text style={styles.metaLine}>{formatINR(order.subtotal)}</Text>
              </View>
              {order.discount > 0 && (
                <View style={styles.rowBetween}>
                  <Text style={styles.metaLine}>Discount ({order.couponCode || 'Coupon'})</Text>
                  <Text style={styles.discountText}>-{formatINR(order.discount)}</Text>
                </View>
              )}
              <View style={styles.rowBetween}>
                <Text style={styles.metaLine}>Delivery Fee</Text>
                <Text style={styles.metaLine}>{formatINR(order.deliveryFee)}</Text>
              </View>
              <View style={[styles.rowBetween, styles.totalFinalRow]}>
                <Text style={styles.sectionTitle}>Total</Text>
                <Text style={styles.totalAmount}>{formatINR(order.total)}</Text>
              </View>
            </View>
          </Card>

          {/* Timeline */}
          {order.events?.length > 0 && (
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Order Timeline</Text>
              {order.events.map((ev) => (
                <View key={ev.id} style={styles.eventRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.eventStatus}>
                      {ORDER_STATUS_LABELS[ev.status] || ev.status}
                    </Text>
                    {ev.note ? <Text style={styles.metaLine}>{ev.note}</Text> : null}
                  </View>
                  <Text style={styles.eventTime}>{formatShortTime(ev.createdAt)}</Text>
                </View>
              ))}
            </Card>
          )}
        </ScrollView>
      )}

      <BottomSheet
        visible={Boolean(targetStatus)}
        onClose={() => {
          if (!updating) setTargetStatus(null);
        }}
        dismissDisabled={updating}
        title={
          targetStatus === 'accepted'
            ? 'Accept Order'
            : targetStatus === 'rejected'
            ? 'Reject Order'
            : `Move to ${ORDER_STATUS_LABELS[targetStatus] || targetStatus}`
        }
      >
        <View style={{ paddingBottom: 12 }}>
          {sheetError ? (
            <Text style={[styles.cancelText, { marginTop: 0, marginBottom: 10 }]}>
              {sheetError}
            </Text>
          ) : null}

          {targetStatus === 'accepted' && !USE_MOCK_DATA && (
            <>
              <FormField
                label="Delivery Date (YYYY-MM-DD, IST)"
                value={deliveryDate}
                onChangeText={(v) => {
                  setDeliveryDate(v);
                  if (sheetError) setSheetError('');
                }}
                keyboardType="numbers-and-punctuation"
                maxLength={10}
                placeholder="2026-12-31"
              />
              <FormField
                label="Delivery Time (HH:MM, 24h IST)"
                value={deliveryTime}
                onChangeText={(v) => {
                  setDeliveryTime(v);
                  if (sheetError) setSheetError('');
                }}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                placeholder="17:00"
              />
            </>
          )}

          {targetStatus === 'shipped' && (
            <>
              <FormField
                label="Courier Name (Optional)"
                value={courier}
                onChangeText={setCourier}
                placeholder="e.g. Delhivery / Local Runner"
              />
              <FormField
                label="Tracking Number (Optional)"
                value={trackingNumber}
                onChangeText={setTrackingNumber}
                placeholder="e.g. TRK-12345"
              />
              <FormField
                label="ETA (Optional)"
                value={eta}
                onChangeText={setEta}
                placeholder="e.g. Tomorrow by 5 PM"
              />
            </>
          )}

          {(targetStatus === 'cancelled' || targetStatus === 'rejected') && (
            <FormField
              label={targetStatus === 'rejected' ? 'Rejection Reason (Required)' : 'Cancel Reason'}
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder={
                targetStatus === 'rejected'
                  ? 'e.g. Out of stock for selected size'
                  : 'e.g. Customer requested cancellation'
              }
            />
          )}

          {targetStatus !== 'rejected' && (
            <FormField
              label="Note (Optional)"
              value={note}
              onChangeText={setNote}
              placeholder="Internal / timeline note"
            />
          )}

          <Button
            title={
              updating
                ? 'UPDATING...'
                : targetStatus === 'rejected'
                  ? 'CONFIRM REJECT'
                  : targetStatus === 'cancelled'
                    ? 'CONFIRM CANCEL'
                    : targetStatus === 'accepted'
                      ? 'CONFIRM ACCEPT'
                      : 'CONFIRM UPDATE'
            }
            variant={
              targetStatus === 'rejected' || targetStatus === 'cancelled'
                ? 'danger'
                : 'primary'
            }
            onPress={handleConfirmStatus}
            loading={updating}
            disabled={updating}
            style={{ marginTop: 6 }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.error,
    textAlign: 'center',
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  card: {
    marginBottom: 0,
  },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.ink,
    marginBottom: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  boldLine: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.ink,
  },
  metaLine: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.secondary,
    marginTop: 2,
  },
  cancelText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.error,
    marginTop: 6,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  statusBtn: {
    flexGrow: 1,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0EC',
    gap: 12,
  },
  totalsWrap: {
    marginTop: 10,
    gap: 4,
  },
  discountText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.success,
  },
  totalFinalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    marginTop: 4,
  },
  totalAmount: {
    fontFamily: fonts.bold,
    fontSize: 17,
    color: colors.ink,
  },
  eventRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0EC',
    gap: 8,
  },
  eventStatus: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.ink,
    textTransform: 'uppercase',
  },
  eventTime: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.muted,
  },
});
