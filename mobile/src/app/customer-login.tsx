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
import { customerLogin } from '../services/authService';

// Orange + green palette (light theme only)
const C = {
  orange: '#F97316',
  orangeDark: '#EA580C',
  orangeSoft: '#FFEDD5',
  green: '#F97316',
  greenDark: '#EA580C',
  greenSoft: '#FFEDD5',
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

// Colored header. Its content is limited to the same width as the form and
// centered, so the back button sits at the form's left edge on web too.
function Hero({ onBack, label, tone, children }: { onBack: () => void; label: string; tone: 'orange' | 'green'; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const orange = tone === 'orange';
  return (
    <View style={[styles.hero, { backgroundColor: orange ? C.orangeSoft : C.greenSoft, paddingTop: insets.top + 12 }]}>
      <View pointerEvents="none" style={[styles.circleA, { backgroundColor: orange ? C.greenSoft : C.orangeSoft }]} />
      <View pointerEvents="none" style={[styles.circleB, { backgroundColor: orange ? '#FED7AA' : '#BBF7D0' }]} />
      <View style={styles.heroInner}>
        <View style={styles.topRow}>
          <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={label}>
            <Ionicons name="arrow-back" size={22} color={orange ? C.orangeDark : C.greenDark} />
          </TouchableOpacity>
          <View style={styles.brandRow}>
            <BrandLogo size={38} />
            <BrandName size={22} light={false} />
          </View>
          <View style={styles.topSpacer} />
        </View>
        {children}
      </View>
    </View>
  );
}

export default function CustomerLogin() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { registered } = useLocalSearchParams<{ registered?: string }>();
  const { values, errors, setValue, blur, submit } = useForm({ email: '', password: '' }, (v) =>
    V.compact({ email: V.email(v.email), password: v.password ? undefined : 'Password is required' }),
  );
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [banner, setBanner] = useState<BannerState>(registered ? { type: 'success', message: 'Account created! You can now log in.' } : null);

  // Login logic is unchanged: same service call, same redirect.
  const onLogin = async () => {
    Keyboard.dismiss();
    setBanner(null);
    if (!submit()) return;
    setLoading(true);
    const res = await customerLogin(values.email, values.password, remember);
    setLoading(false);
    if (res.success) {
      setBanner({ type: 'success', message: res.message });
      setTimeout(() => router.replace('/home'), 500);
    } else {
      setBanner({ type: res.status === 'Pending' ? 'info' : 'error', message: res.message });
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
        <Hero tone="orange" onBack={() => router.replace('/')} label="Back to welcome screen">
          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>Welcome Back!</Text>
            <Text style={styles.heroSubtitle}>Sign in to order your favorite meals.</Text>
          </View>
        </Hero>

        <View style={styles.container}>
          <StatusBanner banner={banner} />

          <View style={[styles.card, cardShadowOrange as object]}>
            <Field
              label="Email address"
              icon="mail-outline"
              keyboardType="email-address"
              placeholder="you@example.com"
              value={values.email}
              onChangeText={(t) => setValue('email', t)}
              onBlur={() => blur('email')}
              error={errors.email}
              returnKeyType="next"
              onSubmitEditing={() => Keyboard.dismiss()}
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

            <View style={styles.row}>
              <TouchableOpacity
                style={styles.remember}
                onPress={() => setRemember((r) => !r)}
                activeOpacity={0.8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: remember }}
              >
                <View style={[styles.checkbox, remember && styles.checkboxOn]}>
                  {remember && <Ionicons name="checkmark" size={14} color={C.white} />}
                </View>
                <Text style={styles.rememberText}>Remember me</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setForgot(true)} hitSlop={8} accessibilityRole="button">
                <Text style={styles.forgot}>Forgot password?</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.btn, { backgroundColor: C.orange }, btnOrange as object, loading && { opacity: 0.75 }]}
              onPress={onLogin}
              disabled={loading}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Login"
            >
              {loading ? (
                <ActivityIndicator color={C.white} />
              ) : (
                <>
                  <Ionicons name="log-in-outline" size={22} color={C.white} />
                  <Text style={styles.btnText}>Customer Log In</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.footer}>
            <Text style={styles.muted}>Don't have an account? </Text>
            <TouchableOpacity onPress={() => router.replace('/customer-signup')} accessibilityRole="link">
              <Text style={styles.signUp}>Register</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <ForgotPasswordModal
        visible={forgot}
        initialEmail={values.email}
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
  hero: {
    backgroundColor: '#FFF1E6',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    paddingHorizontal: 22,
    paddingBottom: 34,
    overflow: 'hidden',
  },
  heroInner: { width: '100%', maxWidth: 520, alignSelf: 'center', zIndex: 2 },
  circleA: { position: 'absolute', width: 190, height: 190, borderRadius: 95, right: -70, top: -85, opacity: 0.75 },
  circleB: { position: 'absolute', width: 130, height: 130, borderRadius: 65, left: -55, bottom: -68, opacity: 0.65 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: '#F4D7C2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topSpacer: { width: 44 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  heroTitle: { color: '#292015', fontSize: 30, fontWeight: '900', letterSpacing: -0.6 },
  heroSubtitle: { color: C.muted, fontSize: 15, marginTop: 7, lineHeight: 22 },
  heroText: { marginTop: 30, paddingHorizontal: 2 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 24 },
  shield: { width: 56, height: 56, borderRadius: 18, backgroundColor: C.orange, alignItems: 'center', justifyContent: 'center' },
  container: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 12,
  },
  card: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: '#F0E4D9',
    borderRadius: 24,
    padding: 22,
  },
  fieldWrap: { marginBottom: 18 },
  label: { color: '#292015', fontSize: 13.5, fontWeight: '800', marginBottom: 9 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: '#FFFAF5',
    borderWidth: 1.5,
    borderRadius: 15,
    paddingHorizontal: 11,
    minHeight: 58,
  },
  inputFocused: { backgroundColor: C.white },
  inputIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: C.orangeSoft, alignItems: 'center', justifyContent: 'center' },
  inputIconFocused: { backgroundColor: '#FED7AA' },
  input: { flex: 1, color: '#292015', fontSize: 15.5, paddingVertical: 14, outlineStyle: 'none' } as any,
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 7, marginLeft: 3 },
  errorText: { color: C.error, fontSize: 12.5, flex: 1 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 16,
    minHeight: 58,
    marginTop: 2,
  },
  btnText: { color: C.white, fontSize: 16.5, fontWeight: '800' },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', marginTop: 25 },
  muted: { color: C.muted, fontSize: 14.5 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFF1E6',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FED7AA',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  noticeText: { flex: 1, color: C.orangeDark, fontSize: 12.5, lineHeight: 18, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 21, marginTop: 2 },
  remember: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  checkbox: { width: 21, height: 21, borderRadius: 6, borderWidth: 1.5, borderColor: '#D6C8BA', backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: C.orange, borderColor: C.orange },
  rememberText: { color: '#57534E', fontSize: 13.5 },
  forgot: { color: C.orangeDark, fontWeight: '800', fontSize: 13.5 },
  signUp: { color: C.orangeDark, fontWeight: '900', fontSize: 14.5 },
});
