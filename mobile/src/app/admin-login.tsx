import React, { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BrandLogo, { BrandName } from '../components/BrandLogo';
import StatusBanner, { BannerState } from '../components/StatusBanner';
import { useForm } from '../hooks/useForm';
import * as V from '../utils/validators';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import { adminLogin } from '../services/authService';

// Orange + green palette (light theme only)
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
  error: '#DC2626',
};

// Web only: browsers (Edge/Chrome) add their own "reveal password" eye inside
// password inputs, which showed up next to ours. Hide the native one.
if (Platform.OS === 'web') {
  const doc = (globalThis as any).document;
  if (doc && !doc.getElementById('bb-hide-native-reveal')) {
    const tag = doc.createElement('style');
    tag.id = 'bb-hide-native-reveal';
    tag.textContent =
      'input::-ms-reveal,input::-ms-clear{display:none !important}' +
      'input::-webkit-credentials-auto-fill-button{visibility:hidden;display:none !important;pointer-events:none}';
    doc.head.appendChild(tag);
  }
}

type FieldProps = TextInputProps & {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  error?: string;
  isPassword?: boolean;
};

function Field({ label, icon, error, isPassword, onBlur, ...rest }: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const borderColor = error ? C.error : focused ? C.green : C.border;

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputBox, { borderColor }, focused && styles.inputFocused]}>
        <View style={[styles.inputIcon, focused && styles.inputIconFocused]}>
          <Ionicons name={icon} size={19} color={focused ? C.greenDark : C.orangeDark} />
        </View>
        <TextInput
          style={styles.input}
          placeholderTextColor="#A8A29E"
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={isPassword && hidden}
          selectionColor={C.green}
          onFocus={() => setFocused(true)}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          accessibilityLabel={label}
          {...rest}
        />
        {isPassword && (
          <TouchableOpacity
            onPress={() => setHidden((h) => !h)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={21} color={C.muted} />
          </TouchableOpacity>
        )}
      </View>
      {!!error && (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={14} color={C.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
}

// Colored header. The form content is centered; the back button is pinned
// to the top-left corner of the screen.
function Hero({ onBack, label, tone, children }: { onBack: () => void; label: string; tone: 'orange' | 'green'; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const orange = tone === 'orange';
  return (
    <View style={[styles.hero, { backgroundColor: orange ? C.orangeSoft : C.greenSoft, paddingTop: insets.top + 12 }]}>
      <View pointerEvents="none" style={[styles.circleA, { backgroundColor: orange ? C.greenSoft : C.orangeSoft }]} />
      <View pointerEvents="none" style={[styles.circleB, { backgroundColor: orange ? '#FED7AA' : '#BBF7D0' }]} />
      {/* Back button: pinned to the top-left corner of the screen */}
      <TouchableOpacity
        style={[styles.backBtn, styles.backBtnCorner, { top: insets.top + 12 }]}
        onPress={onBack}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Ionicons name="arrow-back" size={22} color={orange ? C.orangeDark : C.greenDark} />
      </TouchableOpacity>
      <View style={styles.heroInner}>
        <View style={styles.topRow}>
          <View style={styles.brandRow}>
            <BrandLogo size={38} />
            <BrandName size={22} light={false} />
          </View>
        </View>
        {children}
      </View>
    </View>
  );
}

export default function AdminLogin() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { registered } = useLocalSearchParams<{ registered?: string }>();
  const { values, errors, setValue, blur, submit } = useForm({ identifier: '', password: '' }, (v) =>
    V.compact({ identifier: V.identifier(v.identifier), password: v.password ? undefined : 'Password is required' }),
  );
  const [loading, setLoading] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [banner, setBanner] = useState<BannerState>(registered ? { type: 'success', message: 'Administrator account created. You can now log in.' } : null);

  // Login logic is unchanged: same service call, same redirect.
  const onLogin = async () => {
    Keyboard.dismiss();
    setBanner(null);
    if (!submit()) return;
    setLoading(true);
    const res = await adminLogin(values.identifier, values.password);
    setLoading(false);
    if (res.success) {
      setBanner({ type: 'success', message: res.message });
      setTimeout(() => router.replace('/admin-dashboard'), 500);
    } else {
      setBanner({ type: 'error', message: res.message });
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 30 }}
      >
        <Hero tone="green" onBack={() => router.replace('/')} label="Back to welcome screen">
          <View style={styles.heroRow}>
            <View style={styles.shield}>
              <Ionicons name="shield-checkmark" size={30} color={C.white} />
            </View>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.heroTitle}>Admin Portal</Text>
              <Text style={styles.heroSubtitle}>Manage your BudgetBite store.</Text>
            </View>
          </View>
        </Hero>

        <View style={styles.container}>
          <View style={styles.notice}>
            <Ionicons name="lock-closed" size={17} color={C.greenDark} />
            <Text style={styles.noticeText}>Authorized BudgetBite staff only. Sign in with an account you were approved to use.</Text>
          </View>

          <StatusBanner banner={banner} />

          <View style={[styles.card, cardShadowGreen as object]}>
            <Field
              label="Admin email or username"
              icon="person-circle-outline"
              placeholder="admin"
              value={values.identifier}
              onChangeText={(t) => setValue('identifier', t)}
              onBlur={() => blur('identifier')}
              error={errors.identifier}
              returnKeyType="next"
            />
            <Field
              label="Password"
              icon="lock-closed-outline"
              isPassword
              placeholder="Your password"
              value={values.password}
              onChangeText={(t) => setValue('password', t)}
              error={errors.password}
              returnKeyType="done"
              onSubmitEditing={onLogin}
            />

            <TouchableOpacity onPress={() => setForgot(true)} style={styles.forgotWrap} hitSlop={8} accessibilityRole="button">
              <Text style={styles.forgot}>Forgot password?</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btn, { backgroundColor: C.green }, btnGreen as object, loading && { opacity: 0.75 }]}
              onPress={onLogin}
              disabled={loading}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Admin Log In"
            >
              {loading ? (
                <ActivityIndicator color={C.white} />
              ) : (
                <>
                  <Ionicons name="shield-checkmark-outline" size={22} color={C.white} />
                  <Text style={styles.btnText}>Admin Log In</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.footer}>
            <Text style={styles.muted}>Have an admin registration code? </Text>
            <TouchableOpacity onPress={() => router.replace('/admin-signup')} accessibilityRole="link">
              <Text style={styles.forgot}>Register</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <ForgotPasswordModal
        visible={forgot}
        initialEmail={values.identifier.includes('@') ? values.identifier : ''}
        onClose={(msg) => {
          setForgot(false);
          if (msg) setBanner({ type: 'success', message: msg });
        }}
      />
    </KeyboardAvoidingView>
  );
}

const cardShadowOrange = Platform.select({
  web: { boxShadow: '0 6px 18px rgba(249,115,22,0.10)' } as any,
  default: { shadowColor: C.orange, shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
});
const cardShadowGreen = Platform.select({
  web: { boxShadow: '0 6px 18px rgba(22,163,74,0.10)' } as any,
  default: { shadowColor: C.green, shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
});
const btnOrange = Platform.select({
  web: { boxShadow: '0 8px 20px rgba(249,115,22,0.32)' } as any,
  default: { shadowColor: C.orangeDark, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 5 },
});
const btnGreen = Platform.select({
  web: { boxShadow: '0 8px 20px rgba(22,163,74,0.30)' } as any,
  default: { shadowColor: C.greenDark, shadowOpacity: 0.28, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 5 },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  hero: { borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingHorizontal: 22, paddingBottom: 30, overflow: 'hidden' },
  heroInner: { width: '100%', maxWidth: 560, alignSelf: 'center', zIndex: 2 },
  circleA: { position: 'absolute', width: 170, height: 170, borderRadius: 85, right: -55, top: -70 },
  circleB: { position: 'absolute', width: 120, height: 120, borderRadius: 60, left: -50, bottom: -60, opacity: 0.8 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  backBtnCorner: { position: 'absolute', left: 16, zIndex: 5 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  heroTitle: { color: C.text, fontSize: 29, fontWeight: '900', textAlign: 'center' },
  heroSubtitle: { color: C.muted, fontSize: 15, marginTop: 5, textAlign: 'center' },
  heroText: { marginTop: 24 },
  heroRow: { flexDirection: 'column', alignItems: 'center', gap: 12, marginTop: 24 },
  shield: { width: 56, height: 56, borderRadius: 18, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  container: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 24 },
  card: { backgroundColor: C.white, borderWidth: 1, borderColor: C.border, borderRadius: 24, padding: 20 },
  fieldWrap: { marginBottom: 16 },
  label: { color: C.text, fontSize: 13.5, fontWeight: '700', marginBottom: 8 },
  inputBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.bg, borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 10, minHeight: 58 },
  inputFocused: { backgroundColor: C.white },
  inputIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: C.orangeSoft, alignItems: 'center', justifyContent: 'center' },
  inputIconFocused: { backgroundColor: C.greenSoft },
  input: { flex: 1, color: C.text, fontSize: 15.5, paddingVertical: 14, outlineStyle: 'none' } as any,
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6, marginLeft: 4 },
  errorText: { color: C.error, fontSize: 12.5, flex: 1 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 20, minHeight: 60 },
  btnText: { color: C.white, fontSize: 17, fontWeight: '800' },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', marginTop: 26 },
  muted: { color: C.muted, fontSize: 14.5 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.greenSoft, borderRadius: 14, borderWidth: 1, borderColor: '#BBF7D0', paddingVertical: 11, paddingHorizontal: 14, marginBottom: 18 },
  noticeText: { flex: 1, color: C.greenDark, fontSize: 12.5, lineHeight: 17, fontWeight: '600' },
  forgotWrap: { alignSelf: 'flex-end', marginBottom: 20, marginTop: 2 },
  forgot: { color: C.orangeDark, fontWeight: '800', fontSize: 14.5 },
});
