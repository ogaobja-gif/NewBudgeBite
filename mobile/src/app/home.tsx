import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { getCurrentUser, logout } from '../services/authService';
import { supabase } from '../../lib/supabase';
import { useCart } from '../context/CartContext';

// BudgetBite theme: orange = brand, green = positive / availability, cream + white = surfaces.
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
};

type Product = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price: number;
  stock_quantity: number;
  is_available: boolean;
  image_url: string | null;
};

const LOW_STOCK_LIMIT = 5;

export default function Home() {
  const router = useRouter();
  const user = getCurrentUser();
  const { width } = useWindowDimensions();

  // Responsive product grid: 2 columns on phones, more on tablets / web.
  const columns = width >= 1000 ? 4 : width >= 700 ? 3 : 2;
  const gap = 14;
  const contentWidth = Math.min(width, 1200);
  const cardWidth = (contentWidth - 40 - gap * (columns - 1)) / columns;

  // Shared cart information
  const { addToCart, cartCount } = useCart();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    if (user?.accountType === 'customer') {
      loadProducts();
    } else {
      setLoading(false);
    }
  }, []);

  const loadProducts = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from('products')
      .select(
        'id, name, description, category, price, stock_quantity, is_available, image_url'
      )
      .eq('is_available', true)
      .gt('stock_quantity', 0)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Product loading error:', error.message);
      Alert.alert('Error', 'Unable to load products. Please try again.');
    } else {
      setProducts((data || []) as Product[]);
    }

    setLoading(false);
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/');
  };

  if (!user) {
    return <Redirect href="/" />;
  }

  // Admin accounts use the separate web dashboard.
  if (user.accountType === 'admin') {
    return (
      <View style={styles.adminMessage}>
        <View style={styles.adminIcon}>
          <Ionicons name="desktop-outline" size={40} color={colors.primaryDark} />
        </View>
        <Text style={styles.title}>Admin Account</Text>
        <Text style={styles.subtitle}>
          Please use the BudgetBite admin website to manage your products and orders.
        </Text>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const categories = [
    'All',
    ...Array.from(new Set(products.map((p) => p.category))),
  ];

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(search.toLowerCase()) ||
      product.category.toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      selectedCategory === 'All' || product.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  // Add actual product to shared cart
  const handleAddToCart = (product: Product) => {
    addToCart(product);

    Alert.alert(
      'Added to Cart',
      `${product.name} has been added to your cart.`
    );
  };

  const firstName = user.fullName.split(' ')[0];

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.page}>
          {/* HEADER */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.brandMark}>
                <Ionicons name="restaurant" size={22} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.greeting}>Hello, {firstName}!</Text>
                <Text style={styles.brand}>BudgetBite</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.profileButton}
              onPress={() => router.push('/profile' as any)}
              accessibilityLabel="Profile"
            >
              <Ionicons name="person-outline" size={22} color={colors.primaryDark} />
            </TouchableOpacity>
          </View>

          {/* SEARCH */}
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={21} color={colors.muted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search your favorite food..."
              placeholderTextColor={colors.muted}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={19} color={colors.muted} />
              </TouchableOpacity>
            )}
          </View>

          {/* PROMO BANNER */}
          <View style={styles.banner}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>
                Delicious Food,{'\n'}Affordable Prices!
              </Text>
              <Text style={styles.bannerSubtitle}>
                Good food doesn't have to be expensive.
              </Text>
            </View>
            <View style={styles.bannerIcon}>
              <Ionicons name="fast-food" size={44} color="#FFFFFF" />
            </View>
          </View>

          {/* CATEGORIES */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Categories</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryList}
          >
            {categories.map((category) => {
              const active = selectedCategory === category;
              return (
                <TouchableOpacity
                  key={category}
                  style={[styles.categoryButton, active && styles.categoryActive]}
                  onPress={() => setSelectedCategory(category)}
                >
                  <Text
                    style={[styles.categoryText, active && styles.categoryTextActive]}
                  >
                    {category}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* PRODUCTS */}
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Our Menu</Text>
              <Text style={styles.sectionSubtitle}>
                {loading
                  ? 'Find something delicious today.'
                  : `${filteredProducts.length} ${
                      filteredProducts.length === 1 ? 'item' : 'items'
                    } available`}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.refreshButton}
              onPress={loadProducts}
              accessibilityLabel="Refresh menu"
            >
              <Ionicons name="refresh-outline" size={20} color={colors.primaryDark} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator
              size="large"
              color={colors.primary}
              style={{ margin: 35 }}
            />
          ) : filteredProducts.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Ionicons name="restaurant-outline" size={34} color={colors.primaryDark} />
              </View>
              <Text style={styles.emptyTitle}>No products found</Text>
              <Text style={styles.sectionSubtitle}>
                Try another search or check back later.
              </Text>
            </View>
          ) : (
            <View style={[styles.productGrid, { gap }]}>
              {filteredProducts.map((product) => {
                const lowStock = product.stock_quantity <= LOW_STOCK_LIMIT;
                return (
                  <View
                    key={product.id}
                    style={[styles.productCard, { width: cardWidth }]}
                  >
                    <View>
                      {product.image_url ? (
                        <Image
                          source={{ uri: product.image_url }}
                          style={styles.productImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.imagePlaceholder}>
                          <Ionicons
                            name="fast-food-outline"
                            size={44}
                            color={colors.primaryDark}
                          />
                        </View>
                      )}

                      {lowStock && (
                        <View style={styles.stockBadge}>
                          <Text style={styles.stockBadgeText}>
                            Only {product.stock_quantity} left
                          </Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.productInfo}>
                      <View style={styles.categoryPill}>
                        <Text style={styles.categoryPillText} numberOfLines={1}>
                          {product.category}
                        </Text>
                      </View>

                      <Text style={styles.productName} numberOfLines={2}>
                        {product.name}
                      </Text>

                      {!!product.description && (
                        <Text style={styles.description} numberOfLines={2}>
                          {product.description}
                        </Text>
                      )}

                      <Text style={styles.price}>
                        ₱{Number(product.price).toFixed(2)}
                      </Text>

                      {/* ADD TO CART */}
                      <TouchableOpacity
                        style={styles.addButton}
                        onPress={() => handleAddToCart(product)}
                      >
                        <Ionicons name="cart-outline" size={17} color="#FFFFFF" />
                        <Text style={styles.addButtonText}>Add to Cart</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <View style={{ height: 35 }} />
        </View>
      </ScrollView>

      {/* BOTTOM NAVIGATION */}
      <View style={styles.bottomNav}>
        <View style={styles.bottomNavInner}>
          <TouchableOpacity style={styles.navItem}>
            <View style={styles.navIconActive}>
              <Ionicons name="home" size={21} color={colors.primaryDark} />
            </View>
            <Text style={styles.navActive}>Home</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navItem}
            onPress={() => router.push('/cart' as any)}
          >
            <View style={styles.navIcon}>
              <Ionicons name="cart-outline" size={22} color={colors.muted} />

              {cartCount > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{cartCount}</Text>
                </View>
              )}
            </View>
            <Text style={styles.navText}>Cart</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navItem}
            onPress={() => router.push('/my-orders' as any)}
          >
            <View style={styles.navIcon}>
              <Ionicons name="receipt-outline" size={22} color={colors.muted} />
            </View>
            <Text style={styles.navText}>My Orders</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.navItem} onPress={handleLogout}>
            <View style={styles.navIcon}>
              <Ionicons name="log-out-outline" size={22} color={colors.muted} />
            </View>
            <Text style={styles.navText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const shadow = {
  shadowColor: '#7C2D12',
  shadowOpacity: 0.07,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  page: {
    width: '100%',
    maxWidth: 1200,
    alignSelf: 'center',
  },

  /* Header */
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 36,
    paddingBottom: 18,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  brandMark: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greeting: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '800',
  },
  brand: {
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  profileButton: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },

  /* Search */
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    marginHorizontal: 20,
    paddingHorizontal: 15,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
    ...shadow,
  },
  searchInput: {
    flex: 1,
    padding: 14,
    color: colors.ink,
    outlineStyle: 'none',
  } as any,

  /* Banner */
  banner: {
    backgroundColor: colors.primary,
    marginHorizontal: 20,
    borderRadius: 20,
    padding: 22,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 26,
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 28,
  },
  bannerSubtitle: {
    color: '#FFF7ED',
    fontSize: 12,
    marginTop: 8,
  },
  bannerIcon: {
    width: 74,
    height: 74,
    borderRadius: 22,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Sections */
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 13,
    marginTop: 4,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: '800',
  },
  sectionSubtitle: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 4,
  },
  refreshButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Categories */
  categoryList: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 9,
  },
  categoryButton: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 25,
  },
  categoryActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryText: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  categoryTextActive: {
    color: '#FFFFFF',
  },

  /* Products */
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
  },
  productCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow,
  },
  productImage: {
    width: '100%',
    height: 130,
    backgroundColor: colors.cream,
  },
  imagePlaceholder: {
    height: 130,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stockBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: colors.white,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  stockBadgeText: {
    color: colors.primaryDark,
    fontSize: 10,
    fontWeight: '800',
  },
  productInfo: {
    padding: 12,
  },
  categoryPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.greenSoft,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
    maxWidth: '100%',
  },
  categoryPillText: {
    color: colors.greenDark,
    fontSize: 10,
    fontWeight: '700',
  },
  productName: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 8,
  },
  description: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  price: {
    color: colors.primaryDark,
    fontSize: 18,
    fontWeight: '900',
    marginTop: 10,
  },
  addButton: {
    backgroundColor: colors.primary,
    borderRadius: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    gap: 6,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },

  /* Empty */
  empty: {
    alignItems: 'center',
    padding: 35,
    gap: 10,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: colors.ink,
    fontWeight: '800',
    fontSize: 16,
  },

  /* Bottom navigation */
  bottomNav: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 8,
  },
  bottomNavInner: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  navItem: {
    alignItems: 'center',
    gap: 3,
    minWidth: 64,
  },
  navIcon: {
    width: 44,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconActive: {
    width: 44,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '600',
  },
  navActive: {
    color: colors.primaryDark,
    fontWeight: '800',
    fontSize: 10,
  },
  cartBadge: {
    position: 'absolute',
    right: 2,
    top: -3,
    backgroundColor: colors.green,
    borderRadius: 10,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },

  /* Admin account notice */
  adminMessage: {
    flex: 1,
    backgroundColor: colors.cream,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  adminIcon: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: colors.ink,
    fontSize: 23,
    fontWeight: '900',
    marginTop: 18,
  },
  subtitle: {
    color: colors.muted,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 21,
    maxWidth: 360,
  },
  logoutButton: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    marginTop: 25,
  },
  logoutText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
