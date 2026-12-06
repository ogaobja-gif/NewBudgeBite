
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';

import {
  restoreSession,
  logout,
  User,
} from '../services/authService';

import { supabase } from '../../lib/supabase';

// BudgetBite admin theme: light orange + green on cream (local to the admin screens).
const colors = {
  primary: '#F97316',
  primaryDark: '#EA580C',
  primarySoft: '#FFEDD5',
  cream: '#FFF7ED',
  white: '#FFFFFF',
  ink: '#292015',
  muted: '#78716C',
  border: '#EDE5DA',
  adminDark: '#FFFFFF',
  adminAccent: '#78716C',
  success: '#16A34A',
  successBg: '#DCFCE7',
  error: '#DC2626',
  errorBg: '#FEE2E2',
};

const cardShadow = {
  shadowColor: '#7C2D12',
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;

type Order = {
  id: string;
  order_number: number;
  customer_id: string;
  status: string;
  payment_method: string;
  total_amount: number;
  created_at: string;
  customerName: string;
  customerEmail: string;
};

const menuItems = [
  { label: 'Dashboard', icon: 'grid-outline', route: '/admin-dashboard' },
  { label: 'Products', icon: 'fast-food-outline', route: '/admin-products' },
  { label: 'Orders', icon: 'receipt-outline', route: '/admin-orders' },
  { label: 'Payments', icon: 'card-outline', route: '/admin-payments' },
] as const;

const statusOptions = [
  'pending',
  'preparing',
  'ready',
];

export default function AdminOrders() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams<{ orderId?: string }>();
  const openedOrderId = useRef<string | null>(null);
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailsVisible, setDetailsVisible] = useState(false);
  const [updating, setUpdating] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('orders')
        .select(
          'id, order_number, customer_id, status, payment_method, total_amount, created_at'
        )
        .order('created_at', { ascending: false });

      if (error) throw error;

      const orderData = data ?? [];

      const customerIds = [
        ...new Set(orderData.map((order) => order.customer_id)),
      ];

      let profiles: {
        id: string;
        full_name: string;
        email: string;
      }[] = [];

      if (customerIds.length > 0) {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', customerIds);

        if (profileError) throw profileError;

        profiles = profileData ?? [];
      }

      const mappedOrders: Order[] = orderData
        .filter(
          (order) =>
            !['completed', 'cancelled'].includes(
              String(order.status).toLowerCase()
            )
        )
        .map((order) => {
          const customer = profiles.find(
            (profile) => profile.id === order.customer_id
          );

          return {
            ...order,
            total_amount: Number(order.total_amount),
            customerName: customer?.full_name || 'Unknown Customer',
            customerEmail: customer?.email || 'No email available',
          };
        });

      setOrders(mappedOrders);
    } catch (error: any) {
      Alert.alert(
        'Unable to Load Orders',
        error.message || 'Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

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
        await loadOrders();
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
  }, [router, loadOrders]);

  // Open the order details when arriving from the dashboard ("View" button).
  useEffect(() => {
    if (!orderId || openedOrderId.current === String(orderId)) return;
    const match = orders.find((order) => order.id === String(orderId));
    if (match) {
      openedOrderId.current = String(orderId);
      setSelectedOrder(match);
      setDetailsVisible(true);
    }
  }, [orderId, orders]);

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/');
    } catch {
      Alert.alert('Logout Failed', 'Please try again.');
    }
  };

  const updateOrderStatus = async (newStatus: string, orderToUpdate?: Order) => {
    const targetOrder = orderToUpdate || selectedOrder;
    if (!targetOrder) return;

    setUpdating(true);

    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: newStatus })
        .eq('id', targetOrder.id);

      if (error) throw error;

      if (['completed', 'cancelled'].includes(newStatus.toLowerCase())) {
        // Keep the record in Supabase, but remove it from this active Orders screen.
        setOrders((previous) =>
          previous.filter((order) => order.id !== targetOrder.id)
        );
        setDetailsVisible(false);
        setSelectedOrder(null);
      } else {
        setOrders((previous) =>
          previous.map((order) =>
            order.id === targetOrder.id
              ? { ...order, status: newStatus }
              : order
          )
        );

        if (selectedOrder?.id === targetOrder.id) {
          setSelectedOrder({ ...targetOrder, status: newStatus });
        }
      }

      Alert.alert(
        'Success',
        newStatus.toLowerCase() === 'completed'
          ? 'Order marked as picked up and removed from the active list.'
          : newStatus.toLowerCase() === 'cancelled'
          ? 'Order cancelled and removed from the active list.'
          : 'Order status updated successfully.'
      );
    } catch (error: any) {
      Alert.alert(
        'Update Failed',
        error.message || 'Unable to update order status.'
      );
    } finally {
      setUpdating(false);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      // Completed and cancelled orders stay in Supabase but are hidden from this active list.
      if (['completed', 'cancelled'].includes(order.status.toLowerCase())) {
        return false;
      }

      const matchesSearch =
        order.order_number.toString().includes(search) ||
        order.customerName.toLowerCase().includes(search.toLowerCase()) ||
        order.customerEmail.toLowerCase().includes(search.toLowerCase());

      const matchesFilter =
        activeFilter === 'all' ||
        order.status.toLowerCase() === activeFilter;

      return matchesSearch && matchesFilter;
    });
  }, [orders, search, activeFilter]);

  const countStatus = (status: string) =>
    orders.filter(
      (order) => order.status.toLowerCase() === status
    ).length;

  const firstName = user?.fullName.split(' ')[0] || 'Admin';

  const formatDate = (date: string) =>
    new Date(date).toLocaleString('en-PH', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

  const getStatusStyle = (status: string) => {
    switch (status.toLowerCase()) {
      case 'completed':
        return styles.completedBadge;
      case 'cancelled':
        return styles.cancelledBadge;
      case 'ready':
        return styles.readyBadge;
      case 'preparing':
        return styles.preparingBadge;
      default:
        return styles.pendingBadge;
    }
  };

  if (checking || !user) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.muted}>Verifying administrator access...</Text>
      </View>
    );
  }

  const filters = [
    { label: 'All Orders', value: 'all' },
    { label: 'Pending', value: 'pending' },
    { label: 'Preparing', value: 'preparing' },
    { label: 'Ready', value: 'ready' },
  ];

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

          {menuItems.map((item) => {
            const active = item.label === 'Orders';
            return (
              <TouchableOpacity
                key={item.label}
                style={[styles.menuItem, active && styles.activeMenuItem]}
                onPress={() => router.push(item.route as any)}
              >
                <View style={[styles.activeBar, active && { backgroundColor: colors.primary }]} />
                <Ionicons
                  name={item.icon as any}
                  size={20}
                  color={active ? colors.primaryDark : colors.adminAccent}
                />
                <Text style={[styles.menuText, active && styles.activeMenuText]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          <View style={styles.sidebarBottom}>
            <View style={styles.adminInfo}>
              <View style={styles.adminAvatar}>
                <Text style={styles.adminAvatarText}>
                  {(user.fullName || 'A').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.adminName} numberOfLines={1}>
                  {user.fullName || 'Administrator'}
                </Text>
                <Text style={styles.adminRole}>Administrator</Text>
              </View>
            </View>

            <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
              <View style={styles.activeBar} />
              <Ionicons name="log-out-outline" size={20} color={colors.adminAccent} />
              <Text style={styles.menuText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ScrollView
        style={styles.main}
        contentContainerStyle={[
          styles.content,
          !isDesktop && { padding: 18 },
        ]}
      >
        {/* PAGE HEADER */}
        <View style={styles.topBar}>
          <View>
            <Text style={styles.pageTitle}>Orders Management</Text>
            <Text style={styles.subtitle}>
              Monitor and manage customer orders.
            </Text>
          </View>

          {!isDesktop && (
            <TouchableOpacity onPress={handleLogout}>
              <Ionicons
                name="log-out-outline"
                size={25}
                color={colors.primaryDark}
              />
            </TouchableOpacity>
          )}
        </View>

        {/* MOBILE NAVIGATION */}
        {!isDesktop && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.mobileMenu}
          >
            {menuItems.map((item, index) => (
              <TouchableOpacity
                key={item.label}
                style={[
                  styles.mobileMenuItem,
                  index === 2 && styles.mobileMenuActive,
                ]}
                onPress={() => router.push(item.route as any)}
              >
                <Ionicons
                  name={item.icon as any}
                  size={17}
                  color={index === 2 ? colors.white : colors.ink}
                />
                <Text
                  style={[
                    styles.mobileMenuText,
                    index === 2 && { color: colors.white },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* OVERVIEW */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons
              name="receipt-outline"
              size={23}
              color={colors.primaryDark}
            />
            </View>
            <Text style={styles.statValue}>{orders.length}</Text>
            <Text style={styles.statLabel}>Total Orders</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons
              name="time-outline"
              size={23}
              color={colors.primary}
            />
            </View>
            <Text style={styles.statValue}>
              {countStatus('pending')}
            </Text>
            <Text style={styles.statLabel}>Pending Orders</Text>
          </View>

        </View>

        {/* ORDERS LIST */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Customer Orders</Text>
            <Text style={styles.subtitle}>
              View and update customer orders.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={loadOrders}
          >
            <Ionicons
              name="refresh-outline"
              size={18}
              color={colors.primaryDark}
            />
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
        </View>

        {/* SEARCH */}
        <View style={styles.searchBox}>
          <Ionicons
            name="search-outline"
            size={20}
            color={colors.muted}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search order number or customer..."
            placeholderTextColor={colors.muted}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* FILTERS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
        >
          {filters.map((filter) => (
            <TouchableOpacity
              key={filter.value}
              onPress={() => setActiveFilter(filter.value)}
              style={[
                styles.filterButton,
                activeFilter === filter.value &&
                  styles.activeFilterButton,
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  activeFilter === filter.value &&
                    styles.activeFilterText,
                ]}
              >
                {filter.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* ORDER RESULTS */}
        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator
              size="large"
              color={colors.primary}
            />
            <Text style={styles.emptyText}>Loading orders...</Text>
          </View>
        ) : filteredOrders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="receipt-outline"
              size={48}
              color={colors.muted}
            />
            <Text style={styles.emptyTitle}>
              No Orders Found
            </Text>
            <Text style={styles.emptyText}>
              Orders placed by customers will appear here.
            </Text>
          </View>
        ) : (
          filteredOrders.map((order) => (
            <View key={order.id} style={styles.orderCard}>
              <View style={styles.orderTop}>
                <View>
                  <Text style={styles.orderNumber}>
                    Order #{order.order_number}
                  </Text>
                  <Text style={styles.orderDate}>
                    {formatDate(order.created_at)}
                  </Text>
                </View>

                <View style={getStatusStyle(order.status)}>
                  <Text style={styles.statusText}>
                    {order.status}
                  </Text>
                </View>
              </View>

              <View style={styles.orderDivider} />

              <Text style={styles.customerName}>
                {order.customerName}
              </Text>
              <Text style={styles.customerEmail}>
                {order.customerEmail}
              </Text>

              <View style={styles.orderBottom}>
                <View>
                  <Text style={styles.orderDate}>Payment Method</Text>
                  <Text style={styles.paymentMethod}>
                    {order.payment_method}
                  </Text>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.orderDate}>Total Amount</Text>
                  <Text style={styles.amount}>
                    ₱{order.total_amount.toFixed(2)}
                  </Text>
                </View>
              </View>

              <View style={styles.orderActions}>
                <TouchableOpacity
                  style={styles.actionDetailsButton}
                  onPress={() => {
                    setSelectedOrder(order);
                    setDetailsVisible(true);
                  }}
                >
                  <Ionicons name="eye-outline" size={17} color={colors.primaryDark} />
                  <Text style={styles.actionDetailsText}>Details</Text>
                </TouchableOpacity>

                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={styles.cancelOrderButton}
                    onPress={() => {
                      const message = `Are you sure you want to cancel Order #${order.order_number}?`;

                      // Alert.alert is not consistently supported on Expo Web.
                      if (Platform.OS === 'web') {
                        const confirmed = window.confirm(message);
                        if (confirmed) {
                          updateOrderStatus('cancelled', order);
                        }
                        return;
                      }

                      Alert.alert('Cancel Order', message, [
                        { text: 'Keep Order', style: 'cancel' },
                        {
                          text: 'Cancel Order',
                          style: 'destructive',
                          onPress: () => updateOrderStatus('cancelled', order),
                        },
                      ]);
                    }}
                  >
                    <Ionicons name="close" size={19} color="#FFFFFF" />
                    <Text style={styles.actionButtonText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.completeOrderButton}
                    onPress={() => updateOrderStatus('completed', order)}
                  >
                    <Ionicons name="checkmark" size={19} color="#FFFFFF" />
                    <Text style={styles.actionButtonText}>Picked Up</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))
        )}

        <Text style={styles.footer}>BudgeBite Admin Panel</Text>
      </ScrollView>

      {/* ORDER DETAILS MODAL */}
      <Modal
        visible={detailsVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailsVisible(false)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Order Details</Text>

              <TouchableOpacity
                onPress={() => setDetailsVisible(false)}
              >
                <Ionicons
                  name="close"
                  size={25}
                  color={colors.ink}
                />
              </TouchableOpacity>
            </View>

            {selectedOrder && (
              <ScrollView>
                <Text style={styles.detailLabel}>Order Number</Text>
                <Text style={styles.detailValue}>
                  #{selectedOrder.order_number}
                </Text>

                <Text style={styles.detailLabel}>Customer</Text>
                <Text style={styles.detailValue}>
                  {selectedOrder.customerName}
                </Text>

                <Text style={styles.detailLabel}>Email</Text>
                <Text style={styles.detailValue}>
                  {selectedOrder.customerEmail}
                </Text>

                <Text style={styles.detailLabel}>Payment Method</Text>
                <Text style={styles.detailValue}>
                  {selectedOrder.payment_method}
                </Text>

                <Text style={styles.detailLabel}>Total Amount</Text>
                <Text style={styles.amount}>
                  ₱{selectedOrder.total_amount.toFixed(2)}
                </Text>

                <Text style={styles.detailLabel}>Order Date</Text>
                <Text style={styles.detailValue}>
                  {formatDate(selectedOrder.created_at)}
                </Text>

                <Text style={styles.detailLabel}>
                  Update Order Status
                </Text>

                {statusOptions.map((status) => (
                  <TouchableOpacity
                    key={status}
                    disabled={
                      updating ||
                      selectedOrder.status.toLowerCase() === status
                    }
                    style={[
                      styles.statusOption,
                      selectedOrder.status.toLowerCase() === status &&
                        styles.selectedStatusOption,
                    ]}
                    onPress={() => updateOrderStatus(status)}
                  >
                    <Text
                      style={[
                        styles.statusOptionText,
                        selectedOrder.status.toLowerCase() === status &&
                          styles.selectedStatusText,
                      ]}
                    >
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </Text>

                    {selectedOrder.status.toLowerCase() === status && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={colors.primaryDark}
                      />
                    )}
                  </TouchableOpacity>
                ))}

                {updating && (
                  <ActivityIndicator
                    color={colors.primary}
                    style={{ marginTop: 12 }}
                  />
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.cream,
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.cream,
    gap: 12,
  },
  muted: {
    color: colors.muted,
  },
  sidebar: {
    width: 245,
    backgroundColor: colors.white,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    padding: 20,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 36 },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { color: colors.ink, fontSize: 21, fontWeight: '800' },
  menuHeading: { color: colors.muted, fontSize: 12, fontWeight: '600', marginBottom: 12, paddingLeft: 6 },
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
  activeMenuItem: { backgroundColor: colors.primarySoft },
  activeBar: { width: 4, alignSelf: 'stretch', borderRadius: 4, backgroundColor: 'transparent', marginRight: 2 },
  menuText: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  activeMenuText: { color: colors.primaryDark, fontWeight: '700' },
  sidebarBottom: { marginTop: 'auto', borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 14 },
  adminInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10, paddingHorizontal: 4 },
  adminAvatar: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.successBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminAvatarText: { color: '#15803D', fontWeight: '800' },
  adminName: { color: colors.ink, fontWeight: '700', fontSize: 13 },
  adminRole: { color: colors.muted, fontSize: 12, marginTop: 2 },
  main: {
    flex: 1,
  },
  content: {
    padding: 32,
    maxWidth: 1450,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 28,
  },
  pageTitle: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 5,
  },
  mobileMenu: {
    marginBottom: 22,
    flexGrow: 0,
  },
  mobileMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.white,
    marginRight: 9,
  },
  mobileMenuActive: {
    backgroundColor: colors.primaryDark,
  },
  mobileMenuText: {
    color: colors.ink,
    fontWeight: '600',
    fontSize: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 32,
  },
  statCard: {
    ...cardShadow,
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 19,
    flexGrow: 1,
    flexBasis: 180,
    minHeight: 125,
  },
  statIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    color: colors.ink,
    fontSize: 25,
    fontWeight: '800',
    marginTop: 10,
  },
  statLabel: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 5,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 5,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 10,
    backgroundColor: colors.primarySoft,
    borderRadius: 9,
  },
  refreshText: {
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    padding: 14,
    color: colors.ink,
    fontSize: 14,
    outlineStyle: 'none',
  } as any,
  filterScroll: {
    marginBottom: 20,
    flexGrow: 0,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.white,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  activeFilterButton: {
    backgroundColor: colors.primaryDark,
    borderColor: colors.primaryDark,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.ink,
  },
  activeFilterText: {
    color: colors.white,
  },
  orderCard: {
    ...cardShadow,
    backgroundColor: colors.white,
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  orderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  orderNumber: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '800',
  },
  orderDate: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 5,
  },
  orderDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 15,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  customerEmail: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 4,
  },
  orderBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  paymentMethod: {
    color: colors.ink,
    fontWeight: '600',
    marginTop: 5,
    fontSize: 13,
  },
  amount: {
    color: colors.primaryDark,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 5,
  },
  pendingBadge: {
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },
  preparingBadge: {
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },
  readyBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },
  completedBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },
  cancelledBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },
  statusText: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  viewDetails: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 15,
  },
  orderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 16,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionDetailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  actionDetailsText: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: '700',
  },
  cancelOrderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 9,
  },
  completeOrderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#16A34A',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 9,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: colors.ink,
    fontWeight: '700',
    fontSize: 16,
    marginTop: 14,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  footer: {
    color: colors.muted,
    textAlign: 'center',
    fontSize: 11,
    marginTop: 30,
  },
  modalBackground: {
    flex: 1,
    backgroundColor: 'rgba(63,63,70,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '85%',
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: colors.ink,
    fontSize: 21,
    fontWeight: '800',
  },
  detailLabel: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 15,
  },
  detailValue: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 5,
  },
  statusOption: {
    padding: 13,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9,
    marginTop: 9,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectedStatusOption: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryDark,
  },
  statusOptionText: {
    color: colors.ink,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  selectedStatusText: {
    color: colors.primaryDark,
  },
});
