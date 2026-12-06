
import React from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useCart } from '../context/CartContext';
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

export default function Cart() {
  const router = useRouter();

  const {
    cartItems,
    updateQuantity,
    removeFromCart,
    clearCart,
    cartCount,
    cartTotal,
  } = useCart();

  const handleRemove = (id: string, name: string) => {
    Alert.alert(
      'Remove Product',
      `Are you sure you want to remove ${name} from your cart?`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeFromCart(id),
        },
      ]
    );
  };

  const handleClearCart = () => {
    Alert.alert(
      'Clear Cart',
      'Are you sure you want to remove all products?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: clearCart,
        },
      ]
    );
  };

  const formatPrice = (price: number) => {
    return `₱${Number(price).toFixed(2)}`;
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons
            name="arrow-back"
            size={23}
            color={colors.primaryDark}
          />
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>My Cart</Text>
          <Text style={styles.headerSubtitle}>
            {cartCount} {cartCount === 1 ? 'item' : 'items'}
          </Text>
        </View>

        {cartItems.length > 0 ? (
          <TouchableOpacity onPress={handleClearCart}>
            <Text style={styles.clearText}>Clear All</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 55 }} />
        )}
      </View>

      {cartItems.length === 0 ? (
        /* EMPTY CART */
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIcon}>
            <Ionicons
              name="cart-outline"
              size={75}
              color={colors.primaryDark}
            />
          </View>

          <Text style={styles.emptyTitle}>
            Your Cart is Empty
          </Text>

          <Text style={styles.emptySubtitle}>
            Looks like you haven't added anything to your cart yet.
            Explore our menu and find something delicious!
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
            <Text style={styles.shopButtonText}>
              Browse Menu
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {/* CART ITEMS */}
          <ScrollView
            style={styles.scrollView}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.cartContent}
          >
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                Order Items
              </Text>
              <Text style={styles.sectionSubtitle}>
                Review your selections
              </Text>
            </View>

            {cartItems.map((item) => (
              <View key={item.id} style={styles.cartCard}>
                {/* PRODUCT IMAGE */}
                {item.image_url ? (
                  <Image
                    source={{ uri: item.image_url }}
                    style={styles.productImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <Ionicons
                      name="fast-food-outline"
                      size={40}
                      color={colors.primaryDark}
                    />
                  </View>
                )}

                {/* PRODUCT DETAILS */}
                <View style={styles.productDetails}>
                  <Text style={styles.productCategory}>
                    {item.category}
                  </Text>

                  <Text
                    style={styles.productName}
                    numberOfLines={2}
                  >
                    {item.name}
                  </Text>

                  <Text style={styles.productPrice}>
                    {formatPrice(item.price)}
                  </Text>

                  {/* QUANTITY CONTROLS */}
                  <View style={styles.quantityRow}>
                    <View style={styles.quantityControls}>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() =>
                          updateQuantity(
                            item.id,
                            item.quantity - 1
                          )
                        }
                        disabled={item.quantity <= 1}
                      >
                        <Ionicons
                          name="remove"
                          size={18}
                          color={
                            item.quantity <= 1
                              ? colors.muted
                              : colors.primaryDark
                          }
                        />
                      </TouchableOpacity>

                      <Text style={styles.quantityText}>
                        {item.quantity}
                      </Text>

                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() =>
                          updateQuantity(
                            item.id,
                            item.quantity + 1
                          )
                        }
                        disabled={
                          item.quantity >= item.stock_quantity
                        }
                      >
                        <Ionicons
                          name="add"
                          size={18}
                          color={
                            item.quantity >= item.stock_quantity
                              ? colors.muted
                              : colors.primaryDark
                          }
                        />
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      onPress={() =>
                        handleRemove(item.id, item.name)
                      }
                    >
                      <Ionicons
                        name="trash-outline"
                        size={21}
                        color={colors.error}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* ITEM TOTAL */}
                <View style={styles.itemTotalContainer}>
                  <Text style={styles.itemTotal}>
                    {formatPrice(
                      Number(item.price) * item.quantity
                    )}
                  </Text>
                </View>
              </View>
            ))}

            {/* STOCK NOTE */}
            <View style={styles.stockNote}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={colors.primaryDark}
              />
              <Text style={styles.stockNoteText}>
                Quantities cannot exceed available product stock.
              </Text>
            </View>

            {/* ORDER SUMMARY */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>
                Order Summary
              </Text>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Total Items
                </Text>
                <Text style={styles.summaryValue}>
                  {cartCount}
                </Text>
              </View>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Subtotal
                </Text>
                <Text style={styles.summaryValue}>
                  {formatPrice(cartTotal)}
                </Text>
              </View>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Additional Fees
                </Text>
                <Text style={styles.summaryValue}>
                  ₱0.00
                </Text>
              </View>

              <View style={styles.summaryDivider} />

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>
                  Total
                </Text>
                <Text style={styles.totalPrice}>
                  {formatPrice(cartTotal)}
                </Text>
              </View>
            </View>

            <View style={{ height: 25 }} />
          </ScrollView>

          {/* BOTTOM BUTTON */}
          <View style={styles.bottomContainer}>
            <View>
              <Text style={styles.bottomLabel}>
                Total Amount
              </Text>
              <Text style={styles.bottomTotal}>
                {formatPrice(cartTotal)}
              </Text>
            </View>

            <TouchableOpacity
               style={styles.checkoutButton}
               onPress={() => router.push('/checkout' as any)}
            >
              <Text style={styles.checkoutButtonText}>
                Proceed to Checkout
              </Text>
              <Ionicons
                name="arrow-forward"
                size={19}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  clearText: {
    color: colors.error,
    fontWeight: '700',
    fontSize: 12,
  },
  scrollView: {
    flex: 1,
  },
  cartContent: {
    padding: 18,
  },
  sectionHeader: {
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.ink,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
  },
  cartCard: {
    ...cardShadow,
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 12,
    marginBottom: 13,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  productImage: {
    width: 85,
    height: 95,
    borderRadius: 10,
    backgroundColor: colors.cream,
  },
  imagePlaceholder: {
    width: 85,
    height: 95,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  productDetails: {
    flex: 1,
  },
  productCategory: {
    color: colors.muted,
    fontSize: 10,
  },
  productName: {
    color: colors.ink,
    fontWeight: '800',
    fontSize: 13,
    marginTop: 4,
  },
  productPrice: {
    color: colors.primaryDark,
    fontWeight: '800',
    fontSize: 13,
    marginTop: 5,
  },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 9,
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cream,
    borderRadius: 8,
    gap: 12,
    paddingHorizontal: 5,
    paddingVertical: 3,
  },
  quantityButton: {
    width: 25,
    height: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityText: {
    color: colors.ink,
    fontWeight: '800',
    fontSize: 13,
    minWidth: 15,
    textAlign: 'center',
  },
  itemTotalContainer: {
    alignSelf: 'flex-start',
  },
  itemTotal: {
    color: colors.ink,
    fontWeight: '900',
    fontSize: 12,
  },
  stockNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    padding: 12,
    borderRadius: 10,
    marginTop: 5,
    gap: 8,
  },
  stockNoteText: {
    flex: 1,
    color: colors.primaryDark,
    fontSize: 11,
  },
  summaryCard: {
    ...cardShadow,
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 17,
    marginTop: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '900',
    marginBottom: 15,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  summaryLabel: {
    color: colors.muted,
    fontSize: 13,
  },
  summaryValue: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 12,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '900',
  },
  totalPrice: {
    color: colors.primaryDark,
    fontSize: 20,
    fontWeight: '900',
  },
  bottomContainer: {
    backgroundColor: colors.white,
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: 25,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  bottomLabel: {
    color: colors.muted,
    fontSize: 11,
  },
  bottomTotal: {
    color: colors.primaryDark,
    fontWeight: '900',
    fontSize: 19,
    marginTop: 3,
  },
  checkoutButton: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 15,
    paddingVertical: 15,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    flex: 1,
  },
  checkoutButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 35,
  },
  emptyIcon: {
    width: 145,
    height: 145,
    borderRadius: 75,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: '900',
  },
  emptySubtitle: {
    color: colors.muted,
    fontSize: 13,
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
