import { create } from 'zustand';
import { USE_MOCK_DATA } from '@/data/config';
import {
  productsRepository,
  schoolsRepository,
  ordersRepository,
  notificationsRepository,
  staffRepository,
} from '@/data/repositories';
import { ALLOWED_ORDER_NEXT, ALLOWED_EXCHANGE_NEXT, ORDER_STATUS_LABELS } from '@/constants';
import { formatClassRange } from '@/utils/classes';
import { useAuthStore } from './useAuthStore';
import {
  createInitialSchools,
  createInitialProducts,
  createInitialOrders,
  createInitialExchanges,
  createInitialStaff,
  createInitialNotifications,
  makeId,
  formatNotification,
  formatOrder,
  normalizeProduct,
  computeSchoolsWithCounts,
  computeLowStockItems,
  buildRecentOrders,
  computeDashboardSummary,
  filterOrdersList,
  filterExchangesList,
} from '@/demo';

function deriveDemoState({ schoolsRaw, productsRaw, allOrders, allExchanges, staff, rawNotifications }) {
  const products = productsRaw.map((p) => normalizeProduct(p, schoolsRaw));
  const schools = computeSchoolsWithCounts(schoolsRaw, products);
  const lowStockItems = computeLowStockItems(products, schools);
  const notifications = [...rawNotifications]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(formatNotification);
  const recentOrders = buildRecentOrders(allOrders, 5);
  const dashboardSummary = computeDashboardSummary({
    orders: allOrders,
    products,
    schools,
    exchanges: allExchanges,
    notifications,
  });

  return {
    schoolsRaw,
    productsRaw,
    schools,
    products,
    allOrders,
    recentOrders,
    lowStockItems,
    allExchanges,
    exchanges: filterExchangesList(allExchanges),
    staff,
    rawNotifications,
    notifications,
    dashboardSummary,
    lastSyncedAt: new Date().toISOString(),
  };
}

function createFreshDemoState() {
  const schoolsRaw = createInitialSchools();
  const productsRaw = createInitialProducts();
  const allOrders = createInitialOrders();
  const allExchanges = createInitialExchanges();
  const staff = createInitialStaff();
  const rawNotifications = createInitialNotifications();
  const derived = deriveDemoState({
    schoolsRaw,
    productsRaw,
    allOrders,
    allExchanges,
    staff,
    rawNotifications,
  });
  return {
    ...derived,
    orders: filterOrdersList(allOrders),
    ordersTotalCount: allOrders.length,
    loading: false,
    initError: null,
    productsError: null,
    schoolsError: null,
    ordersError: null,
    exchangesError: null,
    staffError: null,
    alertsError: null,
  };
}

function createEmptyRemoteState() {
  return {
    schoolsRaw: [],
    productsRaw: [],
    schools: [],
    products: [],
    allOrders: [],
    orders: [],
    ordersTotalCount: 0,
    recentOrders: [],
    lowStockItems: [],
    allExchanges: [],
    exchanges: [],
    staff: [],
    rawNotifications: [],
    notifications: [],
    dashboardSummary: {
      ordersToday: 0,
      ordersDiff: '0%',
      revenue: 0,
      revenueDiff: '0%',
      activeSkus: 0,
      schoolsCount: 0,
      lowStockCount: 0,
      targetPercent: 0,
      actionItemsCount: 0,
    },
    lastSyncedAt: null,
    loading: false,
    initError: null,
    productsError: null,
    schoolsError: null,
    ordersError: null,
    exchangesError: null,
    staffError: null,
    alertsError: null,
  };
}

const createInitialState = () =>
  USE_MOCK_DATA ? createFreshDemoState() : createEmptyRemoteState();

/**
 * App Store — dual mode:
 * - USE_MOCK_DATA=true: in-memory demo store (zero network calls)
 * - USE_MOCK_DATA=false: live backend API via repositories & mappers
 */
export const useAppStore = create((set, get) => ({
  ...createInitialState(),

  loadInitialData: async () => {
    if (USE_MOCK_DATA) {
      const state = get();
      set({
        ...deriveDemoState({
          schoolsRaw: state.schoolsRaw,
          productsRaw: state.productsRaw,
          allOrders: state.allOrders,
          allExchanges: state.allExchanges,
          staff: state.staff,
          rawNotifications: state.rawNotifications,
        }),
        loading: false,
        initError: null,
      });
      return;
    }

    set({ loading: true, initError: null });
    const isAdmin = useAuthStore.getState().user?.role === 'admin';

    const tasks = [
      get().fetchProducts(),
      get().fetchSchools(),
      get().fetchOrders(),
      get().fetchExchanges(),
      get().refreshDashboard(),
      get().fetchNotifications(),
    ];
    if (isAdmin) {
      tasks.push(get().fetchStaff());
    }

    const results = await Promise.allSettled(tasks);
    const firstFailure = results.find((r) => r.status === 'rejected');
    set({
      loading: false,
      lastSyncedAt: new Date().toISOString(),
      initError: firstFailure ? firstFailure.reason?.message || 'Failed to sync some data.' : null,
    });
  },

  initData: async () => get().loadInitialData(),

  refreshDashboard: async () => {
    if (USE_MOCK_DATA) return get().dashboardSummary;
    try {
      const [summary, recentOrders, lowStockItems] = await Promise.all([
        ordersRepository.getDashboardSummary(),
        ordersRepository.listRecent({ limit: 5 }),
        ordersRepository.listLowStock({ limit: 50 }),
      ]);
      set({
        dashboardSummary: summary,
        recentOrders,
        lowStockItems,
        lastSyncedAt: new Date().toISOString(),
      });
      return summary;
    } catch (err) {
      set({ initError: err?.message || 'Failed to refresh dashboard.' });
      throw err;
    }
  },

  fetchNotifications: async () => {
    if (USE_MOCK_DATA) return get().notifications;
    try {
      const notifications = await notificationsRepository.list({ limit: 50 });
      set({
        notifications,
        rawNotifications: notifications,
        alertsError: null,
      });
      return notifications;
    } catch (err) {
      set({ alertsError: err?.message || 'Failed to load alerts.' });
      throw err;
    }
  },

  resetDemoData: () => {
    set(createInitialState());
  },

  resetData: () => {
    set(createInitialState());
  },

  getUnreadCount: () =>
    (USE_MOCK_DATA ? get().rawNotifications : get().notifications).filter((n) => !n.read).length,

  // ── Products ────────────────────────────────────────────────
  fetchProducts: async (params) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const derived = deriveDemoState(state);
      set({ ...derived, productsError: null });
      return derived.products;
    }

    try {
      const products = await productsRepository.list({ limit: 100, ...params });
      set({ productsRaw: products, products, productsError: null });
      return products;
    } catch (err) {
      set({ productsError: err?.message || 'Failed to load products.' });
      throw err;
    }
  },

  addProduct: async (payload) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const newId = makeId('prod');
      const cleanSku = `VSU-DEMO-${Math.floor(100 + Math.random() * 900)}`;
      const newProduct = {
        id: newId,
        sku: cleanSku,
        name: payload.name,
        schoolId: payload.schoolId || null,
        category: payload.category || 'shirts',
        gender: payload.gender || 'Unisex',
        description: payload.description || '',
        sellingPrice: Number(payload.sellingPrice ?? payload.price) || 0,
        price: Number(payload.sellingPrice ?? payload.price) || 0,
        mrp: Number(payload.mrp ?? payload.sellingPrice ?? payload.price) || 0,
        classes: Array.isArray(payload.classes) ? payload.classes : [],
        image: payload.localImage || null,
        photos: Array.isArray(payload.photos) ? payload.photos : [],
        isSetItem: Boolean(payload.isSetItem),
        draft: Boolean(payload.draft),
        sizes: (payload.sizes || []).map((s, idx) => ({
          variantId: s.variantId || `${newId}-v${idx}`,
          size: String(s.size || '').trim(),
          color: String(s.color || 'Default').trim() || 'Default',
          stock: Math.max(0, Number.parseInt(s.stock, 10) || 0),
        })),
      };

      const productsRaw = [newProduct, ...state.productsRaw];
      const note = {
        id: makeId('ntf'),
        type: 'NEW_ORDER',
        category: 'inventory',
        title: newProduct.draft ? `Draft Saved: ${newProduct.name}` : `Product Published: ${newProduct.name}`,
        description: `${newProduct.sizes.length} size variants added to demo catalog.`,
        tags: ['CATALOG', newProduct.draft ? 'DRAFT' : 'LIVE'],
        read: false,
        createdAt: new Date().toISOString(),
        targetRoute: `/products/new?editId=${newId}`,
      };
      const rawNotifications = [note, ...state.rawNotifications];
      const derived = deriveDemoState({ ...state, productsRaw, rawNotifications });
      set({ ...derived, productsError: null });
      return derived.products.find((p) => p.id === newId);
    }

    const created = await productsRepository.create(payload);
    set((s) => ({
      products: [created, ...s.products],
      productsRaw: [created, ...s.productsRaw],
      productsError: null,
    }));
    await Promise.allSettled([get().fetchSchools(), get().refreshDashboard()]);
    return created;
  },

  updateProduct: async (id, payload) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const targetId = String(id);
      const productsRaw = state.productsRaw.map((p) => {
        if (String(p.id) !== targetId) return p;
        return {
          ...p,
          name: payload.name,
          schoolId: payload.schoolId || null,
          category: payload.category || p.category,
          gender: payload.gender || p.gender,
          description: payload.description ?? p.description,
          sellingPrice: Number(payload.sellingPrice ?? payload.price) || 0,
          price: Number(payload.sellingPrice ?? payload.price) || 0,
          mrp: Number(payload.mrp ?? payload.sellingPrice ?? payload.price) || 0,
          classes: Array.isArray(payload.classes) ? payload.classes : p.classes,
          photos: Array.isArray(payload.photos) ? payload.photos : p.photos,
          isSetItem: Boolean(payload.isSetItem),
          draft: Boolean(payload.draft),
          sizes: (payload.sizes || p.sizes).map((s, idx) => ({
            variantId: s.variantId || `${targetId}-v${idx}-${Date.now()}`,
            size: String(s.size || '').trim(),
            color: String(s.color || 'Default').trim() || 'Default',
            stock: Math.max(0, Number.parseInt(s.stock, 10) || 0),
          })),
        };
      });

      const derived = deriveDemoState({ ...state, productsRaw });
      set({ ...derived, productsError: null });
      return derived.products.find((p) => String(p.id) === targetId);
    }

    const updated = await productsRepository.update(id, payload);
    set((s) => {
      const products = s.products.map((p) => (String(p.id) === String(id) ? updated : p));
      return { products, productsRaw: products, productsError: null };
    });
    await Promise.allSettled([get().fetchSchools(), get().refreshDashboard()]);
    return updated;
  },

  deleteProduct: async (id) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const targetId = String(id);
      const productsRaw = state.productsRaw.filter((p) => String(p.id) !== targetId);
      const derived = deriveDemoState({ ...state, productsRaw });
      set({ ...derived, productsError: null });
      return;
    }

    await productsRepository.delete(id);
    set((s) => {
      const products = s.products.filter((p) => String(p.id) !== String(id));
      return { products, productsRaw: products, productsError: null };
    });
    await Promise.allSettled([get().fetchSchools(), get().refreshDashboard()]);
  },

  adjustVariantStock: async (variantId, delta, reason = 'Manual adjustment') => {
    const change = Number.parseInt(delta, 10);
    if (Number.isNaN(change) || change === 0) {
      throw new Error('Enter a non-zero integer stock change.');
    }

    if (USE_MOCK_DATA) {
      const state = get();
      let updatedInfo = null;
      const productsRaw = state.productsRaw.map((p) => {
        let touched = false;
        const sizes = (p.sizes || []).map((v) => {
          if (String(v.variantId) !== String(variantId)) return v;
          touched = true;
          const nextStock = Math.max(0, (Number(v.stock) || 0) + change);
          updatedInfo = {
            productName: p.name,
            size: v.size,
            stock: nextStock,
            available: nextStock,
          };
          return { ...v, stock: nextStock };
        });
        return touched ? { ...p, sizes } : p;
      });

      if (!updatedInfo) {
        throw new Error('Variant not found in demo inventory.');
      }

      const note = {
        id: makeId('ntf'),
        type: 'LOW_STOCK',
        category: 'inventory',
        title: `Stock Adjusted: ${updatedInfo.productName} (${updatedInfo.size})`,
        description: `${change > 0 ? `+${change}` : change} units • ${reason}. New stock: ${updatedInfo.stock}.`,
        tags: ['STOCK', change > 0 ? 'RESTOCK' : 'DEDUCT'],
        read: false,
        createdAt: new Date().toISOString(),
        targetRoute: '/(tabs)/products?lowStock=1',
      };
      const rawNotifications = [note, ...state.rawNotifications];
      const derived = deriveDemoState({ ...state, productsRaw, rawNotifications });
      set({ ...derived });
      return updatedInfo;
    }

    const res = await productsRepository.adjustStock(variantId, { delta: change, reason });
    await Promise.allSettled([get().fetchProducts(), get().refreshDashboard()]);
    return res;
  },

  // ── Schools ─────────────────────────────────────────────────
  fetchSchools: async (params) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const derived = deriveDemoState(state);
      set({ ...derived, schoolsError: null });
      return derived.schools;
    }

    try {
      const schools = await schoolsRepository.list({ limit: 100, ...params });
      set({ schoolsRaw: schools, schools, schoolsError: null });
      return schools;
    } catch (err) {
      set({ schoolsError: err?.message || 'Failed to load schools.' });
      throw err;
    }
  },

  addSchool: async (payload) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const id = makeId('sch');
      const classes = Array.isArray(payload.classes) ? payload.classes : [];
      const newSchool = {
        id,
        name: payload.name,
        shortName: (payload.shortName || payload.name.split(' ')[0] || 'SCHOOL').toUpperCase(),
        board: payload.board || 'CBSE',
        affiliationBoard: payload.board || 'CBSE',
        location: payload.location || '',
        address: payload.address || '',
        classes,
        classRangeDisplay: formatClassRange(classes),
        logoUrl: payload.logoUrl || null,
        showInCustomerApp: payload.showInCustomerApp !== false,
        productCount: 0,
      };
      const schoolsRaw = [...state.schoolsRaw, newSchool];
      const derived = deriveDemoState({ ...state, schoolsRaw });
      set({ ...derived, schoolsError: null });
      return derived.schools.find((s) => s.id === id);
    }

    const created = await schoolsRepository.create(payload);
    set((s) => {
      const schools = [...s.schools, created];
      return { schools, schoolsRaw: schools, schoolsError: null };
    });
    await get().refreshDashboard();
    return created;
  },

  updateSchool: async (id, payload) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const targetId = String(id);
      const schoolsRaw = state.schoolsRaw.map((s) => {
        if (String(s.id) !== targetId) return s;
        const classes = Array.isArray(payload.classes) ? payload.classes : s.classes;
        return {
          ...s,
          name: payload.name,
          shortName: (payload.shortName || s.shortName || payload.name.split(' ')[0]).toUpperCase(),
          board: payload.board || s.board,
          affiliationBoard: payload.board || s.affiliationBoard,
          location: payload.location ?? s.location,
          address: payload.address ?? s.address,
          classes,
          classRangeDisplay: formatClassRange(classes),
          logoUrl: payload.logoUrl !== undefined ? payload.logoUrl : s.logoUrl,
          showInCustomerApp:
            payload.showInCustomerApp !== undefined
              ? payload.showInCustomerApp
              : s.showInCustomerApp,
        };
      });
      const derived = deriveDemoState({ ...state, schoolsRaw });
      set({ ...derived, schoolsError: null });
      return derived.schools.find((s) => String(s.id) === targetId);
    }

    const updated = await schoolsRepository.update(id, payload);
    set((s) => {
      const schools = s.schools.map((sc) => (String(sc.id) === String(id) ? updated : sc));
      return { schools, schoolsRaw: schools, schoolsError: null };
    });
    await get().refreshDashboard();
    return updated;
  },

  deleteSchool: async (id) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const targetId = String(id);
      const schoolsRaw = state.schoolsRaw.filter((s) => String(s.id) !== targetId);
      const productsRaw = state.productsRaw.map((p) =>
        String(p.schoolId || '') === targetId ? { ...p, schoolId: null } : p
      );
      const derived = deriveDemoState({ ...state, schoolsRaw, productsRaw });
      set({ ...derived, schoolsError: null });
      return;
    }

    await schoolsRepository.delete(id);
    set((s) => {
      const schools = s.schools.filter((sc) => String(sc.id) !== String(id));
      const products = s.products.map((p) =>
        String(p.schoolId || '') === String(id)
          ? { ...p, schoolId: null, school: 'Universal', schoolName: 'Universal' }
          : p
      );
      return { schools, schoolsRaw: schools, products, productsRaw: products, schoolsError: null };
    });
    await get().refreshDashboard();
  },

  // ── Orders ──────────────────────────────────────────────────
  fetchOrders: async ({ status, query, page = 1, limit = 50 } = {}) => {
    if (USE_MOCK_DATA) {
      const filtered = filterOrdersList(get().allOrders, { status, query });
      set({
        orders: filtered,
        ordersTotalCount: filtered.length,
        ordersError: null,
      });
      return filtered;
    }

    try {
      const { items, totalCount } = await ordersRepository.list({
        status: status && status !== 'all' ? status : undefined,
        query: query && query.trim() ? query.trim() : undefined,
        page,
        limit,
      });
      const isUnfiltered = (!status || status === 'all') && (!query || !query.trim());
      set((s) => ({
        orders: items,
        ordersTotalCount: totalCount,
        allOrders: isUnfiltered ? items : s.allOrders,
        ordersError: null,
      }));
      return items;
    } catch (err) {
      set({ ordersError: err?.message || 'Failed to load orders.' });
      throw err;
    }
  },

  getOrderById: (id) => {
    const found =
      get().allOrders.find((o) => String(o.id) === String(id)) ||
      get().orders.find((o) => String(o.id) === String(id));
    if (!found) return null;
    return USE_MOCK_DATA ? formatOrder(found) : found;
  },

  fetchOrderById: async (id) => {
    if (USE_MOCK_DATA) return get().getOrderById(id);
    const fetched = await ordersRepository.getById(id);
    if (!fetched) return null;
    set((s) => {
      const existsAll = s.allOrders.some((o) => String(o.id) === String(fetched.id));
      const allOrders = existsAll
        ? s.allOrders.map((o) => (String(o.id) === String(fetched.id) ? fetched : o))
        : [fetched, ...s.allOrders];
      const existsList = s.orders.some((o) => String(o.id) === String(fetched.id));
      const orders = existsList
        ? s.orders.map((o) => (String(o.id) === String(fetched.id) ? fetched : o))
        : s.orders;
      return { allOrders, orders, ordersError: null };
    });
    return fetched;
  },

  updateOrderStatus: async (id, payload) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const targetId = String(id);
      const existing = state.allOrders.find((o) => String(o.id) === targetId);
      if (!existing) throw new Error('Order not found.');

      const nextStatus = payload.status;
      const allowed = ALLOWED_ORDER_NEXT[existing.status] || [];
      if (!allowed.includes(nextStatus)) {
        throw new Error(
          `Cannot move order from ${ORDER_STATUS_LABELS[existing.status] || existing.status} to ${ORDER_STATUS_LABELS[nextStatus] || nextStatus}.`
        );
      }

      const nowIso = new Date().toISOString();
      const event = {
        id: makeId('ev'),
        status: nextStatus,
        note:
          payload.note ||
          (nextStatus === 'cancelled' && payload.cancelReason
            ? payload.cancelReason
            : `Moved to ${ORDER_STATUS_LABELS[nextStatus] || nextStatus}.`),
        createdAt: nowIso,
      };

      const updatedOrder = {
        ...existing,
        status: nextStatus,
        courier: payload.courier || existing.courier,
        trackingNumber: payload.trackingNumber || existing.trackingNumber,
        eta: payload.eta || (nextStatus === 'delivered' ? 'Delivered' : existing.eta),
        cancelReason:
          nextStatus === 'cancelled' ? payload.cancelReason || 'Cancelled in demo' : existing.cancelReason,
        paymentStatus:
          nextStatus === 'delivered' && existing.paymentMethod === 'cod'
            ? 'paid'
            : nextStatus === 'cancelled' && existing.paymentStatus === 'paid'
            ? 'refunded'
            : existing.paymentStatus,
        events: [...(existing.events || []), event],
      };

      const allOrders = state.allOrders.map((o) =>
        String(o.id) === targetId ? updatedOrder : o
      );

      let productsRaw = state.productsRaw;
      if (nextStatus === 'cancelled' && existing.items?.length) {
        productsRaw = state.productsRaw.map((p) => ({
          ...p,
          sizes: (p.sizes || []).map((v) => {
            const match = existing.items.find((i) => i.variantId === v.variantId);
            return match ? { ...v, stock: v.stock + (Number(match.qty) || 0) } : v;
          }),
        }));
      }

      const note = {
        id: makeId('ntf'),
        type: 'NEW_ORDER',
        category: 'orders',
        title: `Order #${updatedOrder.number} → ${ORDER_STATUS_LABELS[nextStatus] || nextStatus}`,
        description: event.note,
        tags: [String(updatedOrder.school || 'ORDER').toUpperCase(), nextStatus.toUpperCase()],
        read: false,
        createdAt: nowIso,
        targetRoute: `/orders/${updatedOrder.id}`,
      };

      const rawNotifications = [note, ...state.rawNotifications];
      const derived = deriveDemoState({ ...state, productsRaw, allOrders, rawNotifications });
      set({
        ...derived,
        orders: filterOrdersList(allOrders),
        ordersTotalCount: allOrders.length,
        ordersError: null,
      });
      return formatOrder(updatedOrder);
    }

    const updated = await ordersRepository.updateStatus(id, payload);
    set((s) => ({
      allOrders: s.allOrders.map((o) => (String(o.id) === String(id) ? updated : o)),
      orders: s.orders.map((o) => (String(o.id) === String(id) ? updated : o)),
      ordersError: null,
    }));
    await Promise.allSettled([get().refreshDashboard(), get().fetchProducts()]);
    return updated;
  },

  acceptOrder: async (id, payload) => {
    if (USE_MOCK_DATA) {
      return get().updateOrderStatus(id, {
        status: 'accepted',
        note: payload?.note || 'Order accepted (demo)',
      });
    }
    const updated = await ordersRepository.acceptOrder(id, payload);
    set((s) => ({
      allOrders: s.allOrders.map((o) => (String(o.id) === String(id) ? updated : o)),
      orders: s.orders.map((o) => (String(o.id) === String(id) ? updated : o)),
      ordersError: null,
    }));
    await Promise.allSettled([get().refreshDashboard()]);
    return updated;
  },

  rejectOrder: async (id, payload) => {
    if (USE_MOCK_DATA) {
      return get().updateOrderStatus(id, {
        status: 'rejected',
        cancelReason: payload?.reason || 'Rejected (demo)',
        note: payload?.reason || 'Order rejected (demo)',
      });
    }
    const updated = await ordersRepository.rejectOrder(id, payload);
    set((s) => ({
      allOrders: s.allOrders.map((o) => (String(o.id) === String(id) ? updated : o)),
      orders: s.orders.map((o) => (String(o.id) === String(id) ? updated : o)),
      ordersError: null,
    }));
    await Promise.allSettled([get().refreshDashboard(), get().fetchProducts()]);
    return updated;
  },

  // ── Exchanges ───────────────────────────────────────────────
  fetchExchanges: async ({ status, page = 1, limit = 50 } = {}) => {
    if (USE_MOCK_DATA) {
      const filtered = filterExchangesList(get().allExchanges, { status });
      set({ exchanges: filtered, exchangesError: null });
      return filtered;
    }

    try {
      const { items } = await ordersRepository.listExchanges({
        status: status && status !== 'all' ? status : undefined,
        page,
        limit,
      });
      const isUnfiltered = !status || status === 'all';
      set((s) => ({
        exchanges: items,
        allExchanges: isUnfiltered ? items : s.allExchanges,
        exchangesError: null,
      }));
      return items;
    } catch (err) {
      set({ exchangesError: err?.message || 'Failed to load exchanges.' });
      throw err;
    }
  },

  updateExchangeStatus: async (id, payload) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const targetId = String(id);
      const existing = state.allExchanges.find((e) => String(e.id) === targetId);
      if (!existing) throw new Error('Exchange request not found.');

      const allowed = ALLOWED_EXCHANGE_NEXT[existing.status] || [];
      if (!allowed.includes(payload.status)) {
        throw new Error(`Invalid transition from ${existing.status} to ${payload.status}.`);
      }

      const updated = {
        ...existing,
        status: payload.status,
        adminNote: payload.adminNote ?? existing.adminNote,
      };

      const allExchanges = state.allExchanges.map((e) =>
        String(e.id) === targetId ? updated : e
      );

      let productsRaw = state.productsRaw;
      if (payload.status === 'completed' && payload.restockReturned && existing.originalVariantId) {
        productsRaw = state.productsRaw.map((p) => ({
          ...p,
          sizes: (p.sizes || []).map((v) =>
            v.variantId === existing.originalVariantId
              ? { ...v, stock: v.stock + (Number(existing.qty) || 1) }
              : v
          ),
        }));
      }

      const note = {
        id: makeId('ntf'),
        type: 'EXCHANGE_REQUEST',
        category: 'exchanges',
        title: `Exchange ${payload.status.toUpperCase()} (#${existing.orderNumber})`,
        description: `${existing.originalItemName} (${existing.originalSize} → ${existing.requestedSize})${payload.restockReturned && payload.status === 'completed' ? ' • Returned unit restocked' : ''}.`,
        tags: ['EXCHANGE', payload.status.toUpperCase()],
        read: false,
        createdAt: new Date().toISOString(),
        targetRoute: '/exchanges',
      };

      const rawNotifications = [note, ...state.rawNotifications];
      const derived = deriveDemoState({ ...state, productsRaw, allExchanges, rawNotifications });
      set({ ...derived, exchangesError: null });
      return updated;
    }

    const updated = await ordersRepository.updateExchangeStatus(id, payload);
    set((s) => ({
      allExchanges: s.allExchanges.map((e) => (String(e.id) === String(id) ? updated : e)),
      exchanges: s.exchanges.map((e) => (String(e.id) === String(id) ? updated : e)),
      exchangesError: null,
    }));
    await Promise.allSettled([get().refreshDashboard(), get().fetchProducts()]);
    return updated;
  },

  // ── Staff ───────────────────────────────────────────────────
  fetchStaff: async () => {
    if (USE_MOCK_DATA) {
      set({ staffError: null });
      return get().staff;
    }

    try {
      const { items } = await staffRepository.list({ limit: 100 });
      set({ staff: items, staffError: null });
      return items;
    } catch (err) {
      set({ staffError: err?.message || 'Failed to load staff.' });
      throw err;
    }
  },

  inviteStaff: async (payload) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const email = String(payload.email || '').trim().toLowerCase();
      if (state.staff.some((m) => m.email.toLowerCase() === email)) {
        throw new Error('A staff account with this email already exists.');
      }
      const newMember = {
        id: makeId('staff'),
        name: payload.name.trim(),
        email,
        role: payload.role === 'admin' ? 'admin' : 'staff',
        active: true,
        createdAt: new Date().toISOString(),
      };
      const staff = [...state.staff, newMember];
      set({ staff, staffError: null });
      return newMember;
    }

    const created = await staffRepository.invite(payload);
    set((s) => ({ staff: [...s.staff, created], staffError: null }));
    return created;
  },

  updateStaff: async (id, payload) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const staff = state.staff.map((m) =>
        String(m.id) === String(id) ? { ...m, ...payload } : m
      );
      set({ staff, staffError: null });
      return staff.find((m) => String(m.id) === String(id));
    }

    const updated = await staffRepository.update(id, payload);
    set((s) => ({
      staff: s.staff.map((m) => (String(m.id) === String(id) ? updated : m)),
      staffError: null,
    }));
    return updated;
  },

  resetStaffPassword: async (id, newPassword) => {
    if (USE_MOCK_DATA) {
      throw new Error('Password reset is available only in live backend mode.');
    }
    return staffRepository.resetPassword(id, newPassword);
  },

  // ── Notifications ───────────────────────────────────────────
  markNotificationAsRead: async (id) => {
    if (USE_MOCK_DATA) {
      const state = get();
      const rawNotifications = state.rawNotifications.map((n) =>
        String(n.id) === String(id) ? { ...n, read: true } : n
      );
      const derived = deriveDemoState({ ...state, rawNotifications });
      set({ ...derived, alertsError: null });
      return;
    }

    await notificationsRepository.markRead(id);
    set((s) => {
      const notifications = s.notifications.map((n) =>
        String(n.id) === String(id) ? { ...n, read: true, status: 'read' } : n
      );
      return { notifications, rawNotifications: notifications, alertsError: null };
    });
  },

  markAllNotificationsAsRead: async () => {
    if (USE_MOCK_DATA) {
      const state = get();
      const rawNotifications = state.rawNotifications.map((n) => ({ ...n, read: true }));
      const derived = deriveDemoState({ ...state, rawNotifications });
      set({ ...derived, alertsError: null });
      return;
    }

    await notificationsRepository.markAllRead();
    set((s) => {
      const notifications = s.notifications.map((n) => ({ ...n, read: true, status: 'read' }));
      return { notifications, rawNotifications: notifications, alertsError: null };
    });
  },
}));
