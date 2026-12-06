import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { restoreSession, logout, User } from '../services/authService';
import { supabase } from '../../lib/supabase';

/* ------------------------------------------------------------------ */
/* Design tokens (orange + green only, light theme)                    */
/* ------------------------------------------------------------------ */
const C = {
  orange: '#F97316',
  orangeDark: '#EA580C',
  orangeSoft: '#FFEDD5',
  green: '#16A34A',
  greenDark: '#15803D',
  greenSoft: '#DCFCE7',
  bg: '#FFF7ED',
  card: '#FFFFFF',
  text: '#3F3F46',
  muted: '#78716C',
  border: '#E7DED4',
  redSoft: '#FEE2E2',
  red: '#DC2626',
};

const menuItems = [
  { label: 'Dashboard', icon: 'grid-outline', route: '/admin-dashboard' },
  { label: 'Products', icon: 'fast-food-outline', route: '/admin-products' },
  { label: 'Orders', icon: 'receipt-outline', route: '/admin-orders' },
  { label: 'Payments', icon: 'card-outline', route: '/admin-payments' },
] as const;

const quickActions = [
  { label: 'Add New Product', icon: 'add-circle-outline', route: '/admin-products', tone: 'orange' },
  { label: 'Manage Products', icon: 'fast-food-outline', route: '/admin-products', tone: 'green' },
  { label: 'View Orders', icon: 'receipt-outline', route: '/admin-orders', tone: 'orange' },
  { label: 'Manage Payments', icon: 'card-outline', route: '/admin-payments', tone: 'green' },
] as const;

/* ------------------------------------------------------------------ */
/* Order mapping (single place to adapt column names)                  */
/* ------------------------------------------------------------------ */
type StatusKey =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled'
  | 'other';

type OrderRow = {
  id: string;
  number: string;
  customer: string;
  createdAt: string | null;
  pickup: string | null;
  payment: string;
  total: number;
  status: StatusKey;
  rawStatus: string;
};

const STATUS_META: Record<StatusKey, { label: string; fg: string; bg: string }> = {
  pending: { label: 'Pending', fg: C.orangeDark, bg: C.orangeSoft },
  confirmed: { label: 'Confirmed', fg: C.greenDark, bg: C.greenSoft },
  preparing: { label: 'Preparing', fg: C.orangeDark, bg: C.orangeSoft },
  ready: { label: 'Ready for Pickup', fg: C.greenDark, bg: C.greenSoft },
  completed: { label: 'Completed', fg: C.greenDark, bg: C.greenSoft },
  cancelled: { label: 'Cancelled', fg: C.red, bg: C.redSoft },
  other: { label: 'Other', fg: C.muted, bg: '#F5F5F4' },
};

const normalizeStatus = (raw: unknown): StatusKey => {
  const s = String(raw ?? '').toLowerCase().trim().replace(/[\s-]+/g, '_');
  if (s === 'pending') return 'pending';
  if (s === 'confirmed') return 'confirmed';
  if (s === 'preparing') return 'preparing';
  if (s.startsWith('ready')) return 'ready';
  if (s === 'completed' || s === 'complete') return 'completed';
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  return 'other';
};

const mapOrder = (r: any, names: Record<string, string>): OrderRow => {
  const rawStatus = String(r.status ?? r.order_status ?? '');
  return {
    id: String(r.id),
    number: String(
      r.order_number ?? r.order_no ?? `#${String(r.id).slice(0, 8).toUpperCase()}`,
    ),
    customer: names[String(r.customer_id)] || String(r.customer_name ?? 'Customer'),
    createdAt: r.created_at ?? null,
    pickup: r.pickup_time ?? r.pickup_at ?? null,
    payment: String(r.payment_method ?? '—'),
    total: Number(r.total_amount ?? r.total ?? r.amount ?? 0) || 0,
    status: normalizeStatus(rawStatus),
    rawStatus,
  };
};

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */
const peso = (n: number) =>
  `₱${n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

const fmtDate = (v: string | null) => {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const fmtPickup = (v: string | null) => {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d.getTime())) return String(v); // plain "HH:MM" strings etc.
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/* ------------------------------------------------------------------ */
/* Small components                                                    */
/* ------------------------------------------------------------------ */
function StatusBadge({ status, raw }: { status: StatusKey; raw: string }) {
  const meta = STATUS_META[status];
  return (
    <View style={[styles.badge, { backgroundColor: meta.bg }]}>
      <View style={[styles.badgeDot, { backgroundColor: meta.fg }]} />
      <Text style={[styles.badgeText, { color: meta.fg }]} numberOfLines={1}>
        {status === 'other' && raw ? raw : meta.label}
      </Text>
    </View>
  );
}

export default function AdminDashboard() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const contentWidth = width - (isDesktop ? 245 : 0) - (isDesktop ? 64 : 36);
  const useTable = contentWidth >= 700;

  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  /* ---------------- admin verification (unchanged logic) ---------------- */
  useEffect(() => {
    let active = true;

    const verifyAdmin = async () => {
      try {
        const currentUser = await restoreSession();

        if (!active) return;

        if (
          !currentUser ||
          currentUser.accountType !== 'admin' ||
          currentUser.accountStatus.toLowerCase() !== 'approved'
        ) {
          router.replace('/admin-login');
          return;
        }

        setUser(currentUser);
      } catch {
        if (active) router.replace('/admin-login');
      } finally {
        if (active) setChecking(false);
      }
    };

    verifyAdmin();

    return () => {
      active = false;
    };
  }, [router]);

  /* ---------------- orders: fetch, focus refresh, realtime ---------------- */
  const loadOrders = useCallback(async (silent = false) => {
    if (!silent) setLoadingOrders(true);
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);

      if (error) {
        setOrdersError(error.message);
      } else {
        const rows = data ?? [];
        const ids = [...new Set(rows.map((r: any) => r.customer_id).filter(Boolean))];
        const names: Record<string, string> = {};
        if (ids.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, full_name')
            .in('id', ids);
          (profiles ?? []).forEach((p: any) => {
            names[String(p.id)] = p.full_name;
          });
        }
        setOrders(rows.map((r: any) => mapOrder(r, names)));
        setOrdersError(null);
      }
    } catch (e: any) {
      setOrdersError(e?.message ?? 'Could not load orders.');
    } finally {
      setLoadingOrders(false);
      setRefreshing(false);
    }
  }, []);

  // Refresh every time the dashboard regains focus (e.g. after updating an order).
  useFocusEffect(
    useCallback(() => {
      if (user) loadOrders(true);
    }, [user, loadOrders]),
  );

  // Initial load + live updates when new orders arrive or change.
 
  // Initial load + automatic order refreshing every 5 seconds.
  useEffect(() => {
    if (!user) return;

    loadOrders();

    const refreshInterval = setInterval(() => {
      loadOrders(true);
    }, 5000);

    return () => {
      clearInterval(refreshInterval);
    };
  }, [user, loadOrders]);


  const onRefresh = () => {
    setRefreshing(true);
    loadOrders(true);
  };

  /* ---------------- derived data ---------------- */
  const stats = useMemo(() => {
    const completed = orders.filter((o) => o.status === 'completed');
    return {
      total: orders.length,
      pending: orders.filter((o) => o.status === 'pending').length,
      completed: completed.length,
      revenue: completed.reduce((sum, o) => sum + o.total, 0),
    };
  }, [orders]);

  const last7Days = useMemo(() => {
    const days: { key: string; label: string; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      days.push({
        key: dayKey(d),
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        count: 0,
      });
    }
    orders.forEach((o) => {
      if (!o.createdAt) return;
      const d = new Date(o.createdAt);
      if (isNaN(d.getTime())) return;
      const hit = days.find((x) => x.key === dayKey(d));
      if (hit) hit.count += 1;
    });
    return days;
  }, [orders]);

  const statusDistribution = useMemo(() => {
    const keys: StatusKey[] = ['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'];
    return keys
      .map((k) => ({ key: k, count: orders.filter((o) => o.status === k).length }))
      .filter((x) => x.count > 0);
  }, [orders]);

  const recentOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? orders.filter(
          (o) =>
            o.number.toLowerCase().includes(q) ||
            o.customer.toLowerCase().includes(q) ||
            STATUS_META[o.status].label.toLowerCase().includes(q),
        )
      : orders;
    return list.slice(0, 10);
  }, [orders, search]);

  // Use the Pickup column only when the orders table actually has pickup times.
  const hasPickup = useMemo(() => orders.some((o) => !!o.pickup), [orders]);

  /* ---------------- actions ---------------- */
  const handleLogout = async () => {
    await logout();
    router.replace('/');
  };

  const viewOrder = (id: string) =>
    router.push({ pathname: '/admin-orders', params: { orderId: id } } as any);

  /* ---------------- loading gate ---------------- */
  if (checking || !user) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={C.orange} />
        <Text style={styles.muted}>Verifying administrator access...</Text>
      </View>
    );
  }

  const firstName = user.fullName.split(' ')[0] || 'Admin';
  const maxDay = Math.max(1, ...last7Days.map((d) => d.count));
  const maxStatus = Math.max(1, ...statusDistribution.map((d) => d.count));

  const statCards = [
    { label: 'Total Orders', value: String(stats.total), icon: 'cart-outline', tone: 'orange' },
    { label: 'Pending Orders', value: String(stats.pending), icon: 'time-outline', tone: 'orange' },
    { label: 'Completed Orders', value: String(stats.completed), icon: 'checkmark-done-outline', tone: 'green' },
    { label: 'Total Revenue', value: peso(stats.revenue), icon: 'wallet-outline', tone: 'green' },
  ] as const;

  /* ---------------- render ---------------- */
  return (
    <View style={styles.container}>
      {isDesktop && (
        <View style={styles.sidebar}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <Ionicons name="restaurant" size={20} color="#FFFFFF" />
            </View>
            <Text style={styles.brandText}>BudgetBite</Text>
          </View>

          <Text style={styles.menuHeading}>Main menu</Text>

          {menuItems.map((item, index) => {
            const active = index === 0;
            return (
              <TouchableOpacity
                key={item.label}
                style={[styles.menuItem, active && styles.activeMenuItem]}
                onPress={() => router.push(item.route as any)}
              >
                <View style={[styles.activeBar, active && { backgroundColor: C.orange }]} />
                <Ionicons
                  name={item.icon as any}
                  size={20}
                  color={active ? C.orangeDark : C.green}
                />
                <Text style={[styles.menuText, active && styles.activeMenuText]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          <View style={styles.sidebarBottom}>
            <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
              <View style={styles.activeBar} />
              <Ionicons name="log-out-outline" size={20} color={C.green} />
              <Text style={styles.menuText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ScrollView
        style={styles.main}
        contentContainerStyle={[styles.content, !isDesktop && { padding: 18 }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.orange} colors={[C.orange]} />
        }
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.pageTitle}>Welcome back, {firstName}!</Text>
            <Text style={styles.subtitle}>Here's what's happening with your store today.</Text>
          </View>

          <View style={styles.topActions}>
            <TouchableOpacity style={styles.iconButton} onPress={onRefresh} accessibilityLabel="Refresh">
              <Ionicons name="refresh-outline" size={20} color={C.orangeDark} />
            </TouchableOpacity>

            <View style={styles.profile}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{firstName.charAt(0).toUpperCase()}</Text>
              </View>
              {isDesktop && (
                <View>
                  <Text style={styles.profileName}>{firstName}</Text>
                  <Text style={styles.profileRole}>Administrator</Text>
                </View>
              )}
            </View>

            {!isDesktop && (
              <TouchableOpacity style={styles.iconButton} onPress={handleLogout} accessibilityLabel="Logout">
                <Ionicons name="log-out-outline" size={20} color={C.greenDark} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Mobile / tablet navigation */}
        {!isDesktop && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mobileMenu}>
            {menuItems.map((item, index) => {
              const active = index === 0;
              return (
                <TouchableOpacity
                  key={item.label}
                  style={[styles.mobileMenuItem, active && styles.mobileMenuActive]}
                  onPress={() => router.push(item.route as any)}
                >
                  <Ionicons
                    name={item.icon as any}
                    size={17}
                    color={active ? '#FFFFFF' : C.green}
                  />
                  <Text style={[styles.mobileMenuText, active && { color: '#FFFFFF' }]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Stats */}
        <View style={styles.statsGrid}>
          {statCards.map((item) => {
            const green = item.tone === 'green';
            return (
              <View key={item.label} style={styles.statCard}>
                <View style={[styles.statIcon, { backgroundColor: green ? C.greenSoft : C.orangeSoft }]}>
                  <Ionicons name={item.icon as any} size={22} color={green ? C.green : C.orange} />
                </View>
                <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
                  {loadingOrders ? '…' : item.value}
                </Text>
                <Text style={styles.statLabel}>{item.label}</Text>
              </View>
            );
          })}
        </View>

        {/* Quick actions */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsGrid}>
          {quickActions.map((a) => {
            const green = a.tone === 'green';
            return (
              <TouchableOpacity
                key={a.label}
                style={styles.actionCard}
                onPress={() =>
                  router.push(
                    (a.label === 'Add New Product'
                      ? { pathname: a.route, params: { add: '1' } }
                      : a.route) as any,
                  )
                }
              >
                <View style={[styles.actionIcon, { backgroundColor: green ? C.greenSoft : C.orangeSoft }]}>
                  <Ionicons name={a.icon as any} size={22} color={green ? C.green : C.orange} />
                </View>
                <Text style={styles.actionText}>{a.label}</Text>
                <Ionicons name="chevron-forward" size={18} color={C.muted} />
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Charts */}
        <View style={styles.chartsRow}>
          <View style={[styles.card, styles.chartCard]}>
            <Text style={styles.cardTitle}>Order Activity</Text>
            <Text style={styles.cardSub}>Orders placed in the last 7 days</Text>
            {orders.length === 0 ? (
              <Text style={styles.emptyInline}>No order data yet.</Text>
            ) : (
              <View style={styles.barChart}>
                {last7Days.map((d) => (
                  <View key={d.key} style={styles.barCol}>
                    <Text style={styles.barValue}>{d.count}</Text>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { height: `${(d.count / maxDay) * 100}%`, minHeight: d.count ? 6 : 0 },
                        ]}
                      />
                    </View>
                    <Text style={styles.barLabel}>{d.label}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={[styles.card, styles.chartCard]}>
            <Text style={styles.cardTitle}>Order Status Distribution</Text>
            <Text style={styles.cardSub}>All orders by current status</Text>
            {statusDistribution.length === 0 ? (
              <Text style={styles.emptyInline}>No order data yet.</Text>
            ) : (
              <View style={{ marginTop: 14, gap: 12 }}>
                {statusDistribution.map((s) => {
                  const meta = STATUS_META[s.key];
                  const isGreen = meta.fg === C.greenDark;
                  return (
                    <View key={s.key}>
                      <View style={styles.distHeader}>
                        <Text style={styles.distLabel}>{meta.label}</Text>
                        <Text style={styles.distCount}>{s.count}</Text>
                      </View>
                      <View style={styles.distTrack}>
                        <View
                          style={[
                            styles.distFill,
                            {
                              width: `${(s.count / maxStatus) * 100}%`,
                              backgroundColor:
                                s.key === 'cancelled' ? C.red : isGreen ? C.green : C.orange,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>

        {/* Recent orders */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Recent Orders</Text>
          <TouchableOpacity style={styles.viewAllButton} onPress={() => router.push('/admin-orders' as any)}>
            <Text style={styles.viewAll}>View All Orders</Text>
            <Ionicons name="arrow-forward" size={15} color={C.orangeDark} />
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color={C.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search by order number, customer or status"
              placeholderTextColor={C.muted}
              style={styles.searchInput}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color={C.muted} />
              </TouchableOpacity>
            )}
          </View>

          {loadingOrders ? (
            <View style={styles.emptyState}>
              <ActivityIndicator color={C.orange} />
              <Text style={styles.emptyText}>Loading orders...</Text>
            </View>
          ) : ordersError ? (
            <View style={styles.emptyState}>
              <Ionicons name="alert-circle-outline" size={40} color={C.red} />
              <Text style={styles.emptyTitle}>Couldn't load orders</Text>
              <Text style={styles.emptyText}>{ordersError}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={() => loadOrders()}>
                <Text style={styles.retryText}>Try again</Text>
              </TouchableOpacity>
            </View>
          ) : recentOrders.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={40} color={C.muted} />
              <Text style={styles.emptyTitle}>
                {search ? 'No matching orders' : 'No orders yet'}
              </Text>
              <Text style={styles.emptyText}>
                {search
                  ? 'Try a different order number, customer name or status.'
                  : 'New customer orders will appear here as soon as they are placed.'}
              </Text>
            </View>
          ) : useTable ? (
            <View>
              <View style={styles.tableHead}>
                <Text style={[styles.th, { flex: 1.2 }]}>Order</Text>
                <Text style={[styles.th, { flex: 1.5 }]}>Customer</Text>
                <Text style={[styles.th, { flex: 1.2 }]}>Date</Text>
                <Text style={[styles.th, { flex: 1.4 }]}>{hasPickup ? 'Pickup' : 'Payment'}</Text>
                <Text style={[styles.th, { flex: 1, textAlign: 'right' }]}>Total</Text>
                <Text style={[styles.th, { flex: 1.5, paddingLeft: 16 }]}>Status</Text>
                <Text style={[styles.th, { width: 84, textAlign: 'right' }]}>Action</Text>
              </View>

              {recentOrders.map((o) => (
                <View key={o.id} style={styles.tr}>
                  <Text style={[styles.tdStrong, { flex: 1.2 }]} numberOfLines={1}>{o.number}</Text>
                  <Text style={[styles.td, { flex: 1.5 }]} numberOfLines={1}>{o.customer}</Text>
                  <Text style={[styles.td, { flex: 1.2 }]} numberOfLines={1}>{fmtDate(o.createdAt)}</Text>
                  <Text style={[styles.td, { flex: 1.4 }]} numberOfLines={1}>{hasPickup ? fmtPickup(o.pickup) : o.payment}</Text>
                  <Text style={[styles.tdStrong, { flex: 1, textAlign: 'right' }]} numberOfLines={1}>
                    {peso(o.total)}
                  </Text>
                  <View style={{ flex: 1.5, paddingLeft: 16, alignItems: 'flex-start' }}>
                    <StatusBadge status={o.status} raw={o.rawStatus} />
                  </View>
                  <View style={{ width: 84, alignItems: 'flex-end' }}>
                    <TouchableOpacity style={styles.viewButton} onPress={() => viewOrder(o.id)}>
                      <Ionicons name="eye-outline" size={15} color={C.orangeDark} />
                      <Text style={styles.viewButtonText}>View</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={{ gap: 12, marginTop: 4 }}>
              {recentOrders.map((o) => (
                <View key={o.id} style={styles.orderCard}>
                  <View style={styles.orderCardTop}>
                    <Text style={styles.tdStrong} numberOfLines={1}>{o.number}</Text>
                    <StatusBadge status={o.status} raw={o.rawStatus} />
                  </View>
                  <Text style={styles.orderCustomer} numberOfLines={1}>{o.customer}</Text>
                  <View style={styles.orderMeta}>
                    <Text style={styles.metaText}>Ordered {fmtDate(o.createdAt)}</Text>
                    <Text style={styles.metaText}>
                      {hasPickup ? `Pickup ${fmtPickup(o.pickup)}` : `Payment: ${o.payment}`}
                    </Text>
                  </View>
                  <View style={styles.orderCardBottom}>
                    <Text style={styles.orderTotal}>{peso(o.total)}</Text>
                    <TouchableOpacity style={styles.viewButton} onPress={() => viewOrder(o.id)}>
                      <Ionicons name="eye-outline" size={15} color={C.orangeDark} />
                      <Text style={styles.viewButtonText}>View</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <Text style={styles.footer}>BudgetBite Admin Panel</Text>
      </ScrollView>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */
const shadow = {
  shadowColor: '#7C2D12',
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', backgroundColor: C.bg },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: C.bg,
    gap: 12,
  },
  muted: { color: C.muted },

  /* Sidebar */
  sidebar: {
    width: 245,
    backgroundColor: C.card,
    borderRightWidth: 1,
    borderRightColor: C.border,
    padding: 20,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 36 },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { color: C.text, fontSize: 21, fontWeight: '800' },
  menuHeading: { color: C.muted, fontSize: 12, fontWeight: '600', marginBottom: 12, paddingLeft: 6 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingRight: 14,
    borderRadius: 12,
    gap: 12,
    marginBottom: 6,
    overflow: 'hidden',
  },
  activeMenuItem: { backgroundColor: C.orangeSoft },
  activeBar: { width: 4, alignSelf: 'stretch', borderRadius: 4, backgroundColor: 'transparent', marginRight: 2 },
  menuText: { color: C.text, fontSize: 14, fontWeight: '600' },
  activeMenuText: { color: C.orangeDark, fontWeight: '700' },
  sidebarBottom: { marginTop: 'auto', borderTopWidth: 1, borderTopColor: C.border, paddingTop: 14 },

  /* Main */
  main: { flex: 1 },
  content: { padding: 32, maxWidth: 1450, width: '100%', alignSelf: 'center' },

  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  pageTitle: { color: C.text, fontSize: 26, fontWeight: '800' },
  subtitle: { color: C.muted, fontSize: 14, marginTop: 4 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    paddingVertical: 5,
    paddingHorizontal: 6,
    paddingRight: 12,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: C.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: C.greenDark, fontWeight: '800' },
  profileName: { color: C.text, fontWeight: '700', fontSize: 13 },
  profileRole: { color: C.muted, fontSize: 11 },

  mobileMenu: { marginBottom: 20, flexGrow: 0 },
  mobileMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    marginRight: 9,
  },
  mobileMenuActive: { backgroundColor: C.orange, borderColor: C.orange },
  mobileMenuText: { color: C.text, fontWeight: '600', fontSize: 12 },

  /* Stats */
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 28 },
  statCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    padding: 20,
    flexGrow: 1,
    flexBasis: 200,
    minHeight: 136,
    ...shadow,
  },
  statIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  statValue: { color: C.text, fontSize: 28, fontWeight: '800' },
  statLabel: { color: C.muted, fontSize: 13, marginTop: 4 },

  /* Sections */
  sectionTitle: { color: C.text, fontSize: 18, fontWeight: '800', marginBottom: 14 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  viewAllButton: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  viewAll: { color: C.orangeDark, fontWeight: '700', fontSize: 14 },

  /* Quick actions */
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 28 },
  actionCard: {
    flexGrow: 1,
    flexBasis: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 14,
    ...shadow,
  },
  actionIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actionText: { flex: 1, color: C.text, fontWeight: '700', fontSize: 14 },

  /* Cards + charts */
  card: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 20,
    ...shadow,
  },
  chartsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 28 },
  chartCard: { flexGrow: 1, flexBasis: 320 },
  cardTitle: { color: C.text, fontSize: 16, fontWeight: '800' },
  cardSub: { color: C.muted, fontSize: 12, marginTop: 3 },
  emptyInline: { color: C.muted, fontSize: 13, marginTop: 24, textAlign: 'center' },

  barChart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 170, marginTop: 16 },
  barCol: { flex: 1, alignItems: 'center', height: '100%' },
  barValue: { color: C.muted, fontSize: 11, marginBottom: 4 },
  barTrack: {
    flex: 1,
    width: '100%',
    maxWidth: 34,
    backgroundColor: C.orangeSoft,
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: { width: '100%', backgroundColor: C.orange, borderRadius: 8 },
  barLabel: { color: C.muted, fontSize: 11, marginTop: 6 },

  distHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  distLabel: { color: C.text, fontSize: 13, fontWeight: '600' },
  distCount: { color: C.muted, fontSize: 13, fontWeight: '600' },
  distTrack: { height: 8, borderRadius: 8, backgroundColor: '#F5F0EA', overflow: 'hidden' },
  distFill: { height: '100%', borderRadius: 8 },

  /* Search */
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 16,
  },
  searchInput: { flex: 1, color: C.text, fontSize: 14, height: 44 },

  /* Table */
  tableHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: C.bg,
    borderRadius: 10,
  },
  th: { color: C.muted, fontSize: 12, fontWeight: '700' },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  td: { color: C.text, fontSize: 13, paddingRight: 8 },
  tdStrong: { color: C.text, fontSize: 13, fontWeight: '700', paddingRight: 8 },

  /* Badges + buttons */
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  viewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: C.orangeSoft,
  },
  viewButtonText: { color: C.orangeDark, fontWeight: '700', fontSize: 12 },

  /* Mobile order cards */
  orderCard: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 14,
    backgroundColor: C.card,
  },
  orderCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  orderCustomer: { color: C.text, fontSize: 14, marginTop: 8 },
  orderMeta: { marginTop: 6, gap: 2 },
  metaText: { color: C.muted, fontSize: 12 },
  orderCardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  orderTotal: { color: C.text, fontSize: 17, fontWeight: '800' },

  /* Empty / error */
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 36, gap: 6 },
  emptyTitle: { color: C.text, fontWeight: '700', fontSize: 16, marginTop: 8 },
  emptyText: { color: C.muted, fontSize: 13, textAlign: 'center', lineHeight: 20, maxWidth: 380 },
  retryButton: {
    marginTop: 10,
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: C.orange,
  },
  retryText: { color: '#FFFFFF', fontWeight: '700' },

  footer: { color: C.muted, textAlign: 'center', fontSize: 11, marginTop: 30 },
});
