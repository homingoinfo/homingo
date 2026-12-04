import { Home, LockKeyhole, Mail, Bookmark, MessageCircle, MapPin, Phone, Users, Building2 } from 'lucide-react';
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
const getSignupDraftKey = (email: string, field: 'name' | 'phone' | 'role') =>
  `homingo_signup_profile_${email}_${field}`;

const ACCOUNT_TYPES = [
  { id: 'tenant', title: 'Tenant', description: 'Looking for a room, flat, or PG to rent.', icon: Users },
  { id: 'broker', title: 'Broker', description: 'I help clients buy, sell, or rent properties.', icon: Building2 },
  { id: 'agent', title: 'Agent', description: 'I manage rentals or help clients find a property.', icon: Building2 },
] as const;

type AccountType = typeof ACCOUNT_TYPES[number]['id'];

const FEATURES = [
  { icon: MapPin, text: 'Search by neighborhood' },
  { icon: Home, text: 'Explore property listings' },
  { icon: MessageCircle, text: 'Contact property owners' },
  { icon: Bookmark, text: 'Save places for later' },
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
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('tenant');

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
      const profileSetupPending =
        user.user_metadata.profile_setup_required === true ||
        localStorage.getItem('google_setup_required_user_id') === user.id;
      navigate(profileSetupPending ? '/choose-role' : '/auth/callback', { replace: true });
    }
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
      toast({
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
      toast({ title: 'Password must have at least 6 characters', variant: 'destructive' });
      return;
    }

    if (mode === 'sign-up' && !fullName.trim()) {
      toast({ title: 'Please enter your name', variant: 'destructive' });
      return;
    }

    if (mode === 'sign-up' && !/^\d{10}$/.test(phone)) {
      toast({ title: 'Please enter a valid 10-digit mobile number', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        throw new Error('Enter a valid email address.');
      }

      if (mode === 'sign-up') {
        const normalizedEmail = email.trim().toLowerCase();
        localStorage.setItem(getSignupDraftKey(normalizedEmail, 'name'), fullName.trim());
        localStorage.setItem(getSignupDraftKey(normalizedEmail, 'phone'), `+91${phone}`);
        localStorage.setItem(getSignupDraftKey(normalizedEmail, 'role'), accountType);
        const { error } = await supabase.auth.signUp({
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
        toast({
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

      if (mode === 'sign-in' && errorCode === 'email_not_confirmed') {
        setShowResendConfirmation(true);
        toast({
          title: 'Verify your email',
          description: 'Please use the confirmation link we sent to your email before signing in.',
        });
        return;
      }

      toast({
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
      toast({ title: 'Enter a valid email address.', variant: 'destructive' });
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

      toast({
        title: 'Confirmation email sent',
        description: 'Check your inbox and spam folder.',
      });
    } catch (error: unknown) {
      toast({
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
      <div className="grid min-h-screen lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="flex flex-col justify-between bg-primary px-6 py-7 text-primary-foreground sm:px-10 sm:py-9 lg:px-14 lg:py-12">
          <button
            type="button"
            className="flex w-fit items-center gap-3 text-left"
            onClick={() => navigate('/')}
            aria-label="Go to Homingo home"
          >
            <img src={homingoLogo} alt="" className="h-10 w-10 rounded-lg object-cover" />
            <span className="text-xl font-bold tracking-tight">Homingo</span>
          </button>

          <div className="mx-auto max-w-xl py-10 lg:mx-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-foreground/75">
              Your next place, closer
            </p>
            <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]">
              Find a home that fits the way you live.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-primary-foreground/80 sm:text-base sm:leading-7">
              Explore local property listings, save the ones you like, and connect with owners.
            </p>
            <ul className="mt-8 grid gap-x-6 sm:grid-cols-2">
              {FEATURES.map((feature) => (
                <li key={feature.text} className="flex items-center gap-3 border-t border-primary-foreground/20 py-3 text-sm font-medium">
                  <feature.icon className="h-4 w-4 shrink-0 text-primary-foreground/75" aria-hidden="true" />
                  {feature.text}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-primary-foreground/65">Property discovery, rooted in your neighborhood.</p>
        </aside>

        <section className="flex items-center justify-center px-4 py-8 sm:px-8 lg:px-14">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-card sm:p-8">
            <div className="mb-7">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Your Homingo account</p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {mode === 'sign-in' ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {mode === 'sign-in'
                  ? 'Sign in to continue your property search.'
                  : 'Join Homingo to explore properties and neighborhoods.'}
              </p>
            </div>

            <div className="space-y-5">
              <Button
                type="button"
                onClick={handleGoogleAuth}
                disabled={submitting}
                variant="outline"
                className="h-11 w-full gap-3 bg-card text-sm font-semibold text-foreground"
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
                <span className="text-xs text-muted-foreground">OR EMAIL</span>
                <span className="h-px flex-1 bg-border" />
              </div>

              <div className="space-y-4">
                {mode === 'sign-up' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="auth-name">Name</Label>
                      <Input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        placeholder="Your name"
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="auth-phone">Mobile number</Label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                        <span className="absolute left-9 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">+91</span>
                        <Input
                          id="auth-phone"
                          type="tel"
                          autoComplete="tel-national"
                          inputMode="numeric"
                          placeholder="10-digit number"
                          value={phone}
                          onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
                          maxLength={10}
                          className="pl-16"
                        />
                      </div>
                    </div>
                  </>
                )}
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
                {mode === 'sign-up' && (
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium leading-none">Account type</legend>
                    <div className="grid grid-cols-3 gap-2">
                      {ACCOUNT_TYPES.map((type) => {
                        const Icon = type.icon;
                        const selected = accountType === type.id;
                        return (
                          <label
                            key={type.id}
                            className={`cursor-pointer rounded-lg border p-2 text-center transition-colors ${
                              selected
                                ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                                : 'border-border hover:border-primary/40'
                            }`}
                          >
                            <input
                              className="sr-only"
                              type="radio"
                              name="signup-account-type"
                              value={type.id}
                              checked={selected}
                              onChange={() => setAccountType(type.id)}
                            />
                            <Icon className="mx-auto mb-1 h-5 w-5 text-primary" aria-hidden="true" />
                            <span className="block text-xs font-semibold">{type.title}</span>
                            <span className="mt-1 hidden text-[10px] leading-tight text-muted-foreground sm:block">
                              {type.description}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                )}
                <div className="space-y-2">
                  <Label htmlFor="auth-password">Password</Label>
                  <div className="relative">
                    <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input
                      id="auth-password"
                      type="password"
                      autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      onFocus={() => setShowSignUpHint(false)}
                      className="pl-10"
                      onKeyDown={(event) => event.key === 'Enter' && handlePasswordAuth()}
                    />
                  </div>
                </div>
                <Button onClick={handlePasswordAuth} disabled={submitting} className="h-11 w-full">
                  {submitting
                    ? (mode === 'sign-up' ? 'Creating account...' : 'Signing in...')
                    : (mode === 'sign-up' ? 'Create account' : 'Sign in')}
                </Button>
                {showSignUpHint && mode === 'sign-in' && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-center">
                    <p className="text-sm font-medium text-emerald-900">
                      We couldn't sign you in.
                    </p>
                    <p className="mt-1 text-xs text-emerald-800">
                      If you're new to Homingo, sign up to create an account.
                    </p>
                    <button
                      type="button"
                      onClick={openSignUp}
                      className="mt-2 text-sm font-bold text-emerald-800 hover:underline"
                    >
                      Sign up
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

              <p className="text-center text-sm text-muted-foreground">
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
                  {mode === 'sign-in' ? 'Sign up' : 'Sign in'}
                </button>
              </p>

              <p className="text-center text-xs leading-5 text-muted-foreground">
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
