import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radii } from '@/theme';
import { AppHeader } from '@/components/layout';
import {
  Chip,
  StatusBadge,
  EmptyState,
  Button,
  BottomSheet,
  FormField,
  Toggle,
} from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { USE_MOCK_DATA } from '@/data/config';
import { ALLOWED_EXCHANGE_NEXT } from '@/constants';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'requested', label: 'Requested' },
  { id: 'approved', label: 'Approved' },
  { id: 'completed', label: 'Completed' },
  { id: 'rejected', label: 'Rejected' },
];

export default function ExchangesScreen() {
  const insets = useSafeAreaInsets();
  const exchanges = useAppStore((s) => s.exchanges);
  const allExchanges = useAppStore((s) => s.allExchanges);
  const exchangesError = useAppStore((s) => s.exchangesError);
  const fetchExchanges = useAppStore((s) => s.fetchExchanges);
  const updateExchangeStatus = useAppStore((s) => s.updateExchangeStatus);

  const [activeStatus, setActiveStatus] = useState('all');
  const [loadingList, setLoadingList] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [actionTarget, setActionTarget] = useState(null);
  const [adminNote, setAdminNote] = useState('');
  const [restockReturned, setRestockReturned] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoadingList(true);
    try {
      await fetchExchanges({
        status: activeStatus !== 'all' ? activeStatus : undefined,
      });
    } catch (_) {
      // Displayed via exchangesError
    } finally {
      setLoadingList(false);
    }
  }, [activeStatus, fetchExchanges]);

  useEffect(() => {
    load();
  }, USE_MOCK_DATA ? [load, allExchanges] : [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } catch (err) {
      Alert.alert('Refresh Failed', err?.message || 'Could not refresh exchanges.');
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const openAction = (exchange, nextStatus) => {
    setActionTarget({ exchange, nextStatus });
    setAdminNote(exchange.adminNote || '');
    setRestockReturned(true);
  };

  const handleConfirm = async () => {
    if (!actionTarget) return;
    const { exchange, nextStatus } = actionTarget;
    const payload = { status: nextStatus };
    if (adminNote.trim()) payload.adminNote = adminNote.trim();
    if (nextStatus === 'completed') payload.restockReturned = restockReturned;

    setSubmitting(true);
    try {
      await updateExchangeStatus(exchange.id, payload);
      setActionTarget(null);
      Alert.alert('Updated', `Exchange moved to ${nextStatus}.`);
    } catch (err) {
      Alert.alert('Update Failed', err?.message || 'Could not update exchange.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Exchange Requests"
        subtitle={USE_MOCK_DATA ? 'Demo same-product size exchanges' : 'Same-product size exchanges'}
        showBack
      />

      <View style={styles.filtersWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {TABS.map((t) => {
            const showCount = USE_MOCK_DATA || allExchanges.length > 0;
            const count = showCount
              ? t.id === 'all'
                ? allExchanges.length
                : allExchanges.filter((e) => e.status === t.id).length
              : undefined;
            return (
              <Chip
                key={t.id}
                label={t.label}
                count={count}
                selected={activeStatus === t.id}
                onPress={() => setActiveStatus(t.id)}
                size="sm"
              />
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={exchanges}
        keyExtractor={(item) => String(item.id)}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => {
          const nextStatuses = ALLOWED_EXCHANGE_NEXT[item.status] || [];
          return (
            <View style={styles.card}>
              <View style={styles.topRow}>
                <Text style={styles.orderNum}>Order #{item.orderNumber}</Text>
                <StatusBadge status={item.status} />
              </View>

              <Text style={styles.itemTitle}>{item.originalItemName}</Text>
              <Text style={styles.metaText}>
                Size {item.originalSize} → Size {item.requestedSize} ({item.requestedColor}) • Qty {item.qty}
              </Text>
              <Text style={styles.metaText}>
                Customer: {item.customer?.name}
                {item.customer?.phone ? ` (${item.customer.phone})` : ''}
              </Text>
              <Text style={styles.reasonText}>Reason: {item.reason}</Text>
              {item.adminNote ? (
                <Text style={styles.noteText}>Note: {item.adminNote}</Text>
              ) : null}

              <View style={styles.footerRow}>
                <Text style={styles.timeText}>{item.timeFormatted}</Text>
                {nextStatuses.length > 0 && (
                  <View style={styles.btnRow}>
                    {nextStatuses.map((st) => (
                      <Button
                        key={st}
                        title={st.toUpperCase()}
                        onPress={() => openAction(item, st)}
                        variant={st === 'rejected' ? 'outline' : 'primary'}
                        size="sm"
                      />
                    ))}
                  </View>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          loadingList && exchanges.length === 0 ? (
            <View style={{ paddingVertical: 48, alignItems: 'center' }}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : exchangesError && exchanges.length === 0 ? (
            <EmptyState
              icon="warning"
              title="Could not load exchanges"
              subtitle={exchangesError}
              actionTitle="Retry"
              onAction={onRefresh}
            />
          ) : (
            <EmptyState
              icon="swap-horiz"
              title="No exchange requests"
              subtitle={USE_MOCK_DATA ? 'No demo exchange requests match this filter.' : 'No exchange requests match this filter.'}
            />
          )
        }
      />

      <BottomSheet
        visible={Boolean(actionTarget)}
        onClose={() => {
          if (!submitting) setActionTarget(null);
        }}
        dismissDisabled={submitting}
        title={
          actionTarget
            ? `Mark Exchange ${actionTarget.nextStatus.toUpperCase()}`
            : 'Update Exchange'
        }
      >
        <View style={{ paddingBottom: 12 }}>
          {actionTarget?.exchange && (
            <View style={{ marginBottom: 12 }}>
              <Text style={styles.itemTitle}>
                Order #{actionTarget.exchange.orderNumber} • {actionTarget.exchange.originalItemName}
              </Text>
              <Text style={styles.metaText}>
                Size {actionTarget.exchange.originalSize} → Size {actionTarget.exchange.requestedSize} ({actionTarget.exchange.requestedColor}) • Qty {actionTarget.exchange.qty}
              </Text>
            </View>
          )}
          <FormField
            label="Admin Note (Optional)"
            value={adminNote}
            onChangeText={setAdminNote}
            placeholder="e.g. Verified returned condition"
            multiline
            numberOfLines={3}
          />

          {actionTarget?.nextStatus === 'completed' && (
            <View style={{ marginBottom: 14 }}>
              <Toggle
                value={restockReturned}
                onValueChange={setRestockReturned}
                label="Restock returned item"
                description={USE_MOCK_DATA ? 'Add the returned unit back to demo inventory' : 'Add the returned unit back to inventory'}
              />
            </View>
          )}

          <Button
            title={submitting ? 'SAVING...' : 'CONFIRM UPDATE'}
            onPress={handleConfirm}
            loading={submitting}
            disabled={submitting}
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
  filtersWrap: {
    backgroundColor: colors.surface,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  chipsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  orderNum: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.ink,
  },
  itemTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.ink,
    marginBottom: 2,
  },
  metaText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.secondary,
    marginTop: 2,
  },
  reasonText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.ink,
    marginTop: 6,
  },
  noteText: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.muted,
    marginTop: 3,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F3F0EC',
    paddingTop: 10,
    marginTop: 10,
    gap: 8,
  },
  timeText: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.muted,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
  },
});
