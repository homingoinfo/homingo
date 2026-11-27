import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { usePremiumAccess } from '@/hooks/usePremiumAccess';
import { useToast } from '@/hooks/use-toast';

/**
 * Central hook for gating premium features.
 * Returns helpers to check access and redirect if blocked.
 */
export const usePremiumGate = () => {
  const { user } = useAuth();
  const { hasPremium, loading } = usePremiumAccess();
  const navigate = useNavigate();
  const { toast } = useToast();

  /** True when the user has an active Pro subscription */
  const isPro = !!user && hasPremium;

  /** Redirect free users to premium page with a toast */
  const requirePremium = useCallback(
    (featureLabel = 'this feature') => {
      if (!user) {
        navigate('/auth');
        return false;
      }
      if (!hasPremium) {
        toast({
          title: 'Upgrade to Homingo Pro',
          description: `${featureLabel} is available for Pro users. Upgrade now for unlimited access.`,
          variant: 'destructive',
        });
        navigate('/homingo-premium');
        return false;
      }
      return true;
    },
    [user, hasPremium, navigate, toast],
  );

  return { isPro, loading, requirePremium, user };
};
