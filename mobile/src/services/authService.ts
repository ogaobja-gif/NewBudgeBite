
import { supabase } from '../../lib/supabase';
import * as Linking from 'expo-linking';

const emailRedirectTo = Linking.createURL('auth/callback');

export type AccountType = 'customer' | 'seller' | 'admin';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  username: string;
  accountType: AccountType;
  accountStatus: string;
}

export interface ApiResult {
  success: boolean;
  message: string;
  status?: string;
  user?: User;
  errors?: Record<string, string>;
}

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  username: string | null;
  account_type: AccountType;
  account_status: string;
};

let currentUser: User | null = null;

const fail = (message: string): ApiResult => ({
  success: false,
  message,
});

const toUser = (p: Profile): User => ({
  id: p.id,
  fullName: p.full_name ?? '',
  email: p.email ?? '',
  phone: p.phone ?? '',
  username: p.username ?? '',
  accountType: p.account_type,
  accountStatus: p.account_status ?? 'Active',
});

// --------------------------------------------------
// Account authorization

function isAccountAuthorized(user: User): boolean {
  const status = user.accountStatus.trim().toLowerCase();

  if (user.accountType === 'admin') {
    return status === 'approved';
  }

  if (
    user.accountType === 'customer' ||
    user.accountType === 'seller'
  ) {
    return status === 'active';
  }

  return false;
}

// --------------------------------------------------
// Get user profile

async function getProfile(userId: string): Promise<User | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, full_name, email, phone, username, account_type, account_status',
    )
    .eq('id', userId)
    .single();

  if (error || !data) {
    console.error('PROFILE ERROR:', error?.message);
    return null;
  }

  return toUser(data as Profile);
}

// --------------------------------------------------
// Customer registration

export async function customerRegister(p: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<ApiResult> {
  const { data, error } = await supabase.auth.signUp({
    email: p.email.trim().toLowerCase(),
    password: p.password,
    options: {
      emailRedirectTo,
      data: {
        full_name: p.fullName.trim(),
        phone: p.phone.trim(),
        requested_account_type: 'customer',
      },
    },
  });

  if (error) return fail(error.message);

  if (!data.user) {
    return fail('Unable to create your account. Please try again.');
  }

  return {
    success: true,
    message: data.session
      ? 'Your BudgetBite customer account has been created successfully.'
      : 'Registration successful! Please check your email to verify your account before logging in.',
  };
}

// --------------------------------------------------
// Admin registration

export async function adminRegister(p: {
  fullName: string;
  username: string;
  email: string;
  phone: string;
  password: string;
}): Promise<ApiResult> {
  const { data, error } = await supabase.auth.signUp({
    email: p.email.trim().toLowerCase(),
    password: p.password,
    options: {
      emailRedirectTo,
      data: {
        full_name: p.fullName.trim(),
        phone: p.phone.trim(),
        username: p.username.trim(),
        requested_account_type: 'admin',
      },
    },
  });

  if (error) return fail(error.message);

  if (!data.user) {
    return fail('Unable to submit your administrator registration.');
  }

  return {
    success: true,
    message:
      'Your administrator application has been submitted successfully. Please check your email if verification is required. Administrator access will be available only after approval.',
    status: 'Pending',
  };
}

// --------------------------------------------------
// Login

async function login(
  email: string,
  password: string,
  expected: 'customer' | 'admin',
): Promise<ApiResult> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    console.error('SUPABASE LOGIN ERROR:', error.message);
    return fail(error.message);
  }

  if (!data.user) {
    return fail('Unable to sign in. Please try again.');
  }

  const profile = await getProfile(data.user.id);

  if (!profile) {
    await supabase.auth.signOut();

    return fail(
      'Your account profile could not be found. Please contact support.',
    );
  }

  if (profile.accountType !== expected) {
    await supabase.auth.signOut();

    return fail(
      expected === 'admin'
        ? 'This account does not have administrator access. If you submitted an admin application, please wait for approval.'
        : 'This is not a customer account. Please use the appropriate login.',
    );
  }

  // Check account authorization
  if (!isAccountAuthorized(profile)) {
    await supabase.auth.signOut();

    return {
      success: false,
      status: profile.accountStatus,
      message:
        profile.accountType === 'admin'
          ? 'Your administrator application is still pending or has not been approved.'
          : 'Your account is not active. Please contact support.',
    };
  }

  currentUser = profile;

  return {
    success: true,
    message: 'Login successful! Welcome to BudgetBite.',
    user: profile,
  };
}

// --------------------------------------------------
// Customer login

export const customerLogin = (
  email: string,
  password: string,
  remember: boolean,
) => login(email, password, 'customer');

// --------------------------------------------------
// Admin login

export const adminLogin = (
  identifier: string,
  password: string,
) => {
  if (!identifier.includes('@')) {
    return Promise.resolve(
      fail('Please enter your registered admin email address.'),
    );
  }

  return login(identifier, password, 'admin');
};

// --------------------------------------------------
// Password recovery

export async function forgotPassword(
  email: string,
): Promise<ApiResult> {
  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
  );

  if (error) return fail(error.message);

  return {
    success: true,
    message: 'Password reset email sent. Check your inbox for the recovery code.',
  };
}

// --------------------------------------------------
// Reset password

export async function resetPassword(
  email: string,
  code: string,
  password: string,
): Promise<ApiResult> {
  const { error: verifyError } = await supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: code.trim(),
    type: 'recovery',
  });

  if (verifyError) return fail(verifyError.message);

  const { error: updateError } = await supabase.auth.updateUser({
    password,
  });

  if (updateError) return fail(updateError.message);

  return {
    success: true,
    message: 'Your password has been updated successfully. You can now log in.',
  };
}

// --------------------------------------------------
// Session

export const getCurrentUser = () => currentUser;

export async function restoreSession(): Promise<User | null> {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session?.user) {
    currentUser = null;
    return null;
  }

  const profile = await getProfile(session.user.id);

  if (!profile || !isAccountAuthorized(profile)) {
    await supabase.auth.signOut();
    currentUser = null;
    return null;
  }

  currentUser = profile;

  return profile;
}

// --------------------------------------------------
// Logout

export async function logout(): Promise<void> {
  await supabase.auth.signOut();
  currentUser = null;
}
