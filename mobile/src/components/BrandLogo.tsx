import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';

/** BudgetBite mark: orange tile with a fast-food icon and a small "wallet" badge for the budget idea. */
export default function BrandLogo({ size = 44, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: dark ? colors.adminAccent : colors.primary }]}>
        <Ionicons name="fast-food" size={size * 0.56} color={dark ? colors.adminDark : colors.white} />
      </View>
      <View style={[styles.badge, { width: size * 0.42, height: size * 0.42, borderRadius: size * 0.21 }]}>
        <Ionicons name="wallet" size={size * 0.24} color={colors.primaryDark} />
      </View>
    </View>
  );
}

export function BrandName({ size = 24, light = true }: { size?: number; light?: boolean }) {
  return (
    <Text style={{ fontSize: size, fontWeight: '800', color: light ? colors.white : colors.ink }}>
      Budget<Text style={{ color: light ? colors.adminAccent : colors.primary }}>Bite</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', right: -6, bottom: -6, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.white },
});
