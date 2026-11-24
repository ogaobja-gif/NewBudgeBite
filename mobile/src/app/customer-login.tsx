import React, { useState } from 'react';
import { Keyboard, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AuthHeader from '../components/AuthHeader';
import CustomButton from '../components/CustomButton';
import CustomCheckbox from '../components/CustomCheckbox';
import CustomInput from '../components/CustomInput';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import Screen from '../components/Screen';
import StatusBanner, { BannerState } from '../components/StatusBanner';
import { colors } from '../constants/colors';
import { useForm } from '../hooks/useForm';
import { customerLogin } from '../services/authService';
import * as V from '../utils/validators';

export default function CustomerLogin() {
  const router = useRouter();
  const { registered } = useLocalSearchParams<{ registered?: string }>();
  const { values, errors, setValue, blur, submit } = useForm({ email: '', password: '' }, (v) =>
    V.compact({ email: V.email(v.email), password: v.password ? undefined : 'Password is required' }),
  );
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [banner, setBanner] = useState<BannerState>(registered ? { type: 'success', message: 'Account created! You can now log in.' } : null);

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
    <Screen header={<AuthHeader title="Welcome back!" subtitle="Log in to order your next budget-friendly meal." />}>
      <StatusBanner banner={banner} />
      <CustomInput label="Email address" icon="mail-outline" keyboardType="email-address" placeholder="you@example.com"
        value={values.email} onChangeText={(t) => setValue('email', t)} onBlur={() => blur('email')} error={errors.email} returnKeyType="next" />
      <CustomInput label="Password" icon="lock-closed-outline" isPassword placeholder="Your password"
        value={values.password} onChangeText={(t) => setValue('password', t)} error={errors.password} returnKeyType="done" onSubmitEditing={onLogin} />

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <CustomCheckbox checked={remember} onChange={setRemember}>Remember me</CustomCheckbox>
        </View>
        <TouchableOpacity onPress={() => setForgot(true)} hitSlop={8} style={{ marginBottom: 12 }}>
          <Text style={styles.link}>Forgot password?</Text>
        </TouchableOpacity>
      </View>

      <CustomButton title="Log In" icon="log-in-outline" onPress={onLogin} loading={loading} />

      <View style={styles.footer}>
        <Text style={styles.muted}>New to BudgetBite? </Text>
        <TouchableOpacity onPress={() => router.replace('/customer-signup')}>
          <Text style={styles.link}>Create an account</Text>
        </TouchableOpacity>
      </View>

      <ForgotPasswordModal
        visible={forgot}
        initialEmail={values.email}
        onClose={(msg) => {
          setForgot(false);
          if (msg) setBanner({ type: 'success', message: msg });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  link: { color: colors.primaryDark, fontWeight: '700', fontSize: 14 },
  muted: { color: colors.muted },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 26 },
});
