import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';

export type BannerState = { type: 'error' | 'success' | 'info'; message: string } | null;

const look = {
  error: { bg: colors.errorBg, fg: colors.error, icon: 'alert-circle' },
  success: { bg: colors.successBg, fg: colors.success, icon: 'checkmark-circle' },
  info: { bg: colors.infoBg, fg: '#9A5B00', icon: 'information-circle' },
} as const;

export default function StatusBanner({ banner }: { banner: BannerState }) {
  if (!banner) return null;
  const l = look[banner.type];
  return (
    <View style={[styles.box, { backgroundColor: l.bg }]} accessibilityLiveRegion="polite">
      <Ionicons name={l.icon} size={20} color={l.fg} />
      <Text style={[styles.text, { color: l.fg }]}>{banner.message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, marginBottom: 16, alignItems: 'flex-start' },
  text: { flex: 1, fontSize: 13.5, lineHeight: 19 },
});
