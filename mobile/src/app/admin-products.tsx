
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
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
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { decode } from 'base64-arraybuffer';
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

type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  imageUrl: string | null;
};

const menuItems = [
  { label: 'Dashboard', icon: 'grid-outline', route: '/admin-dashboard' },
  { label: 'Products', icon: 'fast-food-outline', route: '/admin-products' },
  { label: 'Orders', icon: 'receipt-outline', route: '/admin-orders' },
  { label: 'Payments', icon: 'card-outline', route: '/admin-payments' },
] as const;

export default function AdminProducts() {
  const router = useRouter();
  const { add } = useLocalSearchParams<{ add?: string }>();
  const addHandled = useRef(false);
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [selectedImage, setSelectedImage] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  // Read the permanent product records from Supabase.
  const loadProducts = async () => {
    setProductsLoading(true);

    const { data, error } = await supabase
      .from('products')
      .select('id, name, category, price, stock_quantity, image_url')
      .order('created_at', { ascending: false });

    if (error) {
      Alert.alert('Unable to load products', error.message);
      setProducts([]);
    } else {
      setProducts(
        (data ?? []).map((item) => ({
          id: item.id,
          name: item.name,
          category: item.category,
          price: Number(item.price),
          stock: Number(item.stock_quantity),
          imageUrl: item.image_url ?? null,
        }))
      );
    }

    setProductsLoading(false);
  };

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
        await loadProducts();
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

  const handleLogout = async () => {
    await logout();
    router.replace('/');
  };

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setCategory('');
    setPrice('');
    setStock('');
    setSelectedImage(null);
    setExistingImageUrl(null);
    setFormError('');
    setModalVisible(true);
  };

  const openEditModal = (product: Product) => {
    setEditingId(product.id);
    setName(product.name);
    setCategory(product.category);
    setPrice(String(product.price));
    setStock(String(product.stock));
    setSelectedImage(null);
    setExistingImageUrl(product.imageUrl);
    setFormError('');
    setModalVisible(true);
  };

  const chooseProductImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setFormError('Please allow photo library access to choose a product image.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets.length > 0) {
        setSelectedImage(result.assets[0]);
        setFormError('');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to open the photo library.';
      setFormError(message);
    }
  };

  const uploadProductImage = async (asset: ImagePicker.ImagePickerAsset) => {
    const mimeType = asset.mimeType || 'image/jpeg';
    const extensionFromName = asset.fileName?.split('.').pop()?.toLowerCase();
    const extensionFromMime = mimeType.split('/')[1]?.replace('jpeg', 'jpg');
    const extension = (extensionFromName || extensionFromMime || 'jpg').replace(/[^a-z0-9]/g, '') || 'jpg';
    const safeFileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
    const filePath = `products/${user?.id || 'admin'}/${safeFileName}`;

    let fileBody: ArrayBuffer;
    if (Platform.OS === 'web') {
      const response = await fetch(asset.uri);
      if (!response.ok) throw new Error('Could not read the selected image. Please choose it again.');
      fileBody = await response.arrayBuffer();
    } else {
      const base64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      fileBody = decode(base64);
    }

    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(filePath, fileBody, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
    return data.publicUrl;
  };

  const saveProduct = async () => {
    const parsedPrice = Number(price);
    const parsedStock = Number(stock);

    if (!name.trim() || !category.trim() || !price.trim() || !stock.trim()) {
      setFormError('Please complete all fields.');
      return;
    }

    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError('Enter a valid price greater than zero.');
      return;
    }

    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setFormError('Stock must be a whole number and cannot be negative.');
      return;
    }

    setSaving(true);
    setFormError('');

    const now = new Date().toISOString();
    const productData = {
      name: name.trim(),
      category: category.trim(),
      price: parsedPrice,
      stock_quantity: parsedStock,
      is_available: parsedStock > 0,
      updated_at: now,
    };

    try {
      let imageUrl = existingImageUrl;
      if (selectedImage) {
        imageUrl = await uploadProductImage(selectedImage);
      }

      const productDataWithImage = { ...productData, image_url: imageUrl };

      if (editingId) {
        const { error } = await supabase
          .from('products')
          .update(productDataWithImage)
          .eq('id', editingId);

        if (error) throw error;
      } else {
        const { error } = await supabase.from('products').insert({
          ...productDataWithImage,
          created_at: now,
        });

        if (error) throw error;
      }

      await loadProducts();
      setModalVisible(false);
      Alert.alert('Success', editingId ? 'Product updated successfully.' : 'Product added successfully.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong while saving the product.';
      setFormError(message);
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = (id: string) => {
    Alert.alert(
      'Delete Product',
      'Are you sure you want to delete this product?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('products')
                .delete()
                .eq('id', id);

              if (error) throw error;

              setProducts((previous) => previous.filter((product) => product.id !== id));
              Alert.alert('Deleted', 'Product deleted successfully.');
            } catch (error) {
              const message = error instanceof Error ? error.message : 'Something went wrong while deleting the product.';
              Alert.alert('Delete failed', message);
            }
          },
        },
      ]
    );
  };

  // Open the Add Product form when arriving from the dashboard's "Add New Product" action.
  useEffect(() => {
    if (add === '1' && user && !addHandled.current) {
      addHandled.current = true;
      openAddModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [add, user]);

  const filteredProducts = products.filter((product) =>
    `${product.name} ${product.category}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  if (checking || !user) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.muted}>Verifying administrator access...</Text>
      </View>
    );
  }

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
            const active = item.label === 'Products';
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

      <ScrollView style={styles.main} contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.pageTitle}>Products</Text>
            <Text style={styles.subtitle}>
              Manage your food products and inventory.
            </Text>
          </View>

          {!isDesktop && (
            <TouchableOpacity onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={25} color={colors.primaryDark} />
            </TouchableOpacity>
          )}
        </View>

        {!isDesktop && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {menuItems.map((item) => (
              <TouchableOpacity
                key={item.label}
                style={[
                  styles.mobileMenuItem,
                  item.label === 'Products' && styles.mobileMenuActive,
                ]}
                onPress={() => router.push(item.route as any)}
              >
                <Text
                  style={[
                    styles.mobileMenuText,
                    item.label === 'Products' && { color: colors.white },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="fast-food-outline" size={24} color={colors.primaryDark} />
            </View>
            <Text style={styles.statValue}>{products.length}</Text>
            <Text style={styles.statLabel}>Total Products</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#DCFCE7' }]}>
              <Ionicons name="checkmark-circle-outline" size={24} color={colors.success} />
            </View>
            <Text style={styles.statValue}>
              {products.filter((product) => product.stock > 0).length}
            </Text>
            <Text style={styles.statLabel}>Available Products</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#FEE2E2' }]}>
              <Ionicons name="alert-circle-outline" size={24} color={colors.error} />
            </View>
            <Text style={styles.statValue}>
              {products.filter((product) => product.stock === 0).length}
            </Text>
            <Text style={styles.statLabel}>Out of Stock</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Product Inventory</Text>
            <Text style={styles.subtitle}>
              Manage your products below.
            </Text>
          </View>

          <TouchableOpacity style={styles.addButton} onPress={openAddModal}>
            <Ionicons name="add" size={20} color={colors.white} />
            <Text style={styles.addButtonText}>Add Product</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={20} color={colors.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search product name or category..."
            placeholderTextColor={colors.muted}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {productsLoading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.emptyText}>Loading products from Supabase...</Text>
          </View>
        ) : filteredProducts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="cube-outline" size={48} color={colors.muted} />
            <Text style={styles.emptyTitle}>
              {search ? 'No matching products' : 'No products yet'}
            </Text>
            <Text style={styles.emptyText}>
              {search
                ? 'Try searching with another product name or category.'
                : 'Start building your inventory by adding your first product.'}
            </Text>

            {!search && (
              <TouchableOpacity style={styles.addButton} onPress={openAddModal}>
                <Ionicons name="add" size={19} color={colors.white} />
                <Text style={styles.addButtonText}>Add Your First Product</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.productList}>
            {filteredProducts.map((product) => (
              <View key={product.id} style={styles.productCard}>
                <View style={styles.productIcon}>
                  {product.imageUrl ? (
                    <Image source={{ uri: product.imageUrl }} style={styles.productImage} />
                  ) : (
                    <Ionicons name="fast-food-outline" size={27} color={colors.primaryDark} />
                  )}
                </View>

                <View style={styles.productDetails}>
                  <Text style={styles.productName}>{product.name}</Text>
                  <Text style={styles.productCategory}>{product.category}</Text>
                  <Text style={styles.productPrice}>
                    ₱{product.price.toFixed(2)}
                  </Text>
                  <Text style={styles.productStock}>
                    Stock: {product.stock}
                  </Text>
                  <View
                    style={[
                      styles.statusBadge,
                      product.stock > 0 ? styles.available : styles.unavailable,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: product.stock > 0 ? colors.success : colors.error },
                      ]}
                    >
                      {product.stock > 0 ? 'Available' : 'Out of Stock'}
                    </Text>
                  </View>
                </View>

                <View style={styles.actions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => openEditModal(product)}
                  >
                    <Ionicons name="create-outline" size={20} color={colors.primaryDark} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => deleteProduct(product.id)}
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.error} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        <Text style={styles.footer}>BudgeBite Product Management</Text>
      </ScrollView>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView
            contentContainerStyle={styles.modalScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {editingId ? 'Edit Product' : 'Add New Product'}
                </Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Ionicons name="close" size={25} color={colors.ink} />
                </TouchableOpacity>
              </View>

              <Text style={styles.fieldLabel}>Product Image</Text>
              {(selectedImage?.uri || existingImageUrl) ? (
                <Image
                  source={{ uri: selectedImage?.uri || existingImageUrl || undefined }}
                  style={styles.imagePreview}
                />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <Ionicons name="image-outline" size={34} color={colors.muted} />
                  <Text style={styles.imagePlaceholderText}>No image selected</Text>
                </View>
              )}
              <TouchableOpacity style={styles.imagePickerButton} onPress={chooseProductImage} disabled={saving}>
                <Ionicons name="cloud-upload-outline" size={19} color={colors.primaryDark} />
                <Text style={styles.imagePickerButtonText}>
                  {selectedImage || existingImageUrl ? 'Choose Another Image' : 'Choose Product Image'}
                </Text>
              </TouchableOpacity>

              <Text style={styles.fieldLabel}>Product Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Chicken Burger"
                value={name}
                onChangeText={setName}
              />

              <Text style={styles.fieldLabel}>Category</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Burgers"
                value={category}
                onChangeText={setCategory}
              />

              <Text style={styles.fieldLabel}>Price (₱)</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={price}
                onChangeText={setPrice}
              />

              <Text style={styles.fieldLabel}>Stock Quantity</Text>
              <TextInput
                style={styles.input}
                placeholder="0"
                keyboardType="number-pad"
                value={stock}
                onChangeText={setStock}
              />

              {!!formError && (
                <Text style={styles.errorText}>{formError}</Text>
              )}

              <TouchableOpacity style={styles.saveButton} onPress={saveProduct} disabled={saving}>
                <Text style={styles.saveButtonText}>
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Product'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setModalVisible(false)}
                disabled={saving}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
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
  muted: { color: colors.muted },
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
  main: { flex: 1 },
  content: {
    padding: 30,
    width: '100%',
    maxWidth: 1450,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  pageTitle: { color: colors.ink, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 5 },
  mobileMenuItem: {
    backgroundColor: colors.white,
    borderRadius: 9,
    padding: 12,
    marginRight: 8,
    marginBottom: 20,
  },
  mobileMenuActive: { backgroundColor: colors.primaryDark },
  mobileMenuText: { color: colors.ink, fontWeight: '600', fontSize: 12 },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 30,
  },
  statCard: {
    ...cardShadow,
    flex: 1,
    flexBasis: 170,
    backgroundColor: colors.white,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    minHeight: 125,
  },
  statIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: { color: colors.ink, fontSize: 25, fontWeight: '800', marginTop: 8 },
  statLabel: { color: colors.muted, fontSize: 12, marginTop: 4 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 15,
    marginBottom: 18,
  },
  sectionTitle: { color: colors.ink, fontSize: 20, fontWeight: '800' },
  addButton: {
    backgroundColor: colors.primaryDark,
    borderRadius: 9,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  addButtonText: { color: colors.white, fontWeight: '700', fontSize: 13 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    marginBottom: 20,
  },
  searchInput: { flex: 1, paddingVertical: 14, paddingHorizontal: 10, color: colors.ink, outlineStyle: 'none' } as any,
  emptyCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 35,
    alignItems: 'center',
    gap: 12,
  },
  emptyTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  emptyText: { color: colors.muted, textAlign: 'center', fontSize: 13, lineHeight: 20 },
  productList: { gap: 12 },
  productCard: {
    ...cardShadow,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  productIcon: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  productImage: { width: '100%', height: '100%', borderRadius: 12 },
  productDetails: { flex: 1, gap: 4 },
  productName: { color: colors.ink, fontWeight: '800', fontSize: 15 },
  productCategory: { color: colors.muted, fontSize: 12 },
  productPrice: { color: colors.primaryDark, fontWeight: '800', fontSize: 15 },
  productStock: { color: colors.muted, fontSize: 12 },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 3,
  },
  available: { backgroundColor: colors.successBg },
  unavailable: { backgroundColor: colors.errorBg },
  statusText: { fontSize: 11, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8 },
  actionButton: {
    width: 37,
    height: 37,
    borderRadius: 9,
    backgroundColor: colors.cream,
    justifyContent: 'center',
    alignItems: 'center',
  },
  footer: { color: colors.muted, textAlign: 'center', fontSize: 11, marginTop: 30 },
  modalBackdrop: {
    flexGrow: 1,
    backgroundColor: 'rgba(63,63,70,0.35)',
    justifyContent: 'center',
    padding: 18,
  },
  modalScroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  modalCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 480,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 22,
  },
  modalTitle: { color: colors.ink, fontSize: 21, fontWeight: '800' },
  fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: '700', marginBottom: 7 },
  imagePreview: { width: 150, height: 150, borderRadius: 12, alignSelf: 'center', marginBottom: 10 },
  imagePlaceholder: { height: 120, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, backgroundColor: colors.cream, justifyContent: 'center', alignItems: 'center', marginBottom: 10, gap: 6 },
  imagePlaceholderText: { color: colors.muted, fontSize: 12 },
  imagePickerButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 12, marginBottom: 18 },
  imagePickerButtonText: { color: colors.primaryDark, fontWeight: '700', fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cream,
    borderRadius: 9,
    padding: 13,
    color: colors.ink,
    marginBottom: 16,
  },
  errorText: { color: colors.error, fontSize: 12, marginBottom: 12 },
  saveButton: {
    backgroundColor: colors.primaryDark,
    borderRadius: 9,
    padding: 14,
    alignItems: 'center',
    marginTop: 5,
  },
  saveButtonText: { color: colors.white, fontWeight: '800' },
  cancelButton: { padding: 13, alignItems: 'center', marginTop: 5 },
  cancelButtonText: { color: colors.muted, fontWeight: '700' },
});
