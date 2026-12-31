import React, { useState, useCallback } from 'react';
import {
  ScrollView,
  RefreshControl,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radii, getTabBarBottomClearance } from '@/theme';
import { TabHeaderCard } from '@/components/layout';
import { BottomSheet, FormField, Button, Icon } from '@/components/ui';
import {
  OverviewCard,
  KpiGrid,
  RecentOrdersCard,
  LowStockCard,
  PartnerSchoolsCard,
} from '@/components/dashboard';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { USE_MOCK_DATA } from '@/data/config';
import { formatINR } from '@/utils/format';

export default function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomClearance = getTabBarBottomClearance(insets.bottom);
  const [refreshing, setRefreshing] = useState(false);

  const [restockTarget, setRestockTarget] = useState(null);
  const [restockDelta, setRestockDelta] = useState('10');
  const [restockReason, setRestockReason] = useState(
    USE_MOCK_DATA ? 'Restocked in demo preview' : 'Restocked from admin app'
  );
  const [restocking, setRestocking] = useState(false);
  const [restockError, setRestockError] = useState('');

  const user = useAuthStore((s) => s.user);
  const schools = useAppStore((s) => s.schools);
  const orders = useAppStore((s) => s.recentOrders);
  const lowStockItems = useAppStore((s) => s.lowStockItems);
  const dashboardSummary = useAppStore((s) => s.dashboardSummary);
  const initError = useAppStore((s) => s.initError);
  const loading = useAppStore((s) => s.loading);
  const loadInitialData = useAppStore((s) => s.loadInitialData);
  const adjustVariantStock = useAppStore((s) => s.adjustVariantStock);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadInitialData();
    } catch (err) {
      Alert.alert('Refresh Failed', err?.message || 'Could not refresh dashboard.');
    } finally {
      setRefreshing(false);
    }
  }, [loadInitialData]);

  const openRestock = (item) => {
    setRestockTarget(item);
    setRestockDelta('10');
    setRestockReason(USE_MOCK_DATA ? 'Restocked in demo preview' : 'Restocked from admin app');
    setRestockError('');
  };

  const handleConfirmRestock = async () => {
    if (!restockTarget?.variantId) {
      setRestockError('Missing variant ID for stock adjustment.');
      return;
    }
    const trimmedDelta = restockDelta.trim();
    if (!/^-?\d+$/.test(trimmedDelta)) {
      setRestockError('Enter a whole number quantity (e.g. 10 or -2).');
      return;
    }
    const delta = Number.parseInt(trimmedDelta, 10);
    if (Number.isNaN(delta) || delta === 0) {
      setRestockError('Enter a non-zero integer quantity (e.g. 10 or -2).');
      return;
    }
    if (USE_MOCK_DATA && restockTarget.unitsLeft + delta < 0) {
      setRestockError(`Cannot reduce stock below 0 (currently ${restockTarget.unitsLeft} units).`);
      return;
    }
    if (restockReason.trim().length < 2) {
      setRestockError('Please enter a short reason (min 2 chars).');
      return;
    }

    setRestocking(true);
    setRestockError('');
    try {
      const updated = await adjustVariantStock(
        restockTarget.variantId,
        delta,
        restockReason.trim()
      );
      setRestockTarget(null);
      Alert.alert(
        'Stock Updated',
        `${restockTarget.name} (${restockTarget.sizeInfo}) now has ${updated.stock} units in ${USE_MOCK_DATA ? 'demo ' : ''}inventory.`
      );
    } catch (err) {
      setRestockError(err?.message || 'Failed to adjust stock.');
    } finally {
      setRestocking(false);
    }
  };

  const firstName = (user?.name || 'Admin').split(' ')[0];
  const isAdmin = user?.role === 'admin';

  return (
    <View style={styles.screen}>
      <TabHeaderCard />
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomClearance }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <OverviewCard
          actionCount={dashboardSummary?.actionItemsCount ?? 0}
          greeting={`Hello, ${firstName}`}
          subtitle={
            USE_MOCK_DATA
              ? 'Interactive UI preview • All metrics update live from in-memory demo data.'
              : 'Live store metrics synced with Vardhman backend.'
          }
          progressPercent={dashboardSummary?.targetPercent ?? 0}
        />

        {/* Quick Management Links */}
        {initError && !loading ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText} numberOfLines={2}>
              {initError}
            </Text>
            <Button title="RETRY" onPress={onRefresh} variant="outline" size="sm" />
          </View>
        ) : null}

        <View style={styles.quickRow}>
          <TouchableOpacity
            style={styles.quickBtn}
            onPress={() => router.push('/orders')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Open Orders"
          >
            <Icon name="shopping-bag" size={18} color={colors.primary} />
            <Text style={styles.quickText}>Orders</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickBtn}
            onPress={() => router.push('/exchanges')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Open Exchanges"
          >
            <Icon name="swap-horiz" size={18} color={colors.warningText} />
            <Text style={styles.quickText}>Exchanges</Text>
          </TouchableOpacity>

          {isAdmin && (
            <TouchableOpacity
              style={styles.quickBtn}
              onPress={() => router.push('/staff')}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Open Staff Management"
            >
              <Icon name="tune" size={18} color={colors.ink} />
              <Text style={styles.quickText}>Staff</Text>
            </TouchableOpacity>
          )}
        </View>

        <KpiGrid
          ordersToday={dashboardSummary?.ordersToday ?? 0}
          ordersComparison={dashboardSummary?.ordersDiff ?? '0 awaiting dispatch'}
          revenue={formatINR(dashboardSummary?.revenue ?? 0)}
          revenueComparison={dashboardSummary?.revenueDiff ?? '0 active today'}
          activeSkus={dashboardSummary?.activeSkus ?? 0}
          schoolsCount={dashboardSummary?.schoolsCount ?? schools.length}
          lowStockItems={dashboardSummary?.lowStockCount ?? lowStockItems.length}
          onOrdersPress={() => router.push('/orders')}
          onRevenuePress={() => router.push('/orders')}
          onSkusPress={() => router.push('/(tabs)/products')}
          onLowStockPress={() =>
            router.push({ pathname: '/(tabs)/products', params: { lowStock: '1' } })
          }
        />

        <RecentOrdersCard
          orders={orders}
          onViewAll={() => router.push('/orders')}
          onOrderPress={(order) =>
            router.push({ pathname: '/orders/[id]', params: { id: order.id } })
          }
          onStatusPress={(status) =>
            router.push({ pathname: '/orders', params: { status } })
          }
        />

        <LowStockCard
          items={lowStockItems}
          onRestock={openRestock}
          onReportPress={() =>
            router.push({ pathname: '/(tabs)/products', params: { lowStock: '1' } })
          }
        />

        <PartnerSchoolsCard schools={schools} />
      </ScrollView>

      <BottomSheet
        visible={Boolean(restockTarget)}
        onClose={() => {
          if (!restocking) setRestockTarget(null);
        }}
        dismissDisabled={restocking}
        title="Adjust Variant Stock"
      >
        {restockTarget && (
          <View style={styles.sheetBody}>
            <Text style={styles.sheetItemTitle}>{restockTarget.name}</Text>
            <Text style={styles.sheetItemMeta}>
              {restockTarget.school} • {restockTarget.sizeInfo} • {restockTarget.unitsLeft} left
            </Text>

            {restockError ? (
              <Text style={styles.sheetError}>{restockError}</Text>
            ) : null}

            <FormField
              label="Quantity Change (Delta)"
              value={restockDelta}
              onChangeText={setRestockDelta}
              keyboardType="numbers-and-punctuation"
              placeholder="e.g. 10 to add, -2 to remove"
              required
            />

            <FormField
              label="Reason"
              value={restockReason}
              onChangeText={setRestockReason}
              placeholder="e.g. Received shipment from tailor"
              required
            />

            <Button
              title={restocking ? 'SAVING...' : 'SAVE STOCK ADJUSTMENT'}
              onPress={handleConfirmRestock}
              loading={restocking}
              disabled={restocking}
              style={{ marginTop: 6 }}
            />
          </View>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 28,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    backgroundColor: colors.blush,
    borderWidth: 1,
    borderColor: colors.blushBorder,
    borderRadius: radii.md,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.error,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingVertical: 11,
  },
  quickText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.ink,
  },
  sheetBody: {
    paddingBottom: 12,
  },
  sheetItemTitle: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.ink,
  },
  sheetItemMeta: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
    marginBottom: 14,
  },
  sheetError: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.error,
    marginBottom: 10,
  },
});
