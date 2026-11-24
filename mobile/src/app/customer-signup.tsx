import React, { useState } from 'react';
import { Alert, Keyboard, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import AuthHeader from '../components/AuthHeader';
import CustomButton from '../components/CustomButton';
import CustomCheckbox from '../components/CustomCheckbox';
import CustomInput from '../components/CustomInput';
import Screen from '../components/Screen';
import StatusBanner, { BannerState } from '../components/StatusBanner';
import { colors } from '../constants/colors';
import { useForm } from '../hooks/useForm';
import { customerRegister } from '../services/authService';
import * as V from '../utils/validators';

export default function CustomerSignup() {
  const router = useRouter();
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
    <Screen header={<AuthHeader title="Create account" subtitle="Join BudgetBite and start eating smart." />}>
      <StatusBanner banner={banner} />
      <CustomInput label="Full name" icon="person-outline" autoCapitalize="words" placeholder="Juan Dela Cruz"
        value={values.fullName} onChangeText={(t) => setValue('fullName', t)} onBlur={() => blur('fullName')} error={errors.fullName} />
      <CustomInput label="Email address" icon="mail-outline" keyboardType="email-address" placeholder="you@example.com"
        value={values.email} onChangeText={(t) => setValue('email', t)} onBlur={() => blur('email')} error={errors.email} />
      <CustomInput label="Phone number" icon="call-outline" keyboardType="phone-pad" placeholder="09123456789"
        value={values.phone} onChangeText={(t) => setValue('phone', t)} onBlur={() => blur('phone')} error={errors.phone} />
      <CustomInput label="Password" icon="lock-closed-outline" isPassword placeholder="8+ characters, upper & lower case, number"
        value={values.password} onChangeText={(t) => setValue('password', t)} onBlur={() => blur('password')} error={errors.password} />
      <CustomInput label="Confirm password" icon="shield-checkmark-outline" isPassword placeholder="Re-enter your password"
        value={values.confirm} onChangeText={(t) => setValue('confirm', t)} onBlur={() => blur('confirm')} error={errors.confirm} />

      <CustomCheckbox checked={values.terms} onChange={(v) => setValue('terms', v)} error={errors.terms}>
        <Text style={styles.terms}>
          I agree to the{' '}
          <Text style={styles.link} onPress={showTerms}>Terms and Conditions</Text>
        </Text>
      </CustomCheckbox>

      <View style={{ height: 6 }} />
      <CustomButton title="Create Account" icon="person-add-outline" onPress={onRegister} loading={loading} />

      <View style={styles.footer}>
        <Text style={styles.muted}>Already have an account? </Text>
        <TouchableOpacity onPress={() => router.replace('/customer-login')}>
          <Text style={styles.link}>Log in</Text>
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  terms: { color: colors.ink, fontSize: 14 },
  link: { color: colors.primaryDark, fontWeight: '700' },
  muted: { color: colors.muted },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 26 },
});
