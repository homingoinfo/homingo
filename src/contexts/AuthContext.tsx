import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  FunctionsFetchError,
  FunctionsHttpError,
  FunctionsRelayError,
  User,
  Session,
} from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

type AuthFlowError = Error & { code?: string };

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, name: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: AuthFlowError | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const createAuthError = (message: string, code: string): AuthFlowError =>
  Object.assign(new Error(message), { code });

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (event !== 'INITIAL_SESSION') {
          setLoading(false);
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, name: string) => {
    const { hostname, origin } = window.location;
    const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
    const callbackOrigin = isLocalhost ? origin : 'https://www.homingo.site';
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${callbackOrigin}/auth/callback`,
        data: { full_name: name, profile_setup_required: true },
      },
    });
    return { error };
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.functions.invoke<{
      ok: boolean;
      code?: string;
      message?: string;
      session?: Pick<Session, 'access_token' | 'refresh_token'>;
    }>('password-login', { body: { email, password } });

    if (error) {
      if (error instanceof FunctionsFetchError) {
        return {
          error: createAuthError(
            'Could not connect to the sign-in service. Check your connection and try again.',
            'network_error',
          ),
        };
      }

      if (error instanceof FunctionsRelayError || error instanceof FunctionsHttpError) {
        return {
          error: createAuthError(
            'The sign-in service is temporarily unavailable. Please try again.',
            'server_error',
          ),
        };
      }

      return {
        error: createAuthError(
          'Could not complete sign-in. Please try again.',
          'server_error',
        ),
      };
    }

    if (!data?.ok || !data.session?.access_token || !data.session.refresh_token) {
      const code = data?.code || 'auth_error';
      const message = code === 'email_not_confirmed'
        ? 'Please verify your email address using the link we sent before signing in.'
        : code === 'locked'
          ? data?.message || 'Too many sign-in attempts. Please wait and try again.'
          : code === 'invalid_credentials'
            ? 'Incorrect email or password. Please try again.'
            : 'Could not complete sign-in. Please try again.';
      return { error: createAuthError(message, code) };
    }

    const { error: sessionError } = await supabase.auth.setSession(data.session);
    return {
      error: sessionError
        ? createAuthError('Could not complete sign-in. Please try again.', 'session_error')
        : null,
    };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
