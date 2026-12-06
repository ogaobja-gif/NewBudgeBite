import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BrandLogo, { BrandName } from '../components/BrandLogo';
import StatusBanner, { BannerState } from '../components/StatusBanner';
import { useForm } from '../hooks/useForm';
import * as V from '../utils/validators';
import { customerRegister } from '../services/authService';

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

export default function CustomerSignup() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { values, errors, setValue, blur, submit, setErrors } = useForm(
    { fullName: '', email: '', phone: '', password: '', confirm: '', terms: false as boolean },
    (v) =>
      V.compact({
        fullName: V.fullName(v.fullName),
        email: V.email(v.email),
        phone: V.phone(v.phone),
        password: V.password(v.password),
        confirm: V.confirm(v.confirm, v.password),
        terms: v.terms ? undefined : 'Please accept the Terms and Conditions',
      }),
  );
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<BannerState>(null);

  // Registration logic is unchanged: same service call, same redirect.
  const onRegister = async () => {
    Keyboard.dismiss();
    setBanner(null);
    if (!submit()) return;
    setLoading(true);
    const res = await customerRegister(values);
    setLoading(false);
    if (res.success) {
      setBanner({ type: 'success', message: res.message });
      setTimeout(() => router.replace({ pathname: '/customer-login', params: { registered: '1' } }), 1200);
      return;
    }
    if (res.errors) setErrors((p) => ({ ...p, ...res.errors }));
    setBanner({ type: 'error', message: res.message });
  };

  const showTerms = () =>
    Alert.alert('Terms and Conditions', 'By creating an account you agree to use BudgetBite responsibly, provide accurate information, and keep your login details private.');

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
            <Text style={styles.heroTitle}>Create account</Text>
            <Text style={styles.heroSubtitle}>Join BudgetBite and start eating smart.</Text>
          </View>
        </Hero>

        <View style={styles.container}>
          <StatusBanner banner={banner} />

          <View style={[styles.card, cardShadowOrange as object]}>
            <Field label="Full name" icon="person-outline" autoCapitalize="words" placeholder="Juan Dela Cruz"
              value={values.fullName} onChangeText={(t) => setValue('fullName', t)} onBlur={() => blur('fullName')} error={errors.fullName} />
            <Field label="Email address" icon="mail-outline" keyboardType="email-address" placeholder="you@example.com"
              value={values.email} onChangeText={(t) => setValue('email', t)} onBlur={() => blur('email')} error={errors.email} />
            <Field
              label="Phone number"
              icon="call-outline"
              keyboardType="phone-pad"
              placeholder="09123456789"
              value={values.phone}
              onChangeText={(t) => setValue('phone', t.replace(/[^0-9]/g, ''))}
              onBlur={() => blur('phone')}
              error={errors.phone}
            />
            <Field label="Password" icon="lock-closed-outline" isPassword placeholder="8+ characters, upper & lower case, number"
              value={values.password} onChangeText={(t) => setValue('password', t)} onBlur={() => blur('password')} error={errors.password} />
            <Field label="Confirm password" icon="shield-checkmark-outline" isPassword placeholder="Re-enter your password"
              value={values.confirm} onChangeText={(t) => setValue('confirm', t)} onBlur={() => blur('confirm')} error={errors.confirm} />

            <TouchableOpacity
              style={styles.termsRow}
              onPress={() => setValue('terms', !values.terms)}
              activeOpacity={0.8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: values.terms }}
            >
              <View style={[styles.checkbox, values.terms && styles.checkboxOn, !!errors.terms && !values.terms && { borderColor: C.error }]}>
                {values.terms && <Ionicons name="checkmark" size={14} color={C.white} />}
              </View>
              <Text style={styles.terms}>
                I agree to the{' '}
                <Text style={styles.link} onPress={showTerms}>Terms and Conditions</Text>
              </Text>
            </TouchableOpacity>
            {!!errors.terms && (
              <View style={[styles.errorRow, { marginTop: 8 }]}>
                <Ionicons name="alert-circle" size={14} color={C.error} />
                <Text style={styles.errorText}>{errors.terms}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.btn, { backgroundColor: C.orange, marginTop: 20 }, btnOrange as object, loading && { opacity: 0.75 }]}
              onPress={onRegister}
              disabled={loading}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Create Account"
            >
              {loading ? (
                <ActivityIndicator color={C.white} />
              ) : (
                <>
                  <Ionicons name="person-add-outline" size={21} color={C.white} />
                  <Text style={styles.btnText}>Create Account</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.footer}>
            <Text style={styles.muted}>Already have an account? </Text>
            <TouchableOpacity onPress={() => router.replace('/customer-login')} accessibilityRole="link">
              <Text style={styles.link}>Log in</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  topSpacer: { width: 44 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  heroTitle: { color: C.text, fontSize: 29, fontWeight: '900' },
  heroSubtitle: { color: C.muted, fontSize: 15, marginTop: 5 },
  heroText: { marginTop: 24 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 24 },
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
  termsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  checkbox: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: C.green, borderColor: C.green },
  terms: { color: C.text, fontSize: 14, flex: 1 },
  link: { color: C.orangeDark, fontWeight: '800' },
});
