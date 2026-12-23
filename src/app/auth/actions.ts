'use server';

import { redirect } from 'next/navigation';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { formatAuthError, SERVICE_UNAVAILABLE_MESSAGE } from '@/lib/errors';
import { safeDestination } from '@/lib/utils';
import { getSiteUrl } from '@/lib/env';

export type AuthActionResult = { error?: string; success?: string };

const roles = ['Web development', 'Mobile development', 'Backend development', 'Blockchain', 'Data & AI', 'DevOps', 'Other'];
const levels = ['Beginner', 'Junior', 'Intermediate', 'Senior'];
const genders = ['Female', 'Male', 'Prefer not to say'];

function getText(data: FormData, key: string) {
  const value = data.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function authError(error: unknown, fallback: string) {
  return formatAuthError(error, fallback);
}

function configurationError(): AuthActionResult | null {
  return isSupabaseConfigured() ? null : { error: 'Accounts are temporarily unavailable. Please try again later.' };
}

export async function signInAction(_previousState: AuthActionResult, formData: FormData): Promise<AuthActionResult> {
  const missing = configurationError();
  if (missing) return missing;
  const email = getText(formData, 'email').toLowerCase();
  const password = getText(formData, 'password');
  const next = safeDestination(formData.get('next') as string | null);
  if (!email || !password) return { error: 'Enter your email and password.' };

  let signInError: unknown = null;
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    signInError = error;
  } catch (cause) {
    return { error: authError(cause, SERVICE_UNAVAILABLE_MESSAGE) };
  }
  if (signInError) return { error: authError(signInError, 'We could not sign you in. Please try again.') };
  redirect(next);
}

export async function signUpAction(_previousState: AuthActionResult, formData: FormData): Promise<AuthActionResult> {
  const missing = configurationError();
  if (missing) return missing;

  const fullName = getText(formData, 'fullName');
  const email = getText(formData, 'email').toLowerCase();
  const password = getText(formData, 'password');
  const confirmPassword = getText(formData, 'confirmPassword');
  const role = getText(formData, 'role');
  const level = getText(formData, 'level');
  const gender = getText(formData, 'gender');
  const next = safeDestination(formData.get('next') as string | null);

  if (fullName.length < 2 || fullName.length > 80) return { error: 'Enter a name between 2 and 80 characters.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Enter a valid email address.' };
  if (password.length < 8) return { error: 'Use at least 8 characters for your password.' };
  if (password !== confirmPassword) return { error: 'The passwords do not match.' };
  if (!roles.includes(role) || !levels.includes(level) || (gender && !genders.includes(gender))) {
    return { error: 'Choose a valid role and experience level.' };
  }

  let shouldRedirect = false;
  try {
    const supabase = await createSupabaseServerClient();
    const siteUrl = getSiteUrl();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent(next)}`,
        data: { full_name: fullName, developer_role: role, experience_level: level, gender: gender || null },
      },
    });

    if (error) return { error: authError(error, 'We could not create your account. Please try again.') };

    // Detect Supabase anti-enumeration empty identities for existing accounts
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return { error: 'An account may already exist for this email. Try signing in or resetting your password.' };
    }

    if (data.session) {
      shouldRedirect = true;
    } else {
      // Attempt immediate sign-in if confirmations are disabled or auto-confirmed
      const signInRes = await supabase.auth.signInWithPassword({ email, password });
      if (signInRes.data?.session) {
        shouldRedirect = true;
      }
    }
  } catch (cause) {
    return { error: authError(cause, SERVICE_UNAVAILABLE_MESSAGE) };
  }

  if (shouldRedirect) redirect(next);

  return { success: 'Check your inbox for a confirmation link. Confirm your email to finish creating your account.' };
}

export async function requestPasswordResetAction(_previousState: AuthActionResult, formData: FormData): Promise<AuthActionResult> {
  const missing = configurationError();
  if (missing) return missing;
  const email = getText(formData, 'email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Enter a valid email address.' };

  try {
    const supabase = await createSupabaseServerClient();
    const siteUrl = getSiteUrl();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
    });
    if (error) return { error: authError(error, 'We could not send the reset email. Please try again.') };
  } catch (cause) {
    return { error: authError(cause, SERVICE_UNAVAILABLE_MESSAGE) };
  }
  return { success: 'If an account exists for that email, a password reset link is on its way.' };
}

export async function resendConfirmationAction(_previousState: AuthActionResult, formData: FormData): Promise<AuthActionResult> {
  const missing = configurationError();
  if (missing) return missing;
  const email = getText(formData, 'email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Enter a valid email address.' };

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${getSiteUrl()}/auth/callback?next=/challenges` },
    });
    if (error) return { error: authError(error, 'We could not send the confirmation email. Please try again.') };
  } catch (cause) {
    return { error: authError(cause, SERVICE_UNAVAILABLE_MESSAGE) };
  }
  return { success: 'If this email still needs confirming, a new link is on its way. If it is already confirmed, no email is sent and you can sign in.' };
}

export async function updatePasswordAction(_previousState: AuthActionResult, formData: FormData): Promise<AuthActionResult> {
  const missing = configurationError();
  if (missing) return missing;
  const password = getText(formData, 'password');
  const confirmPassword = getText(formData, 'confirmPassword');
  if (password.length < 8) return { error: 'Use at least 8 characters for your password.' };
  if (password !== confirmPassword) return { error: 'The passwords do not match.' };

  let updateError: unknown = null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: 'This reset link is missing or expired. Request another one.' };
    const { error } = await supabase.auth.updateUser({ password });
    updateError = error;
  } catch (cause) {
    return { error: authError(cause, SERVICE_UNAVAILABLE_MESSAGE) };
  }
  if (updateError) return { error: authError(updateError, 'We could not update your password. Request a fresh reset link and try again.') };
  redirect('/challenges');
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } catch {
      // Redirect home even if the auth service is temporarily unreachable.
    }
  }
  redirect('/');
}
