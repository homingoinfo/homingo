import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { isAdminEmail } from '@/lib/admin';
import { supabase } from '@/integrations/supabase/client';

const EMAIL_SIGNUP_EMAIL_KEY = 'homingo_email_signup_email';
const EMAIL_SIGNUP_STARTED_AT_KEY = 'homingo_email_signup_started_at';
const GOOGLE_OAUTH_STARTED_AT_KEY = 'google_oauth_started_at';
const SIGNUP_WINDOW_MS = 5 * 60 * 1000;

const AuthCallback = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate('/auth', { replace: true });
      return;
    }

    if (isAdminEmail(user.email)) {
      sessionStorage.removeItem(GOOGLE_OAUTH_STARTED_AT_KEY);
      localStorage.removeItem('google_setup_required_user_id');
      navigate('/admin', { replace: true });
      return;
    }

    let isCurrent = true;
    setProfileError(null);
    const checkProfile = async () => {
      const [profileResult, roleResult] = await Promise.all([
        supabase
          .from('profiles')
          .select('name, phone, location')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id)
          .limit(1)
          .maybeSingle(),
      ]);

      if (profileResult.error) throw profileResult.error;
      if (roleResult.error) throw roleResult.error;
      if (!isCurrent) return;

      const createdAt = new Date(user.created_at).getTime();
      const emailSignupEmail = localStorage.getItem(EMAIL_SIGNUP_EMAIL_KEY);
      const emailSignupStartedAt = Number(localStorage.getItem(EMAIL_SIGNUP_STARTED_AT_KEY));
      const googleOauthStartedAt = Number(sessionStorage.getItem(GOOGLE_OAUTH_STARTED_AT_KEY));
      const normalizedEmail = user.email?.trim().toLowerCase();
      const isEmailSignup = Boolean(
        normalizedEmail &&
        normalizedEmail === emailSignupEmail &&
        Number.isFinite(emailSignupStartedAt) &&
        emailSignupStartedAt > 0 &&
        createdAt >= emailSignupStartedAt - 60_000,
      );
      const isGoogleSignup = Boolean(
        Number.isFinite(googleOauthStartedAt) &&
        googleOauthStartedAt > 0 &&
        createdAt >= googleOauthStartedAt - 60_000 &&
        createdAt <= googleOauthStartedAt + SIGNUP_WINDOW_MS,
      );
      const accountAge = Date.now() - createdAt;
      const isRecentAccount = accountAge >= -60_000 && accountAge <= SIGNUP_WINDOW_MS;
      const profile = profileResult.data;
      const hasUserRole = ['tenant', 'agent', 'broker'].includes(roleResult.data?.role ?? '');
      const profileComplete = Boolean(
        profile?.name?.trim() &&
        profile.phone?.trim() &&
        hasUserRole,
      );
      const profileSetupPending =
        user.user_metadata.profile_setup_required === true ||
        isEmailSignup ||
        isGoogleSignup ||
        (user.user_metadata.profile_setup_required !== false && isRecentAccount);

      sessionStorage.removeItem(GOOGLE_OAUTH_STARTED_AT_KEY);
      if (normalizedEmail === emailSignupEmail) {
        localStorage.removeItem(EMAIL_SIGNUP_EMAIL_KEY);
        localStorage.removeItem(EMAIL_SIGNUP_STARTED_AT_KEY);
      }

      if (profileComplete && !profileSetupPending) {
        localStorage.removeItem('google_setup_required_user_id');
        navigate('/', { replace: true });
        return;
      }

      localStorage.setItem('google_setup_required_user_id', user.id);
      navigate('/choose-role', { replace: true });
    };

    void checkProfile().catch((error: unknown) => {
      console.error('Could not check account setup:', error);
      if (isCurrent) {
        setProfileError(
          typeof error === 'object' && error !== null && 'message' in error &&
          typeof error.message === 'string'
            ? error.message
            : 'Please refresh and try again.',
        );
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      {profileError ? (
        <div role="alert" className="p-6 text-center">
          <p>Could not load your profile: {profileError}</p>
        </div>
      ) : (
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      )}
    </div>
  );
};

export default AuthCallback;
