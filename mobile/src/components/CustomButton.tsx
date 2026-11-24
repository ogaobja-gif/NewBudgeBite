import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';

interface Props {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'dark' | 'outline';
  icon?: keyof typeof Ionicons.glyphMap;
}

export default function CustomButton({ title, onPress, loading = false, disabled = false, variant = 'primary', icon }: Props) {
  const v = variantStyles[variant];
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={loading || disabled}
      style={[styles.btn, v.btn, (loading || disabled) && { opacity: 0.7 }]}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator color={v.textColor} />
      ) : (
        <View style={styles.row}>
          {icon && <Ionicons name={icon} size={19} color={v.textColor} />}
          <Text style={[styles.text, { color: v.textColor }]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const variantStyles = {
  primary: { btn: { backgroundColor: colors.primary }, textColor: colors.white },
  dark: { btn: { backgroundColor: colors.adminDark }, textColor: colors.white },
  outline: { btn: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.primary }, textColor: colors.primaryDark },
};

const styles = StyleSheet.create({
  btn: { height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center', width: '100%' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { fontSize: 16, fontWeight: '700' },
});
