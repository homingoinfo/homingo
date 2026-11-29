import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { isAdminEmail } from '@/lib/admin';

const AuthCallback = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate('/auth', { replace: true });
      return;
    }

    const oauthStartedAt = Number(sessionStorage.getItem('google_oauth_started_at'));
    sessionStorage.removeItem('google_oauth_started_at');
    const accountCreatedAt = new Date(user.created_at).getTime();
    const hasOAuthStartTime = Number.isFinite(oauthStartedAt) && oauthStartedAt > 0;
    const setupUserId = localStorage.getItem('google_setup_required_user_id');
    if (isAdminEmail(user.email)) {
      localStorage.removeItem('google_setup_required_user_id');
      navigate('/admin', { replace: true });
      return;
    }
    const isNewAccount = setupUserId === user.id || (hasOAuthStartTime
      ? accountCreatedAt >= oauthStartedAt - 10_000
      : Date.now() - accountCreatedAt < 60_000);
    if (isNewAccount) {
      localStorage.setItem('google_setup_required_user_id', user.id);
    }
    navigate(isNewAccount ? '/choose-role' : '/', { replace: true });
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
    </div>
  );
};

export default AuthCallback;
