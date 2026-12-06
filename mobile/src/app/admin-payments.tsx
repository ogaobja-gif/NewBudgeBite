
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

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

type Payment = {
  id: string;
  order_id: string;
  transaction_ref: string | null;
  method: string;
  amount: number;
  status: string;
  created_at: string;

  orderNumber: number | null;
  customerName: string;
  customerEmail: string;
};

const menuItems = [
  { label: 'Dashboard', icon: 'grid-outline', route: '/admin-dashboard' },
  { label: 'Products', icon: 'fast-food-outline', route: '/admin-products' },
  { label: 'Orders', icon: 'receipt-outline', route: '/admin-orders' },
  { label: 'Payments', icon: 'card-outline', route: '/admin-payments' },
] as const;

const filters = [
  { label: 'All Payments', value: 'all' },
  { label: 'Paid', value: 'paid' },
  { label: 'Pending', value: 'pending' },
  { label: 'Failed', value: 'failed' },
];

export default function AdminPayments() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);

  const [payments, setPayments] = useState<Payment[]>([]);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');

  const [selectedPayment, setSelectedPayment] =
    useState<Payment | null>(null);

  const [detailsVisible, setDetailsVisible] = useState(false);

  // LOAD PAYMENTS FROM SUPABASE

  const loadPayments = useCallback(async () => {
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('payments')
        .select(
          'id, order_id, transaction_ref, method, amount, status, created_at'
        )
        .order('created_at', { ascending: false });

      if (error) throw error;

      const paymentData = data ?? [];

      const orderIds = [
        ...new Set(paymentData.map((payment) => payment.order_id)),
      ];

      let orders: {
        id: string;
        order_number: number;
        customer_id: string;
        status: string;
      }[] = [];

      if (orderIds.length > 0) {
        const { data: orderData, error: orderError } =
          await supabase
            .from('orders')
            .select('id, order_number, customer_id, status')
            .in('id', orderIds);

        if (orderError) throw orderError;

        orders = orderData ?? [];
      }

      const customerIds = [
        ...new Set(orders.map((order) => order.customer_id)),
      ];

      let profiles: {
        id: string;
        full_name: string;
        email: string;
      }[] = [];

      if (customerIds.length > 0) {
        const { data: profileData, error: profileError } =
          await supabase
            .from('profiles')
            .select('id, full_name, email')
            .in('id', customerIds);

        if (profileError) throw profileError;

        profiles = profileData ?? [];
      }

      const mappedPayments: Payment[] = paymentData.map(
        (payment) => {
          const order = orders.find(
            (item) => item.id === payment.order_id
          );

          const customer = profiles.find(
            (profile) => profile.id === order?.customer_id
          );

          return {
            ...payment,
            amount: Number(payment.amount),
            orderNumber: order?.order_number ?? null,
            customerName:
              customer?.full_name || 'Unknown Customer',
            customerEmail:
              customer?.email || 'No email available',
          };
        }
      );

      // Hide payments linked to completed or cancelled orders without deleting any records.
      const activePayments = mappedPayments.filter((payment) => {
        const relatedOrder = orders.find(
          (order) => order.id === payment.order_id
        );

        return !['completed', 'cancelled'].includes(relatedOrder?.status?.toLowerCase() || '');
      });

      setPayments(activePayments);
    } catch (error: any) {
      Alert.alert(
        'Unable to Load Payments',
        error.message || 'Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // VERIFY ADMIN ACCESS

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
        await loadPayments();
      } catch {
        if (active) {
          router.replace('/admin-login');
        }
      } finally {
        if (active) setChecking(false);
      }
    };

    verifyAdmin();

    return () => {
      active = false;
    };
  }, [router, loadPayments]);

  // LOGOUT

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/');
    } catch {
      Alert.alert('Logout Failed', 'Please try again.');
    }
  };

  // PAYMENT STATISTICS

  const paidPayments = payments.filter(
    (payment) => payment.status.toLowerCase() === 'paid'
  );

  const pendingPayments = payments.filter(
    (payment) => payment.status.toLowerCase() === 'pending'
  );

  const failedPayments = payments.filter(
    (payment) => payment.status.toLowerCase() === 'failed'
  );

  const totalRevenue = paidPayments.reduce(
    (total, payment) => total + payment.amount,
    0
  );

  // SEARCH AND FILTER

  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        (payment.orderNumber?.toString() || '').includes(search) ||
        payment.customerName.toLowerCase().includes(searchText) ||
        payment.customerEmail.toLowerCase().includes(searchText) ||
        (payment.transaction_ref || '')
          .toLowerCase()
          .includes(searchText);

      const matchesFilter =
        activeFilter === 'all' ||
        payment.status.toLowerCase() === activeFilter;

      return matchesSearch && matchesFilter;
    });
  }, [payments, search, activeFilter]);

  // HELPERS

  const firstName =
    user?.fullName.split(' ')[0] || 'Admin';

  const formatCurrency = (amount: number) =>
    `₱${amount.toLocaleString('en-PH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const formatDate = (date: string) =>
    new Date(date).toLocaleString('en-PH', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

  const getStatusStyle = (status: string) => {
    switch (status.toLowerCase()) {
      case 'paid':
        return styles.paidBadge;
      case 'failed':
        return styles.failedBadge;
      case 'pending':
        return styles.pendingBadge;
      default:
        return styles.pendingBadge;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case 'paid':
        return 'checkmark-circle';
      case 'failed':
        return 'close-circle';
      default:
        return 'time-outline';
    }
  };

  // LOADING SCREEN

  if (checking || !user) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator
          size="large"
          color={colors.primary}
        />
        <Text style={styles.muted}>
          Verifying administrator access...
        </Text>
      </View>
    );
  }

  // MAIN PAGE

  return (
    <View style={styles.container}>

      {/* DESKTOP SIDEBAR */}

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
            const active = item.label === 'Payments';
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

        {/* HEADER */}

        <View style={styles.topBar}>
          <View>
            <Text style={styles.pageTitle}>
              Payments Management
            </Text>

            <Text style={styles.subtitle}>
              Monitor customer transactions and payments.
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
                  index === 3 && styles.mobileMenuActive,
                ]}
                onPress={() => router.push(item.route as any)}
              >
                <Ionicons
                  name={item.icon as any}
                  size={17}
                  color={
                    index === 3 ? colors.white : colors.ink
                  }
                />

                <Text
                  style={[
                    styles.mobileMenuText,
                    index === 3 && { color: colors.white },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* PAYMENT STATISTICS */}

        <View style={styles.statsGrid}>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons
              name="card-outline"
              size={23}
              color={colors.primaryDark}
            />
            </View>

            <Text style={styles.statValue}>
              {payments.length}
            </Text>

            <Text style={styles.statLabel}>
              Total Payments
            </Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#DCFCE7' }]}>
              <Ionicons
              name="wallet-outline"
              size={23}
              color={colors.adminAccent}
            />
            </View>

            <Text style={styles.statValue}>
              {formatCurrency(totalRevenue)}
            </Text>

            <Text style={styles.statLabel}>
              Paid Revenue
            </Text>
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
              {pendingPayments.length}
            </Text>

            <Text style={styles.statLabel}>
              Pending Payments
            </Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#FEE2E2' }]}>
              <Ionicons
              name="close-circle-outline"
              size={23}
              color="#DC2626"
            />
            </View>

            <Text style={styles.statValue}>
              {failedPayments.length}
            </Text>

            <Text style={styles.statLabel}>
              Failed Payments
            </Text>
          </View>
        </View>

        {/* TRANSACTION HEADER */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Transaction Records
            </Text>

            <Text style={styles.subtitle}>
              View customer payment transactions.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={loadPayments}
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
            placeholder="Search order, customer or reference..."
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

        {/* PAYMENT RESULTS */}

        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator
              size="large"
              color={colors.primary}
            />
            <Text style={styles.emptyText}>
              Loading payments...
            </Text>
          </View>
        ) : filteredPayments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="card-outline"
              size={48}
              color={colors.muted}
            />

            <Text style={styles.emptyTitle}>
              No Payments Found
            </Text>

            <Text style={styles.emptyText}>
              Customer payment records will appear here.
            </Text>
          </View>
        ) : (
          filteredPayments.map((payment) => (
            <TouchableOpacity
              key={payment.id}
              style={styles.paymentCard}
              onPress={() => {
                setSelectedPayment(payment);
                setDetailsVisible(true);
              }}
            >
              <View style={styles.paymentTop}>
                <View>
                  <Text style={styles.orderNumber}>
                    {payment.orderNumber !== null
                      ? `Order #${payment.orderNumber}`
                      : 'Order unavailable'}
                  </Text>

                  <Text style={styles.orderDate}>
                    {formatDate(payment.created_at)}
                  </Text>
                </View>

                <View style={getStatusStyle(payment.status)}>
                  <Ionicons
                    name={getStatusIcon(payment.status) as any}
                    size={13}
                    color={colors.ink}
                  />

                  <Text style={styles.statusText}>
                    {payment.status}
                  </Text>
                </View>
              </View>

              <View style={styles.orderDivider} />

              <Text style={styles.customerName}>
                {payment.customerName}
              </Text>

              <Text style={styles.customerEmail}>
                {payment.customerEmail}
              </Text>

              <View style={styles.paymentBottom}>
                <View>
                  <Text style={styles.orderDate}>
                    Payment Method
                  </Text>

                  <Text style={styles.paymentMethod}>
                    {payment.method}
                  </Text>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.orderDate}>
                    Amount
                  </Text>

                  <Text style={styles.amount}>
                    {formatCurrency(payment.amount)}
                  </Text>
                </View>
              </View>

              <Text style={styles.transactionRef}>
                Reference: {payment.transaction_ref || 'N/A'}
              </Text>

              <Text style={styles.viewDetails}>
                View Payment Details →
              </Text>
            </TouchableOpacity>
          ))
        )}

        <Text style={styles.footer}>
          BudgeBite Admin Panel
        </Text>

      </ScrollView>

      {/* PAYMENT DETAILS MODAL */}

      <Modal
        visible={detailsVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailsVisible(false)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.modalContent}>

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Payment Details
              </Text>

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

            {selectedPayment && (
              <ScrollView>

                <Text style={styles.detailLabel}>
                  Order Number
                </Text>

                <Text style={styles.detailValue}>
                  {selectedPayment.orderNumber !== null
                    ? `#${selectedPayment.orderNumber}`
                    : 'Unavailable'}
                </Text>

                <Text style={styles.detailLabel}>
                  Customer Name
                </Text>

                <Text style={styles.detailValue}>
                  {selectedPayment.customerName}
                </Text>

                <Text style={styles.detailLabel}>
                  Customer Email
                </Text>

                <Text style={styles.detailValue}>
                  {selectedPayment.customerEmail}
                </Text>

                <Text style={styles.detailLabel}>
                  Transaction Reference
                </Text>

                <Text style={styles.detailValue}>
                  {selectedPayment.transaction_ref || 'N/A'}
                </Text>

                <Text style={styles.detailLabel}>
                  Payment Method
                </Text>

                <Text style={styles.detailValue}>
                  {selectedPayment.method}
                </Text>

                <Text style={styles.detailLabel}>
                  Payment Amount
                </Text>

                <Text style={styles.amount}>
                  {formatCurrency(selectedPayment.amount)}
                </Text>

                <Text style={styles.detailLabel}>
                  Payment Status
                </Text>

                <View
                  style={[
                    getStatusStyle(selectedPayment.status),
                    { alignSelf: 'flex-start', marginTop: 7 },
                  ]}
                >
                  <Text style={styles.statusText}>
                    {selectedPayment.status}
                  </Text>
                </View>

                <Text style={styles.detailLabel}>
                  Payment Date
                </Text>

                <Text style={styles.detailValue}>
                  {formatDate(selectedPayment.created_at)}
                </Text>

              </ScrollView>
            )}

          </View>
        </View>
      </Modal>

    </View>
  );
}

// STYLES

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
    fontSize: 23,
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

  paymentCard: {
    ...cardShadow,
    backgroundColor: colors.white,
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },

  paymentTop: {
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

  paymentBottom: {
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

  paidBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  pendingBadge: {
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  failedBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  statusText: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
  },

  transactionRef: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 15,
  },

  viewDetails: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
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
});
