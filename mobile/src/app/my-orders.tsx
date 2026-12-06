
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { supabase } from '../../lib/supabase';
// BudgetBite theme: orange = brand, green = positive, cream + white = surfaces.
const colors = {
  primary: '#F97316',
  primaryDark: '#EA580C',
  primarySoft: '#FFEDD5',
  green: '#16A34A',
  greenDark: '#15803D',
  greenSoft: '#DCFCE7',
  cream: '#FFF7ED',
  white: '#FFFFFF',
  ink: '#3F3F46',
  muted: '#78716C',
  border: '#E7DED4',
  error: '#DC2626',
};

const cardShadow = {
  shadowColor: '#7C2D12',
  shadowOpacity: 0.07,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;

interface OrderItem {
  id: string;
  order_id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
}

interface Payment {
  id: string;
  order_id: string;
  method: string;
  amount: number;
  status: string;
  transaction_ref: string | null;
}

interface Order {
  id: string;
  order_number: number | string;
  status: string;
  payment_method: string;
  total_amount: number;
  created_at: string;
  items: OrderItem[];
  payment: Payment | null;
}

export default function MyOrders() {
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const formatPrice = (price: number) => {
    return `₱${Number(price || 0).toFixed(2)}`;
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  // Group orders using the device's local calendar date.
  const getDateKey = (date: string) => {
    const value = new Date(date);
    return `${value.getFullYear()}-${value.getMonth()}-${value.getDate()}`;
  };

  const getDateHeading = (date: string) => {
    const orderDate = new Date(date);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (getDateKey(date) === getDateKey(today.toISOString())) {
      return 'TODAY';
    }

    if (getDateKey(date) === getDateKey(yesterday.toISOString())) {
      return 'YESTERDAY';
    }

    return orderDate.toLocaleDateString('en-PH', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).toUpperCase();
  };

  const groupedOrders = orders.reduce<
    { key: string; heading: string; date: string; orders: Order[] }[]
  >((groups, order) => {
    const key = getDateKey(order.created_at);
    const existingGroup = groups.find((group) => group.key === key);

    if (existingGroup) {
      existingGroup.orders.push(order);
    } else {
      groups.push({
        key,
        heading: getDateHeading(order.created_at),
        date: order.created_at,
        orders: [order],
      });
    }

    return groups;
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        setOrders([]);
        return;
      }

      // GET CUSTOMER ORDERS
      const { data: orderData, error: orderError } =
        await supabase
          .from('orders')
          .select(
            'id, order_number, status, payment_method, total_amount, created_at'
          )
          .eq('customer_id', user.id)
          .order('created_at', { ascending: false });

      if (orderError) throw orderError;

      if (!orderData || orderData.length === 0) {
        setOrders([]);
        return;
      }

      const orderIds = orderData.map((order) => order.id);

      // GET ORDER ITEMS
      const { data: itemData, error: itemError } =
        await supabase
          .from('order_items')
          .select(
            'id, order_id, product_name, unit_price, quantity'
          )
          .in('order_id', orderIds);

      if (itemError) throw itemError;

      // GET PAYMENTS
      const { data: paymentData, error: paymentError } =
        await supabase
          .from('payments')
          .select(
            'id, order_id, method, amount, status, transaction_ref'
          )
          .in('order_id', orderIds)
          .order('created_at', { ascending: false });

      if (paymentError) throw paymentError;

      // COMBINE ORDER INFORMATION
      const formattedOrders: Order[] = orderData.map((order) => {
        const items = (itemData || []).filter(
          (item) => item.order_id === order.id
        );

        const payment = (paymentData || []).find(
          (payment) => payment.order_id === order.id
        );

        return {
          ...order,
          total_amount: Number(order.total_amount || 0),
          items: items.map((item) => ({
            ...item,
            unit_price: Number(item.unit_price || 0),
          })),
          payment: payment || null,
        };
      });

      setOrders(formattedOrders);
    } catch (error: any) {
      console.error('My Orders Error:', error);

      Alert.alert(
        'Unable to Load Orders',
        error?.message || 'Something went wrong while loading your orders.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  const getStatusColor = (status: string) => {
    const value = status?.toLowerCase();

    if (
      value === 'completed' ||
      value === 'delivered' ||
      value === 'approved' ||
      value === 'paid'
    ) {
      return '#15803D';
    }

    if (
      value === 'cancelled' ||
      value === 'rejected' ||
      value === 'failed'
    ) {
      return colors.error;
    }

    return '#EA580C';
  };

  const getStatusBackground = (status: string) => {
    const value = status?.toLowerCase();

    if (
      value === 'completed' ||
      value === 'delivered' ||
      value === 'approved' ||
      value === 'paid'
    ) {
      return '#DCFCE7';
    }

    if (
      value === 'cancelled' ||
      value === 'rejected' ||
      value === 'failed'
    ) {
      return '#FCE8E8';
    }

    return '#FFEDD5';
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator
          size="large"
          color={colors.primaryDark}
        />
        <Text style={styles.loadingText}>
          Loading your orders...
        </Text>
      </View>
    );
  }

  const selectedGroup = groupedOrders.find(
    (group) => group.key === selectedDateKey
  );

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            if (selectedDateKey) {
              setSelectedDateKey(null);
            } else {
              router.back();
            }
          }}
        >
          <Ionicons
            name="arrow-back"
            size={23}
            color={colors.primaryDark}
          />
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>
            {selectedGroup ? selectedGroup.heading : 'My Orders'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {selectedGroup
              ? 'Orders placed on this date'
              : 'Select a date to view your orders'}
          </Text>
        </View>

        <TouchableOpacity onPress={onRefresh}>
          <Ionicons
            name="refresh-outline"
            size={24}
            color={colors.primaryDark}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primaryDark]}
          />
        }
      >
        {orders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="receipt-outline"
                size={70}
                color={colors.primaryDark}
              />
            </View>
            <Text style={styles.emptyTitle}>No Orders Yet</Text>
            <Text style={styles.emptySubtitle}>
              Your orders will appear here once you complete your first checkout.
            </Text>
            <TouchableOpacity
              style={styles.shopButton}
              onPress={() => router.replace('/home' as any)}
            >
              <Ionicons
                name="restaurant-outline"
                size={20}
                color="#FFFFFF"
              />
              <Text style={styles.shopButtonText}>Browse Menu</Text>
            </TouchableOpacity>
          </View>
        ) : selectedGroup ? (
          <>
            <View style={styles.detailDateCard}>
              <View style={styles.detailDateIcon}>
                <Ionicons
                  name="calendar-outline"
                  size={25}
                  color={colors.primaryDark}
                />
              </View>
              <View style={styles.detailDateText}>
                <Text style={styles.detailDateTitle}>
                  {new Date(selectedGroup.date).toLocaleDateString('en-PH', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </Text>
                <Text style={styles.detailDateSubtitle}>
                  {selectedGroup.orders.length}{' '}
                  {selectedGroup.orders.length === 1 ? 'order' : 'orders'} on this day
                </Text>
              </View>
            </View>

            {selectedGroup.orders.map((order) => (
              <View key={order.id} style={styles.orderCard}>
                <View style={styles.orderHeader}>
                  <View>
                    <Text style={styles.orderNumber}>
                      Order #{order.order_number}
                    </Text>
                    <Text style={styles.orderDate}>
                      {formatDate(order.created_at)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: getStatusBackground(order.status) },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: getStatusColor(order.status) },
                      ]}
                    >
                      {order.status || 'Pending'}
                    </Text>
                  </View>
                </View>

                <View style={styles.divider} />
                <Text style={styles.itemsTitle}>Ordered Products</Text>

                {order.items.length > 0 ? (
                  order.items.map((item) => (
                    <View key={item.id} style={styles.itemRow}>
                      <View style={styles.itemIcon}>
                        <Ionicons
                          name="fast-food-outline"
                          size={25}
                          color={colors.primaryDark}
                        />
                      </View>
                      <View style={styles.itemDetails}>
                        <Text style={styles.productName}>
                          {item.product_name}
                        </Text>
                        <Text style={styles.itemQuantity}>
                          Qty: {item.quantity} × {formatPrice(item.unit_price)}
                        </Text>
                      </View>
                      <Text style={styles.itemTotal}>
                        {formatPrice(item.unit_price * item.quantity)}
                      </Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.emptyItemsText}>
                    No item details found for this order.
                  </Text>
                )}

                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Payment Method</Text>
                  <Text style={styles.infoValue}>
                    {order.payment?.method || order.payment_method || 'Not specified'}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Payment Status</Text>
                  <Text
                    style={[
                      styles.infoValue,
                      { color: getStatusColor(order.payment?.status || 'Pending') },
                    ]}
                  >
                    {order.payment?.status || 'Pending'}
                  </Text>
                </View>

                {order.payment?.transaction_ref ? (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Transaction Reference</Text>
                    <Text style={styles.infoValue}>
                      {order.payment.transaction_ref}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.divider} />
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total Amount</Text>
                  <Text style={styles.totalAmount}>
                    {formatPrice(order.total_amount)}
                  </Text>
                </View>
              </View>
            ))}
          </>
        ) : (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Order History</Text>
              <Text style={styles.orderCount}>
                {orders.length} {orders.length === 1 ? 'Order' : 'Orders'}
              </Text>
            </View>

            {groupedOrders.map((group) => (
              <TouchableOpacity
                key={group.key}
                activeOpacity={0.8}
                style={styles.dateCard}
                onPress={() => setSelectedDateKey(group.key)}
              >
                <View style={styles.dateCardIcon}>
                  <Ionicons
                    name="calendar"
                    size={25}
                    color={colors.primaryDark}
                  />
                </View>

                <View style={styles.dateCardDetails}>
                  <Text style={styles.dateCardHeading}>
                    {group.heading}
                  </Text>
                  <Text style={styles.dateCardSubheading}>
                    {new Date(group.date).toLocaleDateString('en-PH', {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </Text>
                  <Text style={styles.dateCardCount}>
                    {group.orders.length}{' '}
                    {group.orders.length === 1 ? 'order' : 'orders'} placed
                  </Text>
                </View>

                <View style={styles.dateCardRight}>
                  <View style={styles.dateCountBadge}>
                    <Text style={styles.dateCountText}>
                      {group.orders.length}
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={21}
                    color={colors.muted}
                  />
                </View>
              </TouchableOpacity>
            ))}
          </>
        )}

        <View style={{ height: 25 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.cream,
  },

  loadingText: {
    marginTop: 12,
    color: colors.muted,
    fontSize: 13,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 45,
    paddingBottom: 18,
    backgroundColor: colors.white,
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },

  headerTitleContainer: {
    flex: 1,
    marginLeft: 12,
  },

  headerTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: colors.ink,
  },

  headerSubtitle: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },

  scrollContent: {
    padding: 18,
    flexGrow: 1,
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.ink,
  },

  orderCount: {
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 12,
  },

  dateCard: {
    ...cardShadow,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
  },

  dateCardIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 13,
  },

  dateCardDetails: {
    flex: 1,
  },

  dateCardHeading: {
    fontSize: 14,
    fontWeight: '900',
    color: colors.ink,
  },

  dateCardSubheading: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
  },

  dateCardCount: {
    fontSize: 11,
    color: colors.primaryDark,
    fontWeight: '700',
    marginTop: 6,
  },

  dateCardRight: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 9,
    marginLeft: 8,
  },

  detailDateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },

  detailDateIcon: {
    width: 45,
    height: 45,
    borderRadius: 12,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  detailDateText: {
    flex: 1,
  },

  detailDateTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.ink,
  },

  detailDateSubtitle: {
    fontSize: 11,
    color: colors.primaryDark,
    fontWeight: '700',
    marginTop: 4,
  },

  emptyItemsText: {
    color: colors.muted,
    fontSize: 12,
    paddingVertical: 8,
  },

  dateSection: {
    marginBottom: 10,
  },

  dateHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
    paddingHorizontal: 2,
  },

  dateHeadingAccent: {
    width: 4,
    height: 34,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginRight: 10,
  },

  dateHeadingText: {
    flex: 1,
  },

  dateHeading: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: colors.primaryDark,
  },

  dateSubheading: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 3,
  },

  dateCountBadge: {
    backgroundColor: colors.primarySoft,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },

  dateCountText: {
    color: colors.primaryDark,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },

  orderCard: {
    ...cardShadow,
    backgroundColor: colors.white,
    borderRadius: 15,
    padding: 16,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: colors.border,
  },

  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  orderNumber: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.ink,
  },

  orderDate: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 5,
  },

  statusBadge: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },

  statusText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'capitalize',
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 14,
  },

  itemsTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: colors.ink,
    marginBottom: 12,
  },

  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },

  itemIcon: {
    width: 45,
    height: 45,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },

  itemDetails: {
    flex: 1,
  },

  productName: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.ink,
  },

  itemQuantity: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 4,
  },

  itemTotal: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.ink,
  },

  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 10,
  },

  infoLabel: {
    fontSize: 12,
    color: colors.muted,
    flex: 1,
  },

  infoValue: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'right',
    flexShrink: 1,
  },

  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  totalLabel: {
    fontSize: 14,
    fontWeight: '900',
    color: colors.ink,
  },

  totalAmount: {
    fontSize: 19,
    fontWeight: '900',
    color: colors.primaryDark,
  },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 25,
    paddingVertical: 65,
  },

  emptyIcon: {
    width: 140,
    height: 140,
    borderRadius: 75,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },

  emptyTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.ink,
  },

  emptySubtitle: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 10,
  },

  shopButton: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 25,
    paddingVertical: 14,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 25,
  },

  shopButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
});
