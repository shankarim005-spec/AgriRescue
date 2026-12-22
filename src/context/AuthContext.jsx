import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { AuthContext } from './authContextDef';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState(null);
  const isSignUpInFlightRef = useRef(false);

  // Fetch public.profiles row corresponding to the authenticated user ID
  const fetchProfile = useCallback(async (userId) => {
    if (!userId || !isSupabaseConfigured) {
      setProfile(null);
      return null;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.warn('[AgriResQ Auth] Error fetching profile:', error.message);
        return null;
      }

      // If profile trigger is still executing immediately after signup, retry once
      if (!data) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        const retry = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        if (retry.data) {
          setProfile(retry.data);
          return retry.data;
        }
      }

      setProfile(data);
      return data;
    } catch (err) {
      console.error('[AgriResQ Auth] Unexpected error fetching profile:', err);
      return null;
    }
  }, []);

  // Initialize session and register auth state change listener
  useEffect(() => {
    let mounted = true;

    if (!isSupabaseConfigured) {
      return;
    }

    async function initAuth() {
      try {
        const { data: { session: initialSession }, error } = await supabase.auth.getSession();
        if (error) {
          console.warn('[AgriResQ Auth] Error reading session:', error.message);
        }

        if (mounted) {
          setSession(initialSession);
          setUser(initialSession?.user ?? null);
          if (initialSession?.user) {
            await fetchProfile(initialSession.user.id);
          }
        }
      } catch (err) {
        console.error('[AgriResQ Auth] Failed to initialize auth session:', err);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    initAuth();

    // Subscribe to auth state updates (sign in, sign out, token refresh)
    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, currentSession) => {
        if (!mounted) return;

        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          await fetchProfile(currentSession.user.id);
        } else {
          setProfile(null);
        }

        if (event === 'SIGNED_OUT') {
          setProfile(null);
          setAuthError(null);
        }
      }
    );

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, [fetchProfile]);

  /**
   * Sign Up with Email & Password
   * Supports Farmer and Equipment Owner accounts.
   * Passes profile fields into auth metadata which triggers public.handle_new_user().
   */
  const signUp = useCallback(async ({
    email,
    password,
    fullName,
    phone,
    location,
    role = 'farmer',
    villageOrTaluk = '',
  }) => {
    setAuthError(null);

    if (!isSupabaseConfigured) {
      const msg = 'Supabase credentials are not configured.';
      setAuthError(msg);
      return { success: false, error: msg };
    }

    // Input validation
    const cleanEmail = email ? email.trim() : '';
    const cleanName = fullName ? fullName.trim() : '';
    const cleanPhone = phone ? phone.trim() : '';
    const cleanLocation = location ? location.trim() : '';
    const cleanRole = role === 'equipment_owner' ? 'equipment_owner' : 'farmer';

    if (!cleanEmail || !password) {
      const msg = 'Email and password are required.';
      setAuthError(msg);
      return { success: false, error: msg };
    }

    if (password.length < 6) {
      const msg = 'Password must be at least 6 characters.';
      setAuthError(msg);
      return { success: false, error: msg };
    }

    if (cleanName.length < 2) {
      const msg = 'Full name must be at least 2 characters.';
      setAuthError(msg);
      return { success: false, error: msg };
    }

    if (cleanPhone.replace(/\D/g, '').length < 10) {
      const msg = 'Please enter a valid 10-digit phone number.';
      setAuthError(msg);
      return { success: false, error: msg };
    }

    if (!cleanLocation) {
      const msg = 'Location is required.';
      setAuthError(msg);
      return { success: false, error: msg };
    }

    if (isSignUpInFlightRef.current) {
      const msg = 'A signup request is already in progress. Please wait a moment.';
      return { success: false, error: msg };
    }

    isSignUpInFlightRef.current = true;

    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
            phone: cleanPhone,
            location: cleanLocation,
            village_or_taluk: villageOrTaluk ? villageOrTaluk.trim() : null,
            requested_role: cleanRole,
            role: cleanRole,
            // Notice: Database trigger public.handle_new_user() creates profile with
            // role = 'farmer' and is_verified = false to prevent self-escalation.
            // If requested_role is 'equipment_owner', owner_verification_status is set to 'pending'.
          },
        },
      });

      if (error) {
        console.warn('[AgriResQ Auth] Supabase signUp returned error:', {
          message: error.message,
          status: error.status,
          code: error.code,
        });

        let displayMsg = error.message;

        if (
          error.message.includes('User already registered') ||
          error.message.includes('already exists') ||
          error.status === 422
        ) {
          displayMsg = `${error.message}: An account with this email address already exists. Please log in instead.`;
        } else if (error.message.toLowerCase().includes('rate limit')) {
          displayMsg = `${error.message}: Supabase default email verification rate limit reached (3 emails/hour). If running in development, turn off 'Confirm email' in Supabase Dashboard (Authentication > Providers > Email) for instant registration, or configure a custom SMTP provider.`;
        } else if (error.message.includes('Failed to fetch') || error.status === 0) {
          displayMsg = `${error.message}: Network connection error reaching Supabase. Please check your internet connection and ensure browser privacy shields or ad-blockers are not blocking requests to paxmxxdbnmjgeedyytcq.supabase.co.`;
        }

        setAuthError(displayMsg);
        return { success: false, error: displayMsg, originalMessage: error.message };
      }

      // Check if email confirmation is required by Supabase auth configuration
      const needsEmailConfirmation = Boolean(
        data.user && !data.session && !data.user.confirmed_at
      );

      if (data.user) {
        setUser(data.user);
        setSession(data.session ?? null);
        if (data.session) {
          await fetchProfile(data.user.id);
        }
      }

      return {
        success: true,
        user: data.user,
        session: data.session,
        needsEmailConfirmation,
        requestedRole: cleanRole,
      };
    } catch (err) {
      let msg = err.message || 'An unexpected error occurred during sign up.';
      if (msg.includes('Failed to fetch')) {
        msg = `${msg}: Network connection error reaching Supabase. Please check your internet connection and ensure browser privacy shields or ad-blockers are not blocking requests to paxmxxdbnmjgeedyytcq.supabase.co.`;
      }
      setAuthError(msg);
      return { success: false, error: msg };
    } finally {
      isSignUpInFlightRef.current = false;
    }
  }, [fetchProfile]);

  /**
   * Sign In with Email & Password
   */
  const signIn = useCallback(async ({ email, password }) => {
    setAuthError(null);

    if (!isSupabaseConfigured) {
      const msg = 'Supabase credentials are not configured.';
      setAuthError(msg);
      return { success: false, error: msg };
    }

    const cleanEmail = email ? email.trim() : '';

    if (!cleanEmail || !password) {
      const msg = 'Please enter both your email address and password.';
      setAuthError(msg);
      return { success: false, error: msg };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        let friendlyMsg = error.message;
        if (error.message.includes('Invalid login credentials')) {
          friendlyMsg = 'Invalid email or password. Please verify your credentials and try again.';
        } else if (error.message.includes('Email not confirmed')) {
          friendlyMsg = 'Please verify your email address before signing in. Check your inbox for the confirmation link.';
        } else if (error.message.includes('Failed to fetch') || error.status === 0) {
          friendlyMsg = `${error.message}: Network connection error reaching Supabase. Please check your internet connection and ensure browser privacy shields or ad-blockers are not blocking requests to paxmxxdbnmjgeedyytcq.supabase.co.`;
        }
        setAuthError(friendlyMsg);
        return { success: false, error: friendlyMsg };
      }

      setUser(data.user);
      setSession(data.session);

      if (data.user) {
        await fetchProfile(data.user.id);
      }

      return { success: true, user: data.user, session: data.session };
    } catch (err) {
      let msg = err.message || 'An unexpected error occurred during sign in.';
      if (msg.includes('Failed to fetch')) {
        msg = `${msg}: Network connection error reaching Supabase. Please check your internet connection and ensure browser privacy shields or ad-blockers are not blocking requests to paxmxxdbnmjgeedyytcq.supabase.co.`;
      }
      setAuthError(msg);
      return { success: false, error: msg };
    }
  }, [fetchProfile]);

  /**
   * Sign Out
   */
  const signOut = useCallback(async () => {
    setAuthError(null);

    if (!isSupabaseConfigured) {
      setUser(null);
      setSession(null);
      setProfile(null);
      return { success: true };
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.warn('[AgriResQ Auth] Error signing out:', error.message);
      }
      setUser(null);
      setSession(null);
      setProfile(null);
      return { success: true };
    } catch (err) {
      console.error('[AgriResQ Auth] Sign out error:', err);
      setUser(null);
      setSession(null);
      setProfile(null);
      return { success: true };
    }
  }, []);

  /**
   * Safe Profile Update (Only allowed non-privileged fields)
   * Enforces that users cannot alter their role, is_verified, or verified_at.
   */
  const updateProfile = useCallback(async ({
    fullName,
    phone,
    location,
    villageOrTaluk,
    avatarUrl,
  }) => {
    if (!user || !isSupabaseConfigured) {
      return { success: false, error: 'User is not authenticated.' };
    }

    const updates = {
      updated_at: new Date().toISOString(),
    };

    if (fullName !== undefined) updates.full_name = fullName.trim();
    if (phone !== undefined) updates.phone = phone.trim();
    if (location !== undefined) updates.location = location.trim();
    if (villageOrTaluk !== undefined) updates.village_or_taluk = villageOrTaluk?.trim() || null;
    if (avatarUrl !== undefined) updates.avatar_url = avatarUrl?.trim() || null;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id)
        .select()
        .single();

      if (error) {
        return { success: false, error: error.message };
      }

      setProfile(data);
      return { success: true, profile: data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, [user]);

  /**
   * Request Equipment Owner Verification (For existing users or partner portal)
   */
  const requestOwnerVerification = useCallback(async (notes = '') => {
    if (!user || !isSupabaseConfigured) {
      return { success: false, error: 'User is not authenticated.' };
    }

    try {
      const { data, error } = await supabase.rpc('request_owner_verification', {
        p_notes: notes || 'Submitted application via owner verification workflow',
      });

      if (error) {
        return { success: false, error: error.message };
      }

      await fetchProfile(user.id);
      return { success: true, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, [user, fetchProfile]);

  const isPendingOwner =
    profile?.owner_verification_status === 'pending' ||
    (profile?.role !== 'admin' &&
      profile?.role !== 'equipment_owner' &&
      (user?.user_metadata?.requested_role === 'equipment_owner' ||
        user?.user_metadata?.role === 'equipment_owner') &&
      profile?.owner_verification_status !== 'rejected' &&
      profile?.owner_verification_status !== 'approved');
  const isVerifiedOwner = profile?.role === 'equipment_owner' && Boolean(profile?.is_verified);
  const isAdmin = profile?.role === 'admin';
  const ownerVerificationStatus =
    profile?.owner_verification_status ||
    (isPendingOwner ? 'pending' : 'none');

  /**
   * Approve Equipment Owner (Strictly Admin Only)
   */
  const approveOwnerVerification = useCallback(async (targetUserId, adminNotes = '') => {
    if (!user || profile?.role !== 'admin' || !isSupabaseConfigured) {
      return { success: false, error: 'Unauthorized: Platform administrator privileges required.' };
    }

    try {
      const { data, error } = await supabase.rpc('approve_equipment_owner', {
        p_user_id: targetUserId,
        p_admin_notes: adminNotes || null,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, [user, profile]);

  /**
   * Reject Equipment Owner (Strictly Admin Only)
   */
  const rejectOwnerVerification = useCallback(async (targetUserId, rejectionReason = '') => {
    if (!user || profile?.role !== 'admin' || !isSupabaseConfigured) {
      return { success: false, error: 'Unauthorized: Platform administrator privileges required.' };
    }

    try {
      const { data, error } = await supabase.rpc('reject_equipment_owner', {
        p_user_id: targetUserId,
        p_rejection_reason: rejectionReason || 'Equipment owner application was rejected by administration.',
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, [user, profile]);

  const value = {
    user,
    session,
    profile,
    loading,
    authError,
    isAuthenticated: Boolean(user),
    isConfigured: isSupabaseConfigured,
    isAdmin,
    isPendingOwner,
    isVerifiedOwner,
    ownerVerificationStatus,
    signUp,
    signIn,
    signOut,
    updateProfile,
    requestOwnerVerification,
    approveOwnerVerification,
    rejectOwnerVerification,
    refreshProfile: () => (user ? fetchProfile(user.id) : Promise.resolve(null)),
    clearAuthError: () => setAuthError(null),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
