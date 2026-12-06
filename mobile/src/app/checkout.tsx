
import { decode } from 'base64-arraybuffer';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

import { useCart } from '../context/CartContext';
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

const STORAGE_BUCKET = 'payment-proofs';

const WHEEL_ROW_HEIGHT = 44;
const WHEEL_VISIBLE_HEIGHT = WHEEL_ROW_HEIGHT * 5;

type WheelColumnProps = {
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
};

function WheelColumn({ options, selected, onSelect }: WheelColumnProps) {
  const selectedIndex = Math.max(0, options.indexOf(selected));

  return (
    <View style={styles.wheelColumn}>
      <View pointerEvents="none" style={styles.wheelSelectionBand} />
      <ScrollView
        contentOffset={{ x: 0, y: selectedIndex * WHEEL_ROW_HEIGHT }}
        showsVerticalScrollIndicator={false}
        snapToInterval={WHEEL_ROW_HEIGHT}
        decelerationRate="fast"
        contentContainerStyle={styles.wheelContent}
        onMomentumScrollEnd={(event) => {
          const index = Math.round(event.nativeEvent.contentOffset.y / WHEEL_ROW_HEIGHT);
          const safeIndex = Math.max(0, Math.min(options.length - 1, index));
          onSelect(options[safeIndex]);
        }}
        onScrollEndDrag={(event) => {
          const y = event.nativeEvent.contentOffset.y;
          const index = Math.round(y / WHEEL_ROW_HEIGHT);
          const safeIndex = Math.max(0, Math.min(options.length - 1, index));
          onSelect(options[safeIndex]);
        }}
      >
        {options.map((option) => (
          <View key={option} style={styles.wheelOption}>
            <Text style={[
              styles.wheelOptionText,
              option === selected && styles.wheelOptionTextSelected,
            ]}>
              {option}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export default function Checkout() {
  const router = useRouter();

  const {
    cartItems,
    cartCount,
    cartTotal,
    clearCart,
  } = useCart();

  const [paymentScreenshot, setPaymentScreenshot] =
    useState<ImagePicker.ImagePickerAsset | null>(null);

  const [transactionRef, setTransactionRef] = useState('');
  const [gcashNumber, setGcashNumber] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [pickerVisible, setPickerVisible] = useState(false);

  const [initialWheelTime] = useState(() => {
    const initial = new Date(Date.now() + 15 * 60 * 1000);
    let hour = initial.getHours() % 12;
    if (hour === 0) hour = 12;
    return {
      hour: String(hour).padStart(2, '0'),
      minute: String(initial.getMinutes()).padStart(2, '0'),
      period: initial.getHours() >= 12 ? 'PM' : 'AM',
    };
  });

  const [pickerHour, setPickerHour] = useState(initialWheelTime.hour);
  const [pickerMinute, setPickerMinute] = useState(initialWheelTime.minute);
  const [pickerPeriod, setPickerPeriod] = useState(initialWheelTime.period);
  const [submitting, setSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [successfulOrderNumber, setSuccessfulOrderNumber] = useState<number | string | null>(null);

  const hourOptions = Array.from({ length: 12 }, (_, index) =>
    String(index + 1).padStart(2, '0')
  );
  const minuteOptions = Array.from({ length: 60 }, (_, index) =>
    String(index).padStart(2, '0')
  );
  const periodOptions = ['AM', 'PM'];

  const confirmPickupTime = () => {
    setPickupTime(`${pickerHour}:${pickerMinute} ${pickerPeriod}`);
    setPickerVisible(false);
  };

  // Accepts a same-day time in 12-hour format, for example 02:30 PM.
  const getPickupDateTime = (): Date | null => {
    const match = pickupTime.trim().match(/^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i);
    if (!match) return null;

    let hours = Number(match[1]) % 12;
    if (match[3].toUpperCase() === 'PM') hours += 12;

    const pickupDate = new Date();
    pickupDate.setHours(hours, Number(match[2]), 0, 0);
    return pickupDate;
  };

  const formatPrice = (price: number) =>
    `₱${Number(price).toFixed(2)}`;

  // ----------------------------------------
  // SELECT PAYMENT SCREENSHOT
  // ----------------------------------------

  const selectScreenshot = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Permission Required',
          'Please allow gallery access to upload your payment screenshot.'
        );
        return;
      }

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.8,
          // Return Base64 directly so uploads work on both web and native.
          base64: true,
        });

      if (!result.canceled && result.assets.length > 0) {
        setPaymentScreenshot(result.assets[0]);
      }
    } catch (error) {
      Alert.alert(
        'Error',
        'Unable to open your photo gallery.'
      );
    }
  };

  // ----------------------------------------
  // UPLOAD PAYMENT SCREENSHOT
  // ----------------------------------------

  const uploadScreenshot = async (
    userId: string
  ): Promise<string> => {
    if (!paymentScreenshot) {
      throw new Error('Please select a payment screenshot.');
    }

    // ImagePicker returns Base64 when base64: true is enabled.
    // This works on Expo Web and native without expo-file-system.
    const base64 = paymentScreenshot.base64;
    if (!base64) {
      throw new Error(
        'The selected image could not be read. Please choose the screenshot again.'
      );
    }

    // Convert Base64 into binary data for Supabase Storage.
    const fileData = decode(base64);

    // 3. Determine image extension
    const extension =
      paymentScreenshot.mimeType === 'image/png'
        ? 'png'
        : paymentScreenshot.mimeType === 'image/webp'
          ? 'webp'
          : 'jpg';

    // 4. Create storage path
    const filePath =
      `${userId}/${Date.now()}-payment.${extension}`;

    // 5. Upload to Supabase Storage
    const { error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, fileData, {
        contentType:
          paymentScreenshot.mimeType || 'image/jpeg',
        upsert: false,
      });

    if (error) {
      throw error;
    }

    return filePath;
  };

  // ----------------------------------------
  // PLACE ORDER
  // ----------------------------------------

  const placeOrder = async () => {
    if (submitting) return;

    if (cartItems.length === 0) {
      Alert.alert('Empty Cart', 'Your cart is empty.');
      return;
    }

    const selectedPickupDate = getPickupDateTime();
    if (!selectedPickupDate) {
      Alert.alert(
        'Pickup Time Required',
        'Enter a valid pickup time in this format: 02:30 PM.'
      );
      return;
    }

    if (selectedPickupDate.getTime() <= Date.now()) {
      Alert.alert(
        'Invalid Pickup Time',
        'Please choose a pickup time later than the current time today.'
      );
      return;
    }

    if (!gcashNumber.trim()) {
      Alert.alert(
        'GCash Number Required',
        'Please enter a GCash number. You may reuse the same number for other orders.'
      );
      return;
    }

    if (!paymentScreenshot) {
      Alert.alert(
        'Payment Screenshot Required',
        'Please select your GCash payment screenshot.'
      );
      return;
    }

    const invalidItem = cartItems.find(
      (item) =>
        !item.is_available ||
        item.quantity > item.stock_quantity
    );

    if (invalidItem) {
      Alert.alert(
        'Product Unavailable',
        `${invalidItem.name} is no longer available in the selected quantity. Please review your cart.`
      );
      return;
    }

    setSubmitting(true);

    let orderNumber: number | string | null = null;
    let orderCreated = false;

    try {
      // 1. CHECK CUSTOMER SESSION

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error(
          'Your session has expired. Please log in again.'
        );
      }

      // 2. UPLOAD SCREENSHOT

      const proofPath = await uploadScreenshot(user.id);

      // 3. CREATE ORDER

      const { data: order, error: orderError } =
        await supabase
          .from('orders')
          .insert({
            customer_id: user.id,
            status: 'pending',
            payment_method: 'GCash',
            total_amount: cartTotal,
            pickup_at: selectedPickupDate.toISOString(),
          })
          .select('id, order_number')
          .single();

      if (orderError) {
        throw orderError;
      }

      orderCreated = true;
      orderNumber = order.order_number;

      // 4. SAVE ORDER ITEMS

      const orderItems = cartItems.map((item) => ({
        order_id: order.id,
        product_id: item.id,
        product_name: item.name,
        unit_price: item.price,
        quantity: item.quantity,
      }));

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItems);

      if (itemsError) {
        throw new Error(
          `Order #${orderNumber} was created, but its items could not be saved: ${itemsError.message}. Please contact the administrator before retrying.`
        );
      }

      // 5. SAVE PAYMENT RECORD

      const { error: paymentError } = await supabase
        .from('payments')
        .insert({
          order_id: order.id,
          transaction_ref:
            transactionRef.trim() || null,
          gcash_number: gcashNumber.trim(),
          method: 'GCash',
          amount: cartTotal,
          status: 'pending',
          proof_path: proofPath,
        });

      if (paymentError) {
        throw new Error(
          `Order #${orderNumber} was created, but its payment record could not be saved: ${paymentError.message}. Please contact the administrator before retrying.`
        );
      }

      // 6. CLEAR CART AND SHOW A WEB-SAFE SUCCESS SCREEN

      setSuccessfulOrderNumber(orderNumber);
      clearCart();
      setOrderSuccess(true);

    } catch (error: any) {
      console.error('CHECKOUT ERROR:', error);

      Alert.alert(
        'Checkout Error',
        error.message ||
          'Something went wrong while submitting your order.'
      );

      if (orderCreated) {
        console.warn(
          `An order was already created. Order number: ${orderNumber}. Do not submit again until its status is checked.`
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ----------------------------------------
  // ORDER SUCCESS SCREEN
  // Keep this check BEFORE the empty-cart check because a successful
  // checkout clears the cart immediately.
  // ----------------------------------------

  if (orderSuccess) {
    return (
      <View style={styles.emptyContainer}>
        <View style={{
          width: 112,
          height: 112,
          borderRadius: 56,
          backgroundColor: colors.greenSoft,
          justifyContent: 'center',
          alignItems: 'center',
          marginBottom: 22,
        }}>
          <Ionicons name="checkmark-circle" size={76} color={colors.greenDark} />
        </View>

        <Text style={styles.emptyTitle}>Order Successful!</Text>
        <Text style={[styles.subtitle, { textAlign: 'center', lineHeight: 21, marginTop: 10 }]}>
          Your order{successfulOrderNumber ? ` #${successfulOrderNumber}` : ''} has been submitted successfully.
        </Text>

        <View style={{
          width: '100%',
          maxWidth: 380,
          backgroundColor: colors.white,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: colors.border,
          padding: 16,
          marginTop: 22,
          marginBottom: 8,
        }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
            <Text style={{ color: colors.muted, fontSize: 13 }}>Order Status</Text>
            <Text style={{ color: colors.primaryDark, fontSize: 13, fontWeight: '800' }}>Pending</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.muted, fontSize: 13 }}>Payment Status</Text>
            <Text style={{ color: colors.primaryDark, fontSize: 13, fontWeight: '800' }}>Pending Verification</Text>
          </View>
        </View>

        <Text style={[styles.subtitle, { textAlign: 'center', maxWidth: 340, lineHeight: 20 }]}>
          Please wait while the administrator verifies your payment. You can track your order in My Orders.
        </Text>

        <TouchableOpacity
          style={[styles.primaryButton, { flexDirection: 'row', alignItems: 'center', gap: 9 }]}
          onPress={() => router.replace('/my-orders' as any)}
        >
          <Ionicons name="receipt-outline" size={19} color="#FFFFFF" />
          <Text style={styles.primaryButtonText}>View My Orders</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.replace('/home' as any)}
          style={{ padding: 12, marginTop: 8 }}
        >
          <Text style={{ color: colors.primaryDark, fontWeight: '800', fontSize: 13 }}>Continue Shopping</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ----------------------------------------
  // EMPTY CART
  // ----------------------------------------

  if (cartItems.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons
          name="cart-outline"
          size={75}
          color={colors.primaryDark}
        />

        <Text style={styles.emptyTitle}>
          Your Cart is Empty
        </Text>

        <Text style={styles.subtitle}>
          Add some products before checking out.
        </Text>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => router.replace('/home' as any)}
        >
          <Text style={styles.primaryButtonText}>
            Browse Menu
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ----------------------------------------
  // CHECKOUT SCREEN
  // ----------------------------------------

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

        <Text style={styles.headerTitle}>
          Checkout
        </Text>

        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >

        {/* ORDER SUMMARY */}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Order Summary
          </Text>

          <Text style={styles.subtitle}>
            Review your selected products
          </Text>

          {cartItems.map((item) => (
            <View
              key={item.id}
              style={styles.productRow}
            >
              {item.image_url ? (
                <Image
                  source={{ uri: item.image_url }}
                  style={styles.productImage}
                />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <Ionicons
                    name="fast-food-outline"
                    size={27}
                    color={colors.primaryDark}
                  />
                </View>
              )}

              <View style={styles.productInfo}>
                <Text style={styles.productName}>
                  {item.name}
                </Text>

                <Text style={styles.subtitle}>
                  Quantity: {item.quantity}
                </Text>

                <Text style={styles.productPrice}>
                  {formatPrice(item.price)}
                </Text>
              </View>

              <Text style={styles.itemTotal}>
                {formatPrice(
                  item.price * item.quantity
                )}
              </Text>
            </View>
          ))}

          <View style={styles.divider} />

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

          <View style={styles.divider} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>
              Total Amount
            </Text>

            <Text style={styles.totalAmount}>
              {formatPrice(cartTotal)}
            </Text>
          </View>
        </View>

        {/* SAME-DAY PICKUP TIME */}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Pickup Time</Text>
          <Text style={styles.subtitle}>
            Choose a pickup time for today. Past times cannot be selected.
          </Text>

          <TouchableOpacity
            style={styles.pickupTimeButton}
            activeOpacity={0.8}
            onPress={() => setPickerVisible(true)}
          >
            <Ionicons
              name="time-outline"
              size={23}
              color={colors.primaryDark}
            />
            <Text style={[
              styles.pickupTimeButtonText,
              !pickupTime && styles.pickupTimePlaceholder,
            ]}>
              {pickupTime || 'Select pickup time'}
            </Text>
            <Ionicons
              name="chevron-down"
              size={20}
              color={colors.muted}
            />
          </TouchableOpacity>

          <Text style={styles.pickupHint}>
            Select a time using the wheels. Only future times today are accepted.
          </Text>
        </View>

        {/* PAYMENT METHOD */}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Payment Method
          </Text>

          <View style={styles.gcashCard}>
            <View style={styles.gcashIcon}>
              <Ionicons
                name="phone-portrait-outline"
                size={27}
                color="#FFFFFF"
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.gcashTitle}>
                GCash
              </Text>

              <Text style={styles.subtitle}>
                Mobile payment
              </Text>
            </View>

            <Ionicons
              name="checkmark-circle"
              size={24}
              color={colors.primaryDark}
            />
          </View>

          <Text style={styles.paymentLabel}>
            GCash Account Number
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Enter GCash number (test number is okay)"
            placeholderTextColor={colors.muted}
            value={gcashNumber}
            onChangeText={setGcashNumber}
            keyboardType="phone-pad"
            maxLength={20}
          />

          <Text style={styles.instruction}>
            Development/testing only. You may reuse the same
            number for multiple orders. This does not process
            or verify a real GCash payment.
          </Text>
        </View>

        {/* TRANSACTION REFERENCE */}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Transaction Reference
          </Text>

          <Text style={styles.subtitle}>
            Enter your GCash reference number, if available.
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Enter reference number"
            placeholderTextColor={colors.muted}
            value={transactionRef}
            onChangeText={setTransactionRef}
            autoCapitalize="none"
          />
        </View>

        {/* PAYMENT SCREENSHOT */}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Payment Screenshot
          </Text>

          <Text style={styles.subtitle}>
            Upload your GCash payment receipt.
          </Text>

          <TouchableOpacity
            style={styles.uploadButton}
            onPress={selectScreenshot}
          >
            <Ionicons
              name="cloud-upload-outline"
              size={30}
              color={colors.primaryDark}
            />

            <Text style={styles.uploadTitle}>
              {paymentScreenshot
                ? 'Change Screenshot'
                : 'Select Payment Screenshot'}
            </Text>

            <Text style={styles.subtitle}>
              Choose an image from your gallery
            </Text>
          </TouchableOpacity>

          {paymentScreenshot && (
            <View style={styles.previewContainer}>
              <Image
                source={{
                  uri: paymentScreenshot.uri,
                }}
                style={styles.previewImage}
                resizeMode="contain"
              />

              <TouchableOpacity
                style={styles.removeImage}
                onPress={() => setPaymentScreenshot(null)}
              >
                <Ionicons
                  name="trash-outline"
                  size={20}
                  color={colors.error}
                />

                <Text style={styles.removeText}>
                  Remove Screenshot
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* PAYMENT NOTICE */}

        <View style={styles.notice}>
          <Ionicons
            name="information-circle-outline"
            size={22}
            color={colors.primaryDark}
          />

          <Text style={styles.noticeText}>
            Your order and payment will remain pending
            until an administrator verifies your payment.
          </Text>
        </View>

        <View style={{ height: 20 }} />

      </ScrollView>

      {/* PICKUP TIME WHEEL MODAL */}
      <Modal
        visible={pickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.timePickerModal}>
            <View style={styles.timePickerHeader}>
              <View>
                <Text style={styles.timePickerTitle}>Select Pickup Time</Text>
                <Text style={styles.timePickerSubtitle}>Today</Text>
              </View>
              <TouchableOpacity
                onPress={() => setPickerVisible(false)}
                style={styles.modalCloseButton}
              >
                <Ionicons name="close" size={22} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.wheelLabels}>
              <Text style={styles.wheelLabel}>HOUR</Text>
              <Text style={styles.wheelLabel}>MINUTE</Text>
              <Text style={styles.wheelLabel}>PERIOD</Text>
            </View>

            <View style={styles.wheelsRow}>
              <WheelColumn
                options={hourOptions}
                selected={pickerHour}
                onSelect={setPickerHour}
              />
              <WheelColumn
                options={minuteOptions}
                selected={pickerMinute}
                onSelect={setPickerMinute}
              />
              <WheelColumn
                options={periodOptions}
                selected={pickerPeriod}
                onSelect={setPickerPeriod}
              />
            </View>

            <View style={styles.timePickerActions}>
              <TouchableOpacity
                style={styles.cancelTimeButton}
                onPress={() => setPickerVisible(false)}
              >
                <Text style={styles.cancelTimeButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.doneTimeButton}
                onPress={confirmPickupTime}
              >
                <Text style={styles.doneTimeButtonText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* BOTTOM CHECKOUT BUTTON */}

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
          style={[
            styles.submitButton,
            submitting && { opacity: 0.6 },
          ]}
          onPress={placeOrder}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.submitButtonText}>
                Place Order
              </Text>

              <Ionicons
                name="arrow-forward"
                size={19}
                color="#FFFFFF"
              />
            </>
          )}
        </TouchableOpacity>
      </View>

    </View>
  );
}

// ----------------------------------------
// STYLES
// ----------------------------------------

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

  headerTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: colors.ink,
  },

  content: {
    padding: 18,
  },

  card: {
    ...cardShadow,
    backgroundColor: colors.white,
    borderRadius: 15,
    padding: 17,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.ink,
  },

  subtitle: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 5,
  },

  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 17,
    gap: 10,
  },

  productImage: {
    width: 65,
    height: 65,
    borderRadius: 10,
  },

  imagePlaceholder: {
    width: 65,
    height: 65,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },

  productInfo: {
    flex: 1,
  },

  productName: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.ink,
  },

  productPrice: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primaryDark,
    marginTop: 4,
  },

  itemTotal: {
    fontSize: 12,
    fontWeight: '900',
    color: colors.ink,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 15,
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
    fontWeight: '700',
    fontSize: 13,
  },

  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  totalLabel: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.ink,
  },

  totalAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.primaryDark,
  },

  pickupHint: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 8,
  },

  pickupTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 16,
    marginTop: 15,
    backgroundColor: colors.cream,
  },
  pickupTimeButtonText: {
    flex: 1,
    color: colors.ink,
    fontSize: 16,
    fontWeight: '800',
  },
  pickupTimePlaceholder: {
    color: colors.muted,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(63,63,70,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  timePickerModal: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.white,
    borderRadius: 22,
    padding: 20,
    elevation: 12,
  },
  timePickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  timePickerTitle: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: '900',
  },
  timePickerSubtitle: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 4,
  },
  modalCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.cream,
    justifyContent: 'center',
    alignItems: 'center',
  },
  wheelLabels: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  wheelLabel: {
    width: '32%',
    textAlign: 'center',
    color: colors.muted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  wheelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: 5,
  },
  wheelColumn: {
    flex: 1,
    height: WHEEL_VISIBLE_HEIGHT,
    overflow: 'hidden',
    position: 'relative',
  },
  wheelContent: {
    paddingVertical: WHEEL_ROW_HEIGHT * 2,
  },
  wheelOption: {
    height: WHEEL_ROW_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  wheelOptionText: {
    color: '#B8B8B8',
    fontSize: 22,
    fontWeight: '500',
  },
  wheelOptionTextSelected: {
    color: colors.ink,
    fontSize: 27,
    fontWeight: '800',
  },
  wheelSelectionBand: {
    position: 'absolute',
    top: WHEEL_ROW_HEIGHT * 2,
    left: 0,
    right: 0,
    height: WHEEL_ROW_HEIGHT,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(249,115,22,0.045)',
    zIndex: 1,
  },
  timePickerActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 22,
  },
  cancelTimeButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
  },
  cancelTimeButtonText: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  doneTimeButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
  },
  doneTimeButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },

  gcashCard: {
    ...cardShadow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    marginTop: 15,
  },

  gcashIcon: {
    width: 45,
    height: 45,
    borderRadius: 10,
    backgroundColor: colors.primaryDark,
    justifyContent: 'center',
    alignItems: 'center',
  },

  gcashTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: colors.ink,
  },

  paymentLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    marginTop: 20,
  },

  numberContainer: {
    backgroundColor: colors.cream,
    borderRadius: 10,
    padding: 15,
    marginTop: 8,
    alignItems: 'center',
  },

  gcashNumber: {
    fontSize: 21,
    fontWeight: '900',
    color: colors.primaryDark,
  },

  placeholderLabel: {
    fontSize: 10,
    color: colors.error,
    fontWeight: '800',
    marginTop: 6,
  },

  instruction: {
    fontSize: 11,
    lineHeight: 18,
    color: colors.muted,
    marginTop: 12,
  },

  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: colors.ink,
    marginTop: 15,
    fontSize: 13,
  },

  uploadButton: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primaryDark,
    borderRadius: 12,
    padding: 22,
    alignItems: 'center',
    marginTop: 16,
    backgroundColor: colors.primarySoft,
  },

  uploadTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primaryDark,
    marginTop: 10,
  },

  previewContainer: {
    marginTop: 15,
  },

  previewImage: {
    width: '100%',
    height: 220,
    borderRadius: 10,
    backgroundColor: colors.cream,
  },

  removeImage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 12,
  },

  removeText: {
    color: colors.error,
    fontSize: 12,
    fontWeight: '700',
  },

  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    backgroundColor: colors.primarySoft,
    borderRadius: 11,
  },

  noticeText: {
    flex: 1,
    fontSize: 11,
    color: colors.primaryDark,
    lineHeight: 18,
  },

  bottomContainer: {
    backgroundColor: colors.white,
    paddingHorizontal: 20,
    paddingVertical: 15,
    paddingBottom: 25,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },

  bottomLabel: {
    color: colors.muted,
    fontSize: 11,
  },

  bottomTotal: {
    color: colors.primaryDark,
    fontSize: 19,
    fontWeight: '900',
    marginTop: 3,
  },

  submitButton: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    flex: 1,
  },

  submitButtonText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
  },

  emptyContainer: {
    flex: 1,
    backgroundColor: colors.cream,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },

  emptyTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: colors.ink,
    marginTop: 20,
  },

  primaryButton: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 25,
    paddingVertical: 14,
    borderRadius: 11,
    marginTop: 20,
  },

  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
