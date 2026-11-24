
import React, { useState } from 'react';
import { Keyboard, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AuthHeader from '../components/AuthHeader';
import CustomButton from '../components/CustomButton';
import CustomInput from '../components/CustomInput';
import Screen from '../components/Screen';
import StatusBanner, { BannerState } from '../components/StatusBanner';
import { colors } from '../constants/colors';
import { useForm } from '../hooks/useForm';
import { adminRegister } from '../services/authService';
import * as V from '../utils/validators';

export default function AdminSignup() {
  const router = useRouter();

  const { values, errors, setValue, blur, submit, setErrors } = useForm(
    {
      fullName: '',
      username: '',
      email: '',
      phone: '',
      password: '',
      confirm: '',
    },
    (v) =>
      V.compact({
        fullName: V.fullName(v.fullName),
        username: V.username(v.username),
        email: V.email(v.email),
        phone: V.phone(v.phone),
        password: V.password(v.password),
        confirm: V.confirm(v.confirm, v.password),
      }),
  );

  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<BannerState>(null);

  const onRegister = async () => {
    Keyboard.dismiss();
    setBanner(null);

    if (!submit()) return;

    setLoading(true);

    try {
      const res = await adminRegister(values);

      if (res.success) {
        setBanner({
          type: 'success',
          message: res.message,
        });

        setTimeout(() => {
          router.replace({
            pathname: '/admin-login',
            params: { registered: '1' },
          });
        }, 1200);

        return;
      }

      if (res.errors) {
        setErrors((p) => ({ ...p, ...res.errors }));
      }

      setBanner({
        type: 'error',
        message: res.message,
      });
    } catch {
      setBanner({
        type: 'error',
        message: 'Registration failed. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  const field = (k: keyof typeof values) => ({
    value: values[k],
    onChangeText: (t: string) => setValue(k, t),
    onBlur: () => blur(k),
    error: errors[k],
  });

  return (
    <Screen
      header={
        <AuthHeader
          variant="admin"
          title="Admin Registration"
          subtitle="Submit your details for administrator approval."
        />
      }
    >
      <View style={styles.notice}>
        <Ionicons name="shield-checkmark" size={18} color={colors.adminDark} />
        <Text style={styles.noticeText}>
          Admin accounts require approval before administrator access is granted.
        </Text>
      </View>

      <StatusBanner banner={banner} />

      <CustomInput label="Full name" icon="person-outline" autoCapitalize="words" {...field('fullName')} />
      <CustomInput label="Admin username" icon="at-outline" {...field('username')} />
      <CustomInput label="Email address" icon="mail-outline" keyboardType="email-address" {...field('email')} />
      <CustomInput label="Phone number" icon="call-outline" keyboardType="phone-pad" {...field('phone')} />
      <CustomInput label="Password" icon="lock-closed-outline" isPassword {...field('password')} />
      <CustomInput label="Confirm password" icon="shield-checkmark-outline" isPassword {...field('confirm')} />

      <View style={{ height: 6 }} />

      <CustomButton
        title="Submit Admin Registration"
        icon="shield-checkmark-outline"
        variant="dark"
        onPress={onRegister}
        loading={loading}
      />

      <View style={styles.footer}>
        <Text style={styles.muted}>Already an administrator? </Text>
        <TouchableOpacity onPress={() => router.replace('/admin-login')}>
          <Text style={styles.link}>Log in</Text>
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    padding: 12,
    borderRadius: 14,
    marginBottom: 18,
  },
  noticeText: {
    flex: 1,
    color: colors.adminDark,
    fontSize: 12.5,
    lineHeight: 17,
  },
  link: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  muted: {
    color: colors.muted,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 26,
  },
});
