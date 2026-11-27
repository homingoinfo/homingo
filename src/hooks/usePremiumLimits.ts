import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type PremiumLimits = {
  freeMessageLimit: number;
  freePostLimit: number;
  freeContactLimit: number;
};

const DEFAULTS: PremiumLimits = {
  freeMessageLimit: 5,
  freePostLimit: 2,
  freeContactLimit: 2,
};

const KEYS = ['free_message_limit', 'free_post_limit', 'free_contact_limit'] as const;

export const usePremiumLimits = () => {
  const [limits, setLimits] = useState<PremiumLimits>(DEFAULTS);
  const [loading, setLoading] = useState(true);

  const refetch = async () => {
    setLoading(true);
    const { data } = await (supabase as any)
      .from('admin_premium_settings')
      .select('setting_key, setting_value')
      .in('setting_key', KEYS as unknown as string[]);

    const map: Record<string, string> = {};
    (data || []).forEach((r: any) => { map[r.setting_key] = r.setting_value; });

    const parseLimit = (value: string | undefined, fallback: number) => {
      if (value === undefined || !/^\d+$/.test(value)) return fallback;
      return Number(value);
    };

    setLimits({
      freeMessageLimit: parseLimit(map.free_message_limit, DEFAULTS.freeMessageLimit),
      freePostLimit: parseLimit(map.free_post_limit, DEFAULTS.freePostLimit),
      freeContactLimit: parseLimit(map.free_contact_limit, DEFAULTS.freeContactLimit),
    });
    setLoading(false);
  };

  useEffect(() => { refetch(); }, []);

  return { limits, loading, refetch };
};
