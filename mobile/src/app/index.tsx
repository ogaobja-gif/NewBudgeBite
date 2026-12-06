
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import BrandLogo, { BrandName } from '../components/BrandLogo';
import { restoreSession } from '../services/authService';

const C = {
  orange: '#F97316',
  orangeDark: '#EA580C',
  orangeSoft: '#FFEDD5',
  green: '#16A34A',
  greenDark: '#15803D',
  greenSoft: '#DCFCE7',
  bg: '#FFF7ED',
  white: '#FFFFFF',
  text: '#3F3F46',
  muted: '#78716C',
  border: '#E7DED4',
};

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [checking, setChecking] = useState(true);

  // The web app is for administrators only.
  // Customer sessions are restored only in the mobile application.
  useEffect(() => {
    let mounted = true;

    if (Platform.OS === 'web') {
      setChecking(false);
      return () => {
        mounted = false;
      };
    }

    const checkCustomerSession = async () => {
      try {
        const user = await restoreSession();

        if (mounted) {
          if (user) {
            router.replace('/home');
          } else {
            setChecking(false);
          }
        }
      } catch (error) {
        console.error('Customer session restoration error:', error);

        if (mounted) {
          setChecking(false);
        }
      }
    };

    checkCustomerSession();

    return () => {
      mounted = false;
    };
  }, []);

  if (checking) {
    return (
      <View style={styles.loading}>
        <BrandLogo size={72} />
        <ActivityIndicator
          style={{ marginTop: 28 }}
          color={C.orange}
          size="large"
        />
      </View>
    );
  }

  // Admin (web) uses green like the admin login/signup; customer (mobile) stays orange.
  const accent = Platform.OS === 'web' ? C.green : C.orange;
  const accentDark = Platform.OS === 'web' ? C.greenDark : C.orangeDark;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: insets.top + (Platform.OS === 'web' ? 110 : 36),
            paddingBottom: insets.bottom + 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* BudgeBite Branding */}
        <View style={styles.hero}>
          <BrandLogo size={84} />

          <View style={{ height: 18 }} />

          <BrandName size={34} light={false} />

          <Text style={styles.tagline}>
            Good Food, Better Budget.
          </Text>
        </View>

        {/* Customer welcome (mobile only). No welcome block on the admin web page. */}
        {Platform.OS !== 'web' && (
          <View style={styles.welcome}>
            <View style={styles.iconWrap}>
              <Ionicons name="restaurant" size={30} color={C.orange} />
            </View>

            <Text style={styles.title}>Welcome to BudgetBite!</Text>

            <Text style={styles.description}>
              Discover affordable meals, explore delicious food, and order your
              favorites with ease.
            </Text>
          </View>
        )}

        {Platform.OS === 'web' && (
          <View style={styles.sloganWrap}>
            <Text style={styles.slogan}>
              Manage every order,{'\n'}
              <Text style={{ color: C.green }}>one bite at a time.</Text>
            </Text>
          </View>
        )}

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.btn, styles.loginBtn, { backgroundColor: accent }, shadowFor(accentDark)]}
            activeOpacity={0.85}
            onPress={() =>
              router.push(Platform.OS === 'web' ? '/admin-login' : '/customer-login')
            }
            accessibilityRole="button"
          >
            <Ionicons
              name="log-in-outline"
              size={22}
              color={C.white}
            />

            <Text style={styles.loginText}>
              {Platform.OS === 'web' ? 'Admin Log In' : 'Customer Log In'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.signupBtn, { borderColor: accent }]}
            activeOpacity={0.75}
            onPress={() =>
              router.push(Platform.OS === 'web' ? '/admin-signup' : '/customer-signup')
            }
            accessibilityRole="button"
          >
            <Ionicons
              name="person-add-outline"
              size={21}
              color={accentDark}
            />

            <Text style={[styles.signupText, { color: accentDark }]}>
              {Platform.OS === 'web' ? 'Create Admin Account' : 'Create Customer Account'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Ionicons
            name="shield-checkmark-outline"
            size={16}
            color={accent}
          />

          <Text style={styles.footerText}>
            {Platform.OS === 'web'
              ? 'Secure administrator access'
              : 'Secure customer ordering experience'}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function shadowFor(color: string): object {
  return (
    Platform.select({
      web: {
        boxShadow: '0 8px 20px rgba(0,0,0,0.10)',
      } as any,

      default: {
        shadowColor: color,
        shadowOpacity: 0.28,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 5 },
        elevation: 5,
      },
    }) ?? {}
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.bg,
  },

  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.bg,
  },

  scroll: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: 22,
    justifyContent: Platform.OS === 'web' ? 'flex-start' : 'center',
  },

  hero: {
    alignItems: 'center',
    marginBottom: 38,
  },

  tagline: {
    marginTop: 8,
    fontSize: 16,
    color: C.muted,
    fontWeight: '500',
  },

  welcome: {
    alignItems: 'center',
    marginBottom: 28,
  },

  iconWrap: {
    width: 76,
    height: 76,
    borderRadius: 25,
    backgroundColor: C.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },

  title: {
    fontSize: 25,
    fontWeight: '900',
    color: C.text,
    textAlign: 'center',
  },

  description: {
    fontSize: 14.5,
    color: C.muted,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 10,
    maxWidth: 340,
  },

  sloganWrap: {
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 34,
  },

  slogan: {
    fontSize: 28,
    lineHeight: 37,
    fontWeight: '900',
    color: C.text,
    textAlign: 'center',
  },

  actions: {
    marginTop: 10,
  },

  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 58,
    borderRadius: 20,
    width: '100%',
  },

  loginBtn: {
    backgroundColor: C.orange,
  },

  loginText: {
    color: C.white,
    fontSize: 17,
    fontWeight: '800',
  },

  signupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 58,
    borderRadius: 20,
    width: '100%',
    backgroundColor: C.white,
    borderWidth: 2,
    borderColor: C.orange,
    marginTop: 14,
  },

  signupText: {
    color: C.orangeDark,
    fontSize: 16,
    fontWeight: '800',
  },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 34,
  },

  footerText: {
    color: C.muted,
    fontSize: 12.5,
  },
});
