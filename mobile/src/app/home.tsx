import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import AuthHeader from '../components/AuthHeader';
import CustomButton from '../components/CustomButton';
import Screen from '../components/Screen';
import { colors } from '../constants/colors';
import { getCurrentUser, logout } from '../services/authService';

/** Temporary landing page after login. This is NOT a dashboard; replace it per role later. */
export default function Home() {
  const router = useRouter();
  const user = getCurrentUser();
  if (!user) return <Redirect href="/" />;
  const admin = user.accountType === 'admin';

  return (
    <Screen header={<AuthHeader variant={admin ? 'admin' : 'customer'} showBack={false} title={`Hi, ${user.fullName.split(' ')[0]}!`} subtitle={`Signed in as ${admin ? 'Administrator' : 'Customer'}`} />}>
      <Text style={styles.text}>{user.email}</Text>
      <Text style={styles.big}>Your dashboard is coming soon.</Text>
      <View style={{ height: 24 }} />
      <CustomButton title="Log Out" icon="log-out-outline" variant={admin ? 'dark' : 'primary'} onPress={async () => { await logout(); router.replace('/'); }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { color: colors.muted, textAlign: 'center', marginTop: 10 },
  big: { color: colors.ink, textAlign: 'center', fontSize: 17, fontWeight: '700', marginTop: 12 },
});
