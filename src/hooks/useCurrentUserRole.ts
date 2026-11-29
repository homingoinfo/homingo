import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { isAdminEmail } from '@/lib/admin';

type AppRole = 'tenant' | 'agent' | 'admin' | 'broker' | null;

const roleCache = new Map<string, AppRole>();
const inFlight = new Map<string, Promise<AppRole>>();

export const clearCurrentUserRoleCache = (userId?: string) => {
  if (userId) {
    roleCache.delete(userId);
    inFlight.delete(userId);
    return;
  }
  roleCache.clear();
  inFlight.clear();
};

const fetchUserRole = async (userId: string): Promise<AppRole> => {
  if (roleCache.has(userId)) {
    return roleCache.get(userId) ?? null;
  }

  if (inFlight.has(userId)) {
    return inFlight.get(userId)!;
  }

  const request = (async () => {
    try {
      const { data: isAgent } = await (supabase as any).rpc('has_role', {
        _user_id: userId,
        _role: 'agent',
      });

      if (isAgent) {
        roleCache.set(userId, 'agent');
        return 'agent';
      }

      const { data: role } = await (supabase as any).rpc('get_user_role', {
        _user_id: userId,
      });

      const resolvedRole: AppRole = role || 'tenant';
      roleCache.set(userId, resolvedRole);
      return resolvedRole;
    } catch {
      roleCache.set(userId, null);
      return null;
    } finally {
      inFlight.delete(userId);
    }
  })();

  inFlight.set(userId, request);
  return request;
};

export const useCurrentUserRole = () => {
  const { user } = useAuth();
  const [role, setRole] = useState<AppRole>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadRole = async () => {
      if (!user) {
        setRole(null);
        setLoading(false);
        return;
      }

      if (isAdminEmail(user.email)) {
        setRole('admin');
        setLoading(false);
        return;
      }

      setLoading(true);
      const nextRole = await fetchUserRole(user.id);
      if (mounted) {
        setRole(nextRole);
        setLoading(false);
      }
    };

    loadRole();

    return () => {
      mounted = false;
    };
  }, [user]);

  return {
    role,
    loading,
    isRestrictedContactRole: role === 'agent' || role === 'broker',
  };
};
