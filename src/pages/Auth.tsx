import { Home, LockKeyhole, Mail, Shield, Search, Star } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import homingoLogo from '@/assets/homingo-logo.png';

const FEATURES = [
  { icon: Home, text: 'Find your perfect home' },
  { icon: Shield, text: 'Verified listings only' },
  { icon: Search, text: 'AI-powered search' },
  { icon: Star, text: 'All features free' },
];

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const getAuthCallbackUrl = () => {
  const hostname = window.location.hostname;
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
  const appUrl = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.replace(/\/$/, '');

  if (!isLocalhost && appUrl) {
    return `${appUrl}/auth/callback`;
  }

  return `${window.location.origin}/auth/callback`;
};

const Auth = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [mode, setMode] = useState<'sign-in' | 'sign-up'>(() => {
    const modeParam = searchParams.get('mode');
    if (modeParam === 'signup') return 'sign-up';
    if (modeParam === 'signin') return 'sign-in';
    return searchParams.get('ref') ? 'sign-up' : 'sign-in';
  });

  useEffect(() => {
    const modeParam = searchParams.get('mode');
    if (modeParam === 'signup' && mode !== 'sign-up') {
      setMode('sign-up');
      return;
    }
    if (modeParam === 'signin' && mode !== 'sign-in') {
      setMode('sign-in');
      return;
    }
    if (!loading && user) {
      navigate('/auth/callback', { replace: true });
    }
  }, [user, loading, navigate, searchParams, mode]);

  const handleGoogleAuth = async () => {
    setSubmitting(true);
    try {
      sessionStorage.setItem('google_oauth_started_at', String(Date.now()));
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getAuthCallbackUrl(),
        },
      });
      if (error) throw error;
    } catch (error: unknown) {
      sessionStorage.removeItem('google_oauth_started_at');
      toast({
        title: 'Google sign-in failed',
        description: getErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
      setSubmitting(false);
    }
  };

  const handlePasswordAuth = async () => {
    if (password.length < 6) {
      toast({ title: 'Password must have at least 6 characters', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        throw new Error('Enter a valid email address.');
      }

      if (mode === 'sign-up') {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: getAuthCallbackUrl() },
        });
        if (error) throw error;
        toast({ title: 'Account created', description: 'Check your email to confirm the account.' });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      }
    } catch (error: unknown) {
      toast({
        title: mode === 'sign-up' ? 'Sign-up failed' : 'Sign-in failed',
        description: getErrorMessage(error, 'Please check your details and try again.'),
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-screen flex flex-col lg:flex-row relative overflow-hidden bg-primary lg:bg-background">
      <div className="absolute inset-0 overflow-hidden pointer-events-none lg:hidden">
        {[...Array(18)].map((_, i) => (
          <div
            key={`mobile-particle-${i}`}
            className="absolute rounded-full bg-white/10"
            style={{
              width: `${Math.random() * 6 + 2}px`,
              height: `${Math.random() * 6 + 2}px`,
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animation: `float ${Math.random() * 6 + 4}s ease-in-out infinite`,
            }}
          />
        ))}
        <div className="absolute -top-16 -right-20 h-56 w-56 rounded-full bg-white/5 animate-pulse" />
        <div className="absolute bottom-16 -left-20 h-48 w-48 rounded-full bg-white/5 animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      {/* Left side - Branding */}
      <div className="auth-branding relative z-10 shrink-0 lg:w-1/2 bg-transparent lg:bg-primary px-4 py-3 sm:px-8 sm:py-4 lg:p-16 flex flex-col justify-center min-h-0 lg:min-h-screen overflow-hidden">
        <div className="absolute inset-0 overflow-hidden pointer-events-none hidden lg:block">
          {[...Array(20)].map((_, i) => (
            <div
              key={`particle-${i}`}
              className="absolute rounded-full bg-white/10"
              style={{
                width: `${Math.random() * 6 + 2}px`,
                height: `${Math.random() * 6 + 2}px`,
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                animation: `float ${Math.random() * 6 + 4}s ease-in-out infinite`,
                animationDelay: `${Math.random() * 5}s`,
              }}
            />
          ))}
          <div className="absolute top-10 right-10 w-64 h-64 rounded-full bg-white/5 animate-pulse" />
          <div className="absolute bottom-20 left-10 w-40 h-40 rounded-full bg-white/5 animate-pulse" style={{ animationDelay: '2s' }} />
          <div className="absolute top-1/2 right-1/4 w-20 h-20 rounded-full bg-white/10 animate-bounce" style={{ animationDelay: '1s' }} />
        </div>

        <div className="relative z-10 animate-fade-in">
          <div className="flex flex-col items-center text-center gap-2 mb-5 lg:flex-row lg:items-center lg:text-left lg:gap-3 lg:mb-8">
            <img src={homingoLogo} alt="Homingo" className="w-16 h-16 lg:w-24 lg:h-24 rounded-lg border border-white/20 shadow-md" />
            <div>
              <h1 className="text-3xl lg:text-4xl font-bold text-white tracking-tight">Homingo</h1>
              <p className="auth-brand-subtitle text-sm lg:text-base text-white/70">Find your dream home</p>
            </div>
          </div>

          <p className="auth-brand-copy w-full max-w-md text-center text-white/90 text-[15px] sm:text-base leading-relaxed mt-1 lg:text-left lg:text-xl lg:mt-0 lg:mb-8">
            Discover verified homes, connect directly with owners, and move in hassle-free.
          </p>

          <div className="auth-feature-grid grid grid-cols-2 gap-2 mt-4 lg:gap-3 lg:mt-0">
            {FEATURES.map((f, i) => (
              <div
                key={i}
                className="flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-xl px-2.5 py-2.5 sm:px-3 sm:py-2.5 lg:gap-2.5 lg:px-4 lg:py-3 border border-white/10 animate-fade-in"
                style={{ animationDelay: `${i * 150}ms` }}
              >
                <f.icon className="w-4 h-4 lg:w-5 lg:h-5 text-white/90 flex-shrink-0" />
                <span className="text-[13px] leading-tight sm:text-sm lg:text-sm text-white/90 font-medium">{f.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right side - Auth Form */}
      <div className="auth-form relative z-10 lg:w-1/2 flex min-h-0 flex-1 items-center justify-center px-4 py-2 sm:px-6 sm:py-3 lg:p-16 bg-transparent lg:bg-background">
        <div className="auth-form-card auth-card-flow w-full max-w-md rounded-lg bg-white p-4 text-foreground shadow-md sm:p-6 lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none">
          <div>
            <div className="auth-form-content space-y-2 sm:space-y-4 lg:space-y-6">
              <div className="auth-form-heading text-center space-y-0.5 lg:space-y-2">
                <h2 className="text-3xl sm:text-4xl font-bold text-foreground">
                  {mode === 'sign-in' ? 'Welcome Back' : 'Create Account'}
                </h2>
                <p className="text-base sm:text-lg text-muted-foreground">
                  {mode === 'sign-in'
                    ? 'Sign in to continue to Homingo'
                    : 'Join Homingo to find your perfect home'}
                </p>
              </div>

              <Button
                type="button"
                onClick={handleGoogleAuth}
                disabled={submitting}
                variant="outline"
                className="auth-form-google w-full h-11 lg:h-12 gap-3 bg-white text-base font-medium text-slate-900 rounded-xl border-2 hover:bg-muted/50 transition-all"
              >
                <svg className="w-6 h-6" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                {submitting ? 'Redirecting...' : 'Continue with Google'}
              </Button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-3 text-muted-foreground lg:bg-background">or use email</span>
                </div>
              </div>

              <div className="auth-form-fields space-y-2 sm:space-y-2.5 lg:space-y-3">
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    type="email"
                    placeholder="Email address"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="auth-form-input h-11 lg:h-12 rounded-xl bg-white pl-11 text-base text-foreground placeholder:text-muted-foreground"
                  />
                </div>
                <div className="relative">
                  <LockKeyhole className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    type="password"
                    placeholder="Password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="auth-form-input h-11 lg:h-12 rounded-xl bg-white pl-11 text-base text-foreground placeholder:text-muted-foreground"
                    onKeyDown={e => e.key === 'Enter' && handlePasswordAuth()}
                  />
                </div>
                <Button
                  onClick={handlePasswordAuth}
                  disabled={submitting}
                  className="auth-form-submit w-full h-11 lg:h-12 bg-primary text-white hover:bg-primary/90 font-semibold text-base rounded-xl"
                >
                  {submitting
                    ? (mode === 'sign-up' ? 'Creating account...' : 'Signing in...')
                    : (mode === 'sign-up' ? 'Create Account' : 'Sign In')}
                </Button>
              </div>

              <p className="text-center text-base text-muted-foreground">
                {mode === 'sign-in' ? "Don't have an account? " : 'Already have an account? '}
                <button
                  onClick={() => {
                    const nextMode = mode === 'sign-in' ? 'sign-up' : 'sign-in';
                    setMode(nextMode);
                    navigate(nextMode === 'sign-up' ? '/auth?mode=signup' : '/auth', { replace: true });
                  }}
                  className="text-primary hover:underline font-semibold"
                >
                  {mode === 'sign-in' ? 'Sign up' : 'Sign in'}
                </button>
              </p>

              <p className="auth-legal text-center text-[10px] lg:text-xs text-muted-foreground">
                By continuing, you agree to our{' '}
                <a href="/terms" className="text-primary hover:underline">Terms</a> &{' '}
                <a href="/privacy" className="text-primary hover:underline">Privacy Policy</a>
              </p>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .auth-screen { height: 100vh; }
        @media (max-width: 1023px) {
          .auth-screen { overflow-y: auto; }
          .auth-branding {
            flex: 0 0 auto;
            height: auto;
            max-height: none;
            min-height: 0;
            padding: 24px 20px 40px;
          }
          .auth-form {
            flex: 0 0 auto;
            min-height: 46vh;
            align-items: flex-start;
            margin-top: -22px;
            padding: 18px 20px 20px;
            border-radius: 30px 30px 0 0;
            background: hsl(var(--background));
          }
          .auth-form-card { background: hsl(var(--background)); color: hsl(var(--foreground)); }
        }
        @supports (height: 100dvh) {
          .auth-screen { height: 100dvh; }
        }
        @media (min-width: 1024px) {
          .auth-screen { height: auto; min-height: 100vh; }
        }
        @media (max-width: 1023px) and (max-height: 520px) {
          .auth-branding { padding-top: 12px; padding-bottom: 34px; }
          .auth-brand-copy, .auth-feature-grid { display: none; }
          .auth-form { padding-top: 16px; }
          .auth-form-content > :not([hidden]) ~ :not([hidden]) { margin-top: 8px; }
          .auth-form-heading p, .auth-legal { display: none; }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0) translateX(0); opacity: 0.4; }
          25% { transform: translateY(-20px) translateX(10px); opacity: 0.8; }
          50% { transform: translateY(-10px) translateX(-5px); opacity: 0.6; }
          75% { transform: translateY(-25px) translateX(15px); opacity: 0.9; }
        }
      `}</style>
    </div>
  );
};

export default Auth;
