import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface BoostedUser {
  user_id: string;
  expires_at: string;
}

export const useBoostedUsers = () => {
  const { data: boostedUserIds = new Set<string>(), isLoading: loading } = useQuery({
    queryKey: ['boosted-users'],
    queryFn: async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from('user_boosts')
          .select('user_id, expires_at')
          .eq('is_active', true)
          .gt('expires_at', new Date().toISOString());

        if (fetchError) throw fetchError;
        return new Set((data as BoostedUser[] | null)?.map((boost) => boost.user_id) ?? []);
      } catch (fetchError) {
        console.error('Error fetching boosted users:', fetchError);
        throw fetchError;
      }
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
    refetchOnMount: false,
    retryOnMount: false,
    retry: false,
  });

  const isUserBoosted = useCallback((userId: string) => boostedUserIds.has(userId), [boostedUserIds]);

  return { boostedUserIds, isUserBoosted, loading };
};
