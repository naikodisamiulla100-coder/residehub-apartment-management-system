import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [residentRecord, setResidentRecord] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUserProfile = useCallback(async (user) => {
    if (!supabase || !user) {
      setProfile(null);
      setResidentRecord(null);
      return;
    }

    const { data: prof, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Error loading profile:', error.message);
      setProfile(null);
      return;
    }

    const resolvedProfile = prof || {
      id: user.id,
      full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
      email: user.email,
      role: 'resident',
      status: 'active'
    };
    setProfile(resolvedProfile);

    if (resolvedProfile.role === 'resident') {
      const { data: resData } = await supabase
        .from('residents')
        .select('*, apartment:apartments(*)')
        .eq('profile_id', user.id)
        .maybeSingle();
      setResidentRecord(resData || null);
    } else {
      setResidentRecord(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user) {
      await loadUserProfile(session.user);
    }
  }, [session, loadUserProfile]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        await loadUserProfile(data.session.user);
      }
      setLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);
      if (newSession?.user) {
        await loadUserProfile(newSession.user);
      } else {
        setProfile(null);
        setResidentRecord(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const signIn = async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured. Check your .env file.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });
    if (error) throw new Error(error.message);
    if (data.user) {
      await loadUserProfile(data.user);
    }
    return data;
  };

  const signUp = async ({ fullName, email, phone, password }) => {
    if (!supabase) throw new Error('Supabase is not configured. Check your .env file.');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          phone: phone?.trim() || ''
        }
      }
    });
    if (error) throw new Error(error.message);
    return data;
  };

  const resetPassword = async (email) => {
    if (!supabase) throw new Error('Supabase is not configured. Check your .env file.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`
    });
    if (error) throw new Error(error.message);
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setResidentRecord(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        residentRecord,
        loading,
        isConfigured: isSupabaseConfigured,
        signIn,
        signUp,
        resetPassword,
        signOut,
        refreshProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
