
import React, { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { forgotPassword, resetPassword } from '../services/authService';
import * as V from '../utils/validators';
import CustomButton from './CustomButton';
import CustomInput from './CustomInput';
import StatusBanner, { BannerState } from './StatusBanner';

interface Props {
  visible: boolean;
  initialEmail?: string;
  onClose: (successMessage?: string) => void;
}

export default function ForgotPasswordModal({
  visible,
  initialEmail = '',
  onClose,
}: Props) {
  const [step, setStep] = useState<0 | 1>(0);
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [banner, setBanner] = useState<BannerState>(null);
  const [loading, setLoading] = useState(false);

  const close = (msg?: string) => {
    setStep(0);
    setCode('');
    setPw('');
    setConfirmPw('');
    setErrors({});
    setBanner(null);
    onClose(msg);
  };

  const sendCode = async () => {
    Keyboard.dismiss();

    const error = V.email(email);
    setErrors({ email: error });

    if (error) return;

    setLoading(true);

    try {
      const res = await forgotPassword(email);
      if (!res.success) {
        setBanner({ type: 'error', message: res.message });
        return;
      }

      setStep(1);
      setBanner({ type: 'success', message: res.message });
    } catch {
      setBanner({
        type: 'error',
        message: 'Unable to send the password reset email. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  const reset = async () => {
    Keyboard.dismiss();

    const validationErrors = {
      code: V.required(code, 'Reset code'),
      pw: V.password(pw),
      confirm: V.confirm(confirmPw, pw),
    };

    setErrors(validationErrors);

    if (
      validationErrors.code ||
      validationErrors.pw ||
      validationErrors.confirm
    ) {
      return;
    }

    setLoading(true);

    try {
      const res = await resetPassword(email, code, pw);

      if (res.success) {
        close(res.message);
      } else {
        setBanner({ type: 'error', message: res.message });
      }
    } catch {
      setBanner({
        type: 'error',
        message: 'Unable to reset your password. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => close()}
    >
      <Pressable style={styles.backdrop} onPress={() => close()} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetWrap}
        pointerEvents="box-none"
      >
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.titleRow}>
            <Text style={styles.title}>
              {step === 0 ? 'Forgot password?' : 'Reset password'}
            </Text>

            <TouchableOpacity
              onPress={() => close()}
              hitSlop={10}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={24} color={colors.muted} />
            </TouchableOpacity>
          </View>

          <Text style={styles.sub}>
            {step === 0
              ? "Enter your registered email and we'll send you a password reset email."
              : 'Enter your reset code and choose a new password.'}
          </Text>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <StatusBanner banner={banner} />

            {step === 0 ? (
              <>
                <CustomInput
                  label="Email address"
                  icon="mail-outline"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                  error={errors.email}
                  placeholder="you@example.com"
                />

                <CustomButton
                  title="Send Reset Email"
                  onPress={sendCode}
                  loading={loading}
                />
              </>
            ) : (
              <>
                <CustomInput
                  label="Reset code"
                  icon="keypad-outline"
                  autoCapitalize="characters"
                  value={code}
                  onChangeText={setCode}
                  error={errors.code}
                />

                <CustomInput
                  label="New password"
                  icon="lock-closed-outline"
                  isPassword
                  value={pw}
                  onChangeText={setPw}
                  error={errors.pw}
                />

                <CustomInput
                  label="Confirm new password"
                  icon="lock-closed-outline"
                  isPassword
                  value={confirmPw}
                  onChangeText={setConfirmPw}
                  error={errors.confirm}
                />

                <CustomButton
                  title="Reset Password"
                  onPress={reset}
                  loading={loading}
                />

                <TouchableOpacity
                  onPress={() => {
                    setStep(0);
                    setBanner(null);
                  }}
                  style={{ alignSelf: 'center', marginTop: 14 }}
                >
                  <Text style={styles.link}>Use a different email</Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(43,27,18,0.5)',
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '88%',
    backgroundColor: colors.cream,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: 30,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.ink,
  },
  sub: {
    color: colors.muted,
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 20,
  },
  link: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
});
