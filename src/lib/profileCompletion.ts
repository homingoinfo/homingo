import { supabase } from '@/integrations/supabase/client';

const isMissingCompletionColumn = (error: unknown) => {
  if (typeof error !== 'object' || error === null) return false;

  const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
  const message = 'message' in error && typeof error.message === 'string'
    ? error.message.toLowerCase()
    : '';
  return message.includes('profile_completed') &&
    (code === 'PGRST204' || code === '42703' || message.includes('schema cache'));
};

interface ProfileCompletionStatus {
  completed: boolean;
  name: string | null;
  phone: string | null;
  role: string | null;
}

export async function getProfileCompletionStatus(
  userId: string,
  profileSetupPending = false,
): Promise<ProfileCompletionStatus> {
  const profileResult = await supabase
    .from('profiles')
    .select('profile_completed, name, phone')
    .eq('user_id', userId)
    .maybeSingle();

  if (!profileResult.error) {
    return {
      completed: !profileSetupPending && profileResult.data?.profile_completed === true,
      name: profileResult.data?.name ?? null,
      phone: profileResult.data?.phone ?? null,
      role: null,
    };
  }

  if (!isMissingCompletionColumn(profileResult.error)) throw profileResult.error;

  const [legacyProfileResult, roleResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('name, phone')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .limit(1)
      .maybeSingle(),
  ]);
  if (legacyProfileResult.error) throw legacyProfileResult.error;
  if (roleResult.error) throw roleResult.error;

  const profile = legacyProfileResult.data;
  const role = roleResult.data?.role ?? null;
  const hasValidRole = role === 'tenant' || role === 'broker' || role === 'agent';

  return {
    completed: !profileSetupPending &&
      Boolean(profile?.name?.trim() && profile.phone?.trim() && hasValidRole),
    name: profile?.name ?? null,
    phone: profile?.phone ?? null,
    role,
  };
}

export const isMissingProfileCompletionColumn = isMissingCompletionColumn;
