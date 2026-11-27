import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface ScratchCardState {
  todayReward: number | null;
  isScratched: boolean;
  loading: boolean;
  canScratch: boolean;
  lastScratchDate: string | null;
  streak: number;
}

export const useScratchCard = () => {
  const { user } = useAuth();
  const [state, setState] = useState<ScratchCardState>({
    todayReward: null,
    isScratched: false,
    loading: true,
    canScratch: false,
    lastScratchDate: null,
    streak: 0,
  });

  // Generate random reward between 10-99 (weighted towards lower values)
  const generateReward = useCallback(() => {
    // Weighted random: higher chance for lower values
    const random = Math.random();
    if (random < 0.5) {
      // 50% chance: 10-30
      return Math.floor(Math.random() * 21) + 10;
    } else if (random < 0.8) {
      // 30% chance: 31-60
      return Math.floor(Math.random() * 30) + 31;
    } else if (random < 0.95) {
      // 15% chance: 61-85
      return Math.floor(Math.random() * 25) + 61;
    } else {
      // 5% chance: 86-99 (jackpot range)
      return Math.floor(Math.random() * 14) + 86;
    }
  }, []);

  const checkTodayStatus = useCallback(async () => {
    if (!user) {
      setState({
        todayReward: generateReward(),
        isScratched: false,
        loading: false,
        canScratch: false,
        lastScratchDate: null,
        streak: 0,
      });
      return;
    }

    try {
      // Check if already scratched today
      const today = new Date().toISOString().split('T')[0];
      
      const { data: todayCard, error } = await supabase
        .from('daily_scratch_cards')
        .select('*')
        .eq('user_id', user.id)
        .eq('scratch_date', today)
        .maybeSingle();

      if (error) {
        console.error('Error checking scratch card:', error);
        setState(prev => ({ ...prev, loading: false }));
        return;
      }

      if (todayCard) {
        // Already scratched today
        setState({
          todayReward: todayCard.reward_amount,
          isScratched: true,
          loading: false,
          canScratch: false,
          lastScratchDate: today,
          streak: 0,
        });
      } else {
        // Can scratch today
        setState({
          todayReward: generateReward(),
          isScratched: false,
          loading: false,
          canScratch: true,
          lastScratchDate: null,
          streak: 0,
        });
      }
    } catch (error) {
      console.error('Error in checkTodayStatus:', error);
      setState(prev => ({ ...prev, loading: false }));
    }
  }, [user, generateReward]);

  useEffect(() => {
    checkTodayStatus();
  }, [checkTodayStatus]);

  const claimReward = useCallback(async () => {
    if (!user || !state.todayReward || state.isScratched) {
      return { success: false, error: 'Cannot claim reward' };
    }

    try {
      const { data, error } = await supabase.rpc('claim_scratch_card_reward', {
        user_id_param: user.id,
      });

      if (error) {
        console.error('Error claiming reward:', error);
        return { success: false, error: error.message };
      }

      if (data === null) {
        return { success: false, error: 'Already claimed today' };
      }

      const serverReward = data as number;

      setState(prev => ({
        ...prev,
        todayReward: serverReward,
        isScratched: true,
        canScratch: false,
      }));

      return { success: true, reward: serverReward };
    } catch (error) {
      console.error('Error in claimReward:', error);
      return { success: false, error: 'Failed to claim reward' };
    }
  }, [user, state.todayReward, state.isScratched]);

  const getTimeUntilNextCard = useCallback(() => {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    
    const diff = tomorrow.getTime() - now.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    return `${hours}h ${minutes}m`;
  }, []);

  return {
    ...state,
    claimReward,
    getTimeUntilNextCard,
    refreshStatus: checkTodayStatus,
  };
};
