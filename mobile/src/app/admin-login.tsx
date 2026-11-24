import React, { useState } from 'react';
import { Keyboard, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AuthHeader from '../components/AuthHeader';
import CustomButton from '../components/CustomButton';
import CustomInput from '../components/CustomInput';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import Screen from '../components/Screen';
import StatusBanner, { BannerState } from '../components/StatusBanner';
import { colors } from '../constants/colors';
import { useForm } from '../hooks/useForm';
import { adminLogin } from '../services/authService';
import * as V from '../utils/validators';

export default function AdminLogin() {
  const router = useRouter();
  const { registered } = useLocalSearchParams<{ registered?: string }>();
  const { values, errors, setValue, blur, submit } = useForm({ identifier: '', password: '' }, (v) =>
    V.compact({ identifier: V.identifier(v.identifier), password: v.password ? undefined : 'Password is required' }),
  );
  const [loading, setLoading] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [banner, setBanner] = useState<BannerState>(registered ? { type: 'success', message: 'Administrator account created. You can now log in.' } : null);

  const onLogin = async () => {
    Keyboard.dismiss();
    setBanner(null);
    if (!submit()) return;
    setLoading(true);
    const res = await adminLogin(values.identifier, values.password);
    setLoading(false);
    if (res.success) {
      setBanner({ type: 'success', message: res.message });
      setTimeout(() => router.replace('/home'), 500);
    } else {
      setBanner({ type: 'error', message: res.message });
    }
  };

  return (
    <Screen header={<AuthHeader variant="admin" title="Admin Portal" subtitle="Authorized BudgetBite staff only." />}>
      <View style={styles.notice}>
        <Ionicons name="shield-checkmark" size={18} color={colors.adminDark} />
        <Text style={styles.noticeText}>Administrator access is monitored. Only sign in with an account you were authorized to use.</Text>
      </View>
      <StatusBanner banner={banner} />
      <CustomInput label="Admin email or username" icon="person-circle-outline" placeholder="admin"
        value={values.identifier} onChangeText={(t) => setValue('identifier', t)} onBlur={() => blur('identifier')} error={errors.identifier} />
      <CustomInput label="Password" icon="lock-closed-outline" isPassword placeholder="Your password"
        value={values.password} onChangeText={(t) => setValue('password', t)} error={errors.password} returnKeyType="done" onSubmitEditing={onLogin} />

      <TouchableOpacity onPress={() => setForgot(true)} style={styles.forgot} hitSlop={8}>
        <Text style={styles.link}>Forgot password?</Text>
      </TouchableOpacity>

      <CustomButton title="Admin Log In" icon="shield-checkmark-outline" variant="dark" onPress={onLogin} loading={loading} />

      <View style={styles.footer}>
        <Text style={styles.muted}>Have an admin registration code? </Text>
        <TouchableOpacity onPress={() => router.replace('/admin-signup')}>
          <Text style={styles.link}>Register</Text>
        </TouchableOpacity>
      </View>

      <ForgotPasswordModal
        visible={forgot}
        initialEmail={values.identifier.includes('@') ? values.identifier : ''}
        onClose={(msg) => {
          setForgot(false);
          if (msg) setBanner({ type: 'success', message: msg });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.primarySoft, padding: 12, borderRadius: 14, marginBottom: 18 },
  noticeText: { flex: 1, color: colors.adminDark, fontSize: 12.5, lineHeight: 17 },
  forgot: { alignSelf: 'flex-end', marginBottom: 18, marginTop: 2 },
  link: { color: colors.primaryDark, fontWeight: '700', fontSize: 14 },
  muted: { color: colors.muted },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 26 },
});
