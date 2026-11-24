import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';

interface Props {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
  error?: string;
}

export default function CustomCheckbox({ checked, onChange, children, error }: Props) {
  return (
    <View style={{ marginBottom: 12 }}>
      <TouchableOpacity
        style={styles.row}
        activeOpacity={0.8}
        onPress={() => onChange(!checked)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
      >
        <View style={[styles.box, checked && styles.boxOn, !!error && !checked && { borderColor: colors.error }]}>
          {checked && <Ionicons name="checkmark" size={16} color={colors.white} />}
        </View>
        <View style={{ flex: 1 }}>{typeof children === 'string' ? <Text style={styles.text}>{children}</Text> : children}</View>
      </TouchableOpacity>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  box: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.8, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: { color: colors.ink, fontSize: 14 },
  error: { color: colors.error, fontSize: 12, marginTop: 4, marginLeft: 32 },
});
