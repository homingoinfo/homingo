import { Home, LockKeyhole, Mail, Search, ShieldCheck, Star, Eye, EyeOff } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import homingoLogo from '@/assets/homingo-logo.png';

const EMAIL_SIGNUP_EMAIL_KEY = 'homingo_email_signup_email';
const EMAIL_SIGNUP_STARTED_AT_KEY = 'homingo_email_signup_started_at';
const SIGNUP_PREFILL_EMAIL_KEY = 'homingo_signup_prefill_email';
const FEATURES = [
  { icon: Home, text: 'Find your perfect home' },
  { icon: ShieldCheck, text: 'Verified listings only' },
  { icon: Search, text: 'AI-powered search' },
  { icon: Star, text: 'All features free' },
];

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const getAuthCallbackUrl = () => {
  const { hostname, origin } = window.location;
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
  const callbackOrigin = isLocalhost ? origin : 'https://www.homingo.site';
  return `${callbackOrigin}/auth/callback`;
};

const Auth = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading, signIn } = useAuth();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [resendingConfirmation, setResendingConfirmation] = useState(false);
  const [showResendConfirmation, setShowResendConfirmation] = useState(false);
  const [showSignUpHint, setShowSignUpHint] = useState(false);
  const [email, setEmail] = useState(() => sessionStorage.getItem(SIGNUP_PREFILL_EMAIL_KEY) || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [mode, setMode] = useState<'sign-in' | 'sign-up'>(() => {
    const modeParam = searchParams.get('mode');
    if (modeParam === 'signup') return 'sign-up';
    if (modeParam === 'signin') return 'sign-in';
    return searchParams.get('ref') ? 'sign-up' : 'sign-in';
  });

  const showAuthToast = (options: Parameters<typeof toast>[0]) => toast({
    ...options,
    variant: 'default',
    className: 'border-[#1f5a41] bg-[#1f5a41] text-white [&_[toast-close]]:text-white',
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
    if (!loading && user) navigate('/auth/callback', { replace: true });
  }, [user, loading, navigate, searchParams, mode]);

  const openSignUp = () => {
    const normalizedEmail = email.trim().toLowerCase();
    sessionStorage.setItem(SIGNUP_PREFILL_EMAIL_KEY, normalizedEmail);
    setEmail(normalizedEmail);
    setPassword('');
    setShowResendConfirmation(false);
    setShowSignUpHint(false);
    setMode('sign-up');
    navigate('/auth?mode=signup', { replace: true });
  };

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
      showAuthToast({
        title: 'Google sign-in failed',
        description: getErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
      setSubmitting(false);
    }
  };

  const handlePasswordAuth = async () => {
    setShowResendConfirmation(false);
    setShowSignUpHint(false);

    if (password.length < 6) {
      showAuthToast({ title: 'Password must have at least 6 characters', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        throw new Error('Enter a valid email address.');
      }

      if (mode === 'sign-up') {
        const normalizedEmail = email.trim().toLowerCase();
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            emailRedirectTo: getAuthCallbackUrl(),
            data: { profile_setup_required: true },
          },
        });
        if (error) throw error;

        localStorage.setItem(EMAIL_SIGNUP_EMAIL_KEY, normalizedEmail);
        localStorage.setItem(EMAIL_SIGNUP_STARTED_AT_KEY, String(Date.now()));
        sessionStorage.removeItem(SIGNUP_PREFILL_EMAIL_KEY);
        if (data.session) {
          navigate('/choose-role', { replace: true });
          return;
        }
        showAuthToast({
          title: 'Check your email',
          description: "If this email can be registered, we'll send a confirmation link.",
        });
      } else {
        const { error } = await signIn(email.trim(), password);
        if (error) throw error;
      }
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error, 'Please check your details and try again.');
      const errorCode = typeof error === 'object' && error !== null &&
        'code' in error && typeof error.code === 'string'
        ? error.code
        : '';
      const isInvalidCredentials = mode === 'sign-in' &&
        (errorCode === 'invalid_credentials' ||
          /incorrect email or password|invalid login credentials/i.test(errorMessage.trim()));

      if (isInvalidCredentials) {
        setShowSignUpHint(true);
        return;
      }

      if (mode === 'sign-in' && errorCode === 'network_error') {
        setShowSignUpHint(true);
        return;
      }

      if (mode === 'sign-in' && errorCode === 'email_not_confirmed') {
        setShowResendConfirmation(true);
        showAuthToast({
          title: 'Verify your email',
          description: 'Please use the confirmation link we sent to your email before signing in.',
        });
        return;
      }

      showAuthToast({
        title: errorCode === 'network_error'
          ? 'Connection problem'
          : errorCode === 'locked'
            ? 'Sign-in temporarily locked'
            : mode === 'sign-up'
              ? 'Sign-up failed'
              : 'Sign-in unavailable',
        description: errorMessage,
        variant: errorCode === 'network_error' || errorCode === 'server_error'
          ? 'destructive'
          : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendConfirmation = async () => {
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      showAuthToast({ title: 'Enter a valid email address.', variant: 'destructive' });
      return;
    }

    setResendingConfirmation(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: normalizedEmail,
        options: { emailRedirectTo: getAuthCallbackUrl() },
      });
      if (error) throw error;

      showAuthToast({
        title: 'Confirmation email sent',
        description: 'Check your inbox and spam folder.',
      });
    } catch (error: unknown) {
      showAuthToast({
        title: 'Could not resend confirmation email',
        description: getErrorMessage(error, 'Please try again.'),
        variant: 'destructive',
      });
    } finally {
      setResendingConfirmation(false);
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="grid min-h-screen lg:grid-cols-[1fr_1fr]">
        <aside className="relative isolate flex min-h-0 flex-col justify-center overflow-hidden bg-primary px-4 py-5 text-primary-foreground [@media(max-height:700px)]:py-3 sm:px-8 sm:py-6 lg:min-h-screen lg:px-[8.5%] lg:py-12">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <span className="absolute -right-8 top-[5%] h-60 w-60 rounded-full bg-white/5" />
            <span className="absolute right-[25%] top-[48%] h-16 w-16 rounded-full bg-white/10" />
            <span className="absolute -left-8 bottom-[9%] h-36 w-36 rounded-full bg-white/5" />
            <span className="absolute left-[50%] top-[6%] h-1 w-1 rounded-full bg-white/15" />
            <span className="absolute right-[12%] top-[14%] h-1.5 w-1.5 rounded-full bg-white/15" />
            <span className="absolute left-[37%] top-[44%] h-1 w-1 rounded-full bg-white/15" />
            <span className="absolute bottom-[14%] left-[17%] h-1.5 w-1.5 rounded-full bg-white/15" />
          </div>

          <div className="relative z-10 mx-auto w-full max-w-[590px]">
            <button
              type="button"
              className="flex w-fit items-center gap-3 text-left"
              onClick={() => navigate('/')}
              aria-label="Go to Homingo home"
            >
              <img src={homingoLogo} alt="" className="h-12 w-12 rounded-lg object-cover sm:h-16 sm:w-16 lg:h-[88px] lg:w-[88px]" />
              <span>
                <span className="block text-xl font-bold tracking-tight sm:text-2xl lg:text-3xl">Homingo</span>
                <span className="mt-0.5 block text-xs text-primary-foreground/75 sm:text-sm">Find your dream home</span>
              </span>
            </button>

            <p className="mt-3 max-w-[560px] text-sm leading-5 text-primary-foreground/90 [@media(max-height:700px)]:mt-2 sm:mt-4 sm:text-base sm:leading-6 lg:mt-7 lg:text-lg lg:leading-7">
              Discover verified homes, connect directly with owners, and move in hassle-free.
            </p>

            <ul className="mt-3 grid grid-cols-2 gap-1.5 [@media(max-height:700px)]:mt-2 sm:mt-4 sm:gap-2.5 lg:mt-6">
              {FEATURES.map((feature) => (
                <li key={feature.text} className="flex min-h-9 items-center gap-1.5 rounded-lg border border-primary-foreground/10 bg-white/10 px-2 py-1.5 text-[11px] font-medium leading-tight [@media(max-height:700px)]:min-h-8 [@media(max-height:700px)]:py-1 sm:min-h-10 sm:gap-2 sm:px-3 sm:py-2 sm:text-sm lg:min-h-11 lg:gap-2.5 lg:rounded-xl lg:px-3.5 lg:py-2.5">
                  <feature.icon className="h-3.5 w-3.5 shrink-0 text-primary-foreground/90 sm:h-4 sm:w-4" aria-hidden="true" />
                  {feature.text}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <section className="flex min-h-0 items-center justify-center bg-background px-4 py-5 [@media(max-height:700px)]:py-3 sm:px-8 sm:py-8 lg:min-h-screen lg:px-16 lg:py-10">
          <div className="w-full max-w-[26rem]">
            <div className="mb-4 text-center [@media(max-height:700px)]:mb-3 sm:mb-6">
              <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {mode === 'sign-in' ? 'Welcome Back' : 'Create Your Account'}
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground sm:mt-2 sm:text-sm sm:leading-6">
                {mode === 'sign-in'
                  ? 'Sign in to continue to Homingo.'
                  : 'Join Homingo to explore properties and neighborhoods.'}
              </p>
            </div>

            <div className="space-y-3 [@media(max-height:700px)]:space-y-2 sm:space-y-5">
              <Button
                type="button"
                onClick={handleGoogleAuth}
                disabled={submitting}
                variant="outline"
                className="h-10 w-full gap-3 bg-card text-sm font-semibold text-foreground [@media(max-height:700px)]:h-9 sm:h-11"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                {submitting ? 'Redirecting...' : 'Continue with Google'}
              </Button>

              <div className="flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-border" />
                <span className="text-[10px] text-muted-foreground sm:text-xs">OR EMAIL</span>
                <span className="h-px flex-1 bg-border" />
              </div>

              <div className="space-y-3 [@media(max-height:700px)]:space-y-2 sm:space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="auth-email">Email address</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setShowResendConfirmation(false);
                        setShowSignUpHint(false);
                        if (mode === 'sign-up') {
                          sessionStorage.setItem(SIGNUP_PREFILL_EMAIL_KEY, event.target.value);
                        }
                      }}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="auth-password">Password</Label>
                  <div className="relative">
                    <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      onFocus={() => setShowSignUpHint(false)}
                      className="pl-10"
                      onKeyDown={(event) => event.key === 'Enter' && handlePasswordAuth()}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                    >
                      {showPassword
                        ? <EyeOff className="h-4 w-4" aria-hidden="true" />
                        : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                </div>
                <Button onClick={handlePasswordAuth} disabled={submitting} className="h-10 w-full [@media(max-height:700px)]:h-9 sm:h-11">
                  {submitting
                    ? (mode === 'sign-up' ? 'Creating account...' : 'Signing in...')
                    : (mode === 'sign-up' ? 'Continue' : 'Sign in')}
                </Button>
                {showSignUpHint && mode === 'sign-in' && (
                  <div className="rounded-lg border border-[#1f5a41] bg-[#1f5a41] p-3 text-center text-white">
                    <p className="text-sm font-semibold">Don't have an account?</p>
                    <p className="mt-1 text-xs text-white/90">
                      Please sign up, then switch back to Sign In.
                    </p>
                    <button
                      type="button"
                      onClick={openSignUp}
                      className="mt-2 text-sm font-bold text-white underline hover:text-white/90"
                    >
                      Switch to Sign Up
                    </button>
                  </div>
                )}
                {showResendConfirmation && mode === 'sign-in' && (
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={resendingConfirmation}
                    className="w-full text-center text-sm font-semibold text-primary hover:underline disabled:opacity-50"
                  >
                    {resendingConfirmation ? 'Sending confirmation email...' : 'Resend confirmation email'}
                  </button>
                )}
              </div>

              <p className="text-center text-xs text-muted-foreground sm:text-sm">
                {mode === 'sign-in' ? "Don't have an account? " : 'Already have an account? '}
                <button
                  type="button"
                  onClick={() => {
                    const nextMode = mode === 'sign-in' ? 'sign-up' : 'sign-in';
                    if (nextMode === 'sign-up') {
                      sessionStorage.setItem(SIGNUP_PREFILL_EMAIL_KEY, email.trim().toLowerCase());
                    } else {
                      sessionStorage.removeItem(SIGNUP_PREFILL_EMAIL_KEY);
                    }
                    setMode(nextMode);
                    setShowResendConfirmation(false);
                    setShowSignUpHint(false);
                    navigate(nextMode === 'sign-up' ? '/auth?mode=signup' : '/auth', { replace: true });
                  }}
                  className="font-semibold text-primary hover:underline"
                >
                  {mode === 'sign-in' ? 'Sign Up' : 'Sign In'}
                </button>
              </p>

              <p className="text-center text-[10px] leading-4 text-muted-foreground sm:text-xs sm:leading-5">
                By continuing, you agree to our{' '}
                <a href="/terms" className="font-medium text-primary hover:underline">Terms</a> and{' '}
                <a href="/privacy" className="font-medium text-primary hover:underline">Privacy Policy</a>.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};

export default Auth;
