import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BrandLogo, { BrandName } from '../components/BrandLogo';
import CustomButton from '../components/CustomButton';
import { colors } from '../constants/colors';
import { restoreSession } from '../services/authService';

type Role = 'customer' | 'admin';

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [role, setRole] = useState<Role>('customer');
  const [checking, setChecking] = useState(true);

  // Remember Me: skip the welcome screen if a valid saved session exists
  useEffect(() => {
    restoreSession().then((u) => (u ? router.replace('/home') : setChecking(false)));
  }, []);

  if (checking) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <BrandLogo size={72} />
        <ActivityIndicator style={{ marginTop: 28 }} color={colors.primary} />
      </View>
    );
  }

  const admin = role === 'admin';
  const go = (path: '/customer-login' | '/customer-signup' | '/admin-login' | '/admin-signup') => router.push(path);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 36, paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <BrandLogo size={84} />
          <View style={{ height: 18 }} />
          <BrandName size={34} light={false} />
          <Text style={styles.tagline}>Good Food, Better Budget.</Text>
        </View>

        <Text style={styles.section}>I am a…</Text>
        <RoleCard
          selected={!admin}
          icon="restaurant"
          title="Customer"
          text="Order affordable, home-cooked meals from local carinderias."
          onPress={() => setRole('customer')}
        />
        <RoleCard
          selected={admin}
          dark
          icon="shield-checkmark"
          title="Administrator"
          text="Manage sellers and approvals. Authorized staff only."
          onPress={() => setRole('admin')}
        />

        <View style={styles.actions}>
          <CustomButton title={admin ? 'Admin Log In' : 'Log In'} icon="log-in-outline" variant={admin ? 'dark' : 'primary'} onPress={() => go(admin ? '/admin-login' : '/customer-login')} />
          <View style={{ height: 12 }} />
          <CustomButton title={admin ? 'Admin Sign Up' : 'Sign Up'} icon="person-add-outline" variant="outline" onPress={() => go(admin ? '/admin-signup' : '/customer-signup')} />
          {admin && (
            <Text style={styles.note}>
              <Ionicons name="lock-closed" size={12} color={colors.muted} /> Admin sign up requires a registration code from an existing administrator.
            </Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function RoleCard(p: { selected: boolean; dark?: boolean; icon: keyof typeof Ionicons.glyphMap; title: string; text: string; onPress: () => void }) {
  const bg = p.selected ? (p.dark ? colors.adminDark : colors.primary) : colors.white;
  const fg = p.selected ? colors.white : colors.ink;
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={p.onPress} accessibilityRole="radio" accessibilityState={{ selected: p.selected }}
      style={[styles.card, { backgroundColor: bg, borderColor: p.selected ? bg : colors.border }]}>
      <View style={[styles.iconWrap, { backgroundColor: p.selected ? 'rgba(255,255,255,0.18)' : p.dark ? '#F1E7DF' : colors.primarySoft }]}>
        <Ionicons name={p.icon} size={26} color={p.selected ? (p.dark ? colors.adminAccent : colors.white) : p.dark ? colors.adminDark : colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.cardTitle, { color: fg }]}>{p.title}</Text>
        <Text style={[styles.cardText, { color: p.selected ? 'rgba(255,255,255,0.85)' : colors.muted }]}>{p.text}</Text>
      </View>
      <Ionicons name={p.selected ? 'radio-button-on' : 'radio-button-off'} size={24} color={p.selected ? colors.white : colors.border} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  scroll: { flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 22 },
  hero: { alignItems: 'center', marginBottom: 34 },
  tagline: { marginTop: 8, fontSize: 16, color: colors.muted, fontWeight: '500' },
  section: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 22, borderWidth: 1.5, marginBottom: 12 },
  iconWrap: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 17, fontWeight: '800' },
  cardText: { fontSize: 13, marginTop: 2, lineHeight: 18 },
  actions: { marginTop: 22 },
  note: { textAlign: 'center', color: colors.muted, fontSize: 12.5, marginTop: 14, lineHeight: 18 },
});
