import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../constants/colors';
import BrandLogo, { BrandName } from './BrandLogo';

interface Props {
  title: string;
  subtitle: string;
  variant?: 'customer' | 'admin';
  showBack?: boolean;
}

export default function AuthHeader({ title, subtitle, variant = 'customer', showBack = true }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const admin = variant === 'admin';

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={[styles.header, { paddingTop: insets.top + 12, backgroundColor: admin ? colors.adminDark : colors.primary }]}>
      <View style={[styles.circle, { top: -50, right: -40, width: 170, height: 170, backgroundColor: admin ? colors.primary : colors.adminAccent, opacity: admin ? 0.35 : 0.3 }]} />
      <View style={[styles.circle, { bottom: -60, left: -40, width: 120, height: 120, backgroundColor: colors.white, opacity: 0.12 }]} />

      <View style={styles.topRow}>
        {showBack ? (
          <TouchableOpacity onPress={goBack} style={styles.back} accessibilityLabel="Go back" hitSlop={8}>
            <Ionicons name="arrow-back" size={22} color={colors.white} />
          </TouchableOpacity>
        ) : (
          <View style={styles.back} />
        )}
        <View style={styles.brand}>
          <BrandLogo size={34} dark={admin} />
          <BrandName size={20} />
        </View>
        {admin ? (
          <View style={styles.adminBadge}>
            <Ionicons name="shield-checkmark" size={13} color={colors.adminDark} />
            <Text style={styles.adminBadgeText}>ADMIN</Text>
          </View>
        ) : (
          <View style={styles.back} />
        )}
      </View>

      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 22, paddingBottom: 34, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden' },
  circle: { position: 'absolute', borderRadius: 999 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  adminBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.adminAccent, paddingHorizontal: 10, height: 28, borderRadius: 14 },
  adminBadgeText: { fontSize: 11, fontWeight: '800', color: colors.adminDark, letterSpacing: 0.8 },
  title: { fontSize: 28, fontWeight: '800', color: colors.white },
  subtitle: { fontSize: 14.5, color: 'rgba(255,255,255,0.88)', marginTop: 4, lineHeight: 20 },
});
