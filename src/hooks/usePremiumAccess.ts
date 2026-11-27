import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { PREMIUM_COMING_SOON, type PremiumPlanId } from '@/data/premiumPlans';

type PremiumAccessResponse = {
  active?: boolean;
  plan_id?: PremiumPlanId;
  expires_at?: string;
  source?: 'purchase' | 'boost';
};

interface PremiumAccessState {
  loading: boolean;
  hasPremium: boolean;
  activePlanId: PremiumPlanId | null;
  expiresAt: string | null;
  source: 'purchase' | 'boost' | null;
}

export const usePremiumAccess = () => {
  const { user } = useAuth();
  const [state, setState] = useState<PremiumAccessState>({
    loading: !PREMIUM_COMING_SOON,
    hasPremium: PREMIUM_COMING_SOON,
    activePlanId: null,
    expiresAt: null,
    source: null,
  });

  const refreshPremiumAccess = useCallback(async () => {
    if (!user) {
      setState({
        loading: false,
        hasPremium: false,
        activePlanId: null,
        expiresAt: null,
        source: null,
      });
      return;
    }

    if (PREMIUM_COMING_SOON) {
      setState({
        loading: false,
        hasPremium: true,
        activePlanId: null,
        expiresAt: null,
        source: null,
      });
      return;
    }

    setState((prev) => ({ ...prev, loading: true }));

    try {
      // Check global free premium setting first
      const { data: globalSetting } = await (supabase as any)
        .from('admin_premium_settings')
        .select('setting_value')
        .eq('setting_key', 'global_free_premium')
        .maybeSingle();

      if (globalSetting?.setting_value === 'true') {
        setState({
          loading: false,
          hasPremium: true,
          activePlanId: 'pro',
          expiresAt: null,
          source: 'boost',
        });
        return;
      }

      const { data, error } = await (supabase as any).rpc('get_active_premium_plan', {
        _user_id: user.id,
      });

      if (error) {
        throw error;
      }

      const premium = (data || {}) as PremiumAccessResponse;

      setState({
        loading: false,
        hasPremium: !!premium.active,
        activePlanId: premium.active ? premium.plan_id ?? null : null,
        expiresAt: premium.active ? premium.expires_at ?? null : null,
        source: premium.active ? premium.source ?? null : null,
      });
    } catch (error) {
      console.error('Error fetching premium access:', error);
      setState({
        loading: false,
        hasPremium: false,
        activePlanId: null,
        expiresAt: null,
        source: null,
      });
    }
  }, [user]);

  useEffect(() => {
    refreshPremiumAccess();
  }, [refreshPremiumAccess]);

  return {
    ...state,
    refreshPremiumAccess,
  };
};
