import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { isAdminEmail } from '@/lib/admin';
import { getProfileCompletionStatus } from '@/lib/profileCompletion';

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
      navigate('/admin', { replace: true });
      return;
    }

    let isCurrent = true;
    setProfileError(null);
    const checkProfile = async () => {
      const status = await getProfileCompletionStatus(
        user.id,
        user.user_metadata.profile_setup_required === true ||
          localStorage.getItem('google_setup_required_user_id') === user.id,
      );
      if (!isCurrent) return;

      if (status.completed) {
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
