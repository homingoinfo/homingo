import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Building2, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import homingoLogo from '@/assets/homingo-logo.png';
import { isAdminEmail } from '@/lib/admin';

type RoleChoice = 'tenant' | 'agent' | 'broker';
const EMAIL_SIGNUP_EMAIL_KEY = 'homingo_email_signup_email';
const EMAIL_SIGNUP_STARTED_AT_KEY = 'homingo_email_signup_started_at';
const SIGNUP_WINDOW_MS = 5 * 60 * 1000;
const getProfileDraftKey = (userId: string, field: 'name' | 'phone' | 'role') =>
  `homingo_profile_setup_${userId}_${field}`;
const getSignupDraftKey = (email: string, field: 'name' | 'phone' | 'role') =>
  `homingo_signup_profile_${email}_${field}`;

const isRoleChoice = (value: unknown): value is RoleChoice =>
  value === 'tenant' || value === 'agent' || value === 'broker';

const getErrorMessage = (error: unknown) => {
  if (typeof error !== 'object' || error === null) return 'Please try again.';

  const message = 'message' in error && typeof error.message === 'string'
    ? error.message
    : '';
  const code = 'code' in error && typeof error.code === 'string'
    ? error.code
    : '';
  const constraint = 'constraint' in error && typeof error.constraint === 'string'
    ? error.constraint
    : '';

  if (code === '23505' && /profiles.*phone|phone.*profiles/i.test(constraint || message)) {
    return 'This mobile number already exists. Please use another number.';
  }
  if (/failed to send a request to the edge function/i.test(message)) {
    return 'The profile service is unavailable. Please refresh the page and try again.';
  }

  return message || 'Please try again.';
};

const RoleSelection = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, loading } = useAuth();
  const accountAge = user ? Date.now() - new Date(user.created_at).getTime() : Number.POSITIVE_INFINITY;
  const isNewAccount = Boolean(user && (
    localStorage.getItem('google_setup_required_user_id') === user.id ||
    user.user_metadata.profile_setup_required === true ||
    (
      user.user_metadata.profile_setup_required !== false &&
      accountAge >= -60_000 &&
      accountAge <= SIGNUP_WINDOW_MS
    )
  ));
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedRole, setSelectedRole] = useState<RoleChoice>('tenant');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate('/auth', { replace: true });
      return;
    }

    if (isAdminEmail(user.email)) {
      localStorage.removeItem('google_setup_required_user_id');
      navigate('/admin', { replace: true });
      return;
    }

    const meta = user.user_metadata || {};
    const fullName = typeof meta.full_name === 'string' ? meta.full_name : '';
    const name = typeof meta.name === 'string' ? meta.name : '';
    const givenName = typeof meta.given_name === 'string' ? meta.given_name : '';
    const familyName = typeof meta.family_name === 'string' ? meta.family_name : '';
    const metaName = fullName || name || [givenName, familyName].filter(Boolean).join(' ');
    const metaPhone = (meta.phone || user.phone || '').replace(/\D/g, '').slice(-10);
    const normalizedEmail = user.email?.trim().toLowerCase();
    const draftName = sessionStorage.getItem(getProfileDraftKey(user.id, 'name'));
    const draftPhone = sessionStorage.getItem(getProfileDraftKey(user.id, 'phone'));
    const draftRole = sessionStorage.getItem(getProfileDraftKey(user.id, 'role'));
    const signupDraftName = normalizedEmail
      ? localStorage.getItem(getSignupDraftKey(normalizedEmail, 'name'))
      : null;
    const signupDraftPhone = normalizedEmail
      ? localStorage.getItem(getSignupDraftKey(normalizedEmail, 'phone'))
      : null;
    const signupDraftRole = normalizedEmail
      ? localStorage.getItem(getSignupDraftKey(normalizedEmail, 'role'))
      : null;
    const preferredRole = isRoleChoice(draftRole)
      ? draftRole
      : isRoleChoice(signupDraftRole)
        ? signupDraftRole
        : isRoleChoice(meta.account_type)
        ? meta.account_type
        : null;

    if (draftName !== null) setFullName(draftName);
    else if (signupDraftName !== null) setFullName(signupDraftName);
    else if (metaName) setFullName(prev => prev || metaName);
    if (draftPhone !== null) setPhone(draftPhone);
    else if (signupDraftPhone !== null) setPhone(signupDraftPhone.replace(/\D/g, '').slice(-10));
    else if (metaPhone) setPhone(prev => prev || metaPhone);
    if (preferredRole) setSelectedRole(preferredRole);

    // Skip onboarding for returning users who already completed profile
    (async () => {
      const [{ data: profile }, { data: role }] = await Promise.all([
        supabase.from('profiles').select('name, phone').eq('user_id', user.id).maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle(),
      ]);
      if (!preferredRole && isRoleChoice(role?.role)) {
        setSelectedRole(role.role);
      }
      const profileSetupPending = user.user_metadata.profile_setup_required === true ||
        localStorage.getItem('google_setup_required_user_id') === user.id;
      if (profile?.name && profile?.phone &&
        (role?.role === 'tenant' || role?.role === 'agent' || role?.role === 'broker') &&
        !profileSetupPending) {
        navigate('/', { replace: true });
        return;
      }
      // Prefill from saved profile if present
      if (draftName === null && signupDraftName === null && !metaName && profile?.name) {
        setFullName(prev => prev || profile.name || '');
      }
      if (draftPhone === null && signupDraftPhone === null && !metaPhone && profile?.phone) {
        setPhone(prev => prev || profile.phone!.replace(/\D/g, '').slice(-10));
      }
    })();
  }, [user, loading, navigate, isNewAccount]);

  const handleContinue = async () => {
    if (!user) return;

    if (!fullName.trim()) {
      toast({ title: 'Please enter your name', variant: 'destructive' });
      return;
    }
    if (!phone.trim() || phone.length < 10) {
      toast({ title: 'Please enter a valid mobile number', variant: 'destructive' });
      return;
    }
    setIsSaving(true);
    try {
      const name = fullName.trim();
      const normalizedPhone = `+91${phone.trim()}`;

      const { data: existingPhone, error: phoneLookupError } = await supabase
        .from('profiles')
        .select('user_id')
        .neq('user_id', user.id)
        .in('phone', [normalizedPhone, phone.trim()])
        .limit(1)
        .maybeSingle();
      if (phoneLookupError) throw phoneLookupError;
      if (existingPhone) {
        throw new Error('This mobile number already exists. Please use another number.');
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({
          user_id: user.id,
          name,
          phone: normalizedPhone,
        }, { onConflict: 'user_id' });
      if (profileError) throw profileError;

      const dbRole = selectedRole;
      const { data: existingRole, error: roleLookupError } = await supabase
        .from('user_roles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      if (roleLookupError) throw roleLookupError;

      const roleResult = existingRole?.id
        ? await supabase.from('user_roles').update({ role: dbRole }).eq('id', existingRole.id)
        : await supabase.from('user_roles').insert({ user_id: user.id, role: dbRole });
      if (roleResult.error) throw roleResult.error;

      const { error: metadataError } = await supabase.auth.updateUser({
        data: {
          ...user.user_metadata,
          full_name: name,
          phone: normalizedPhone,
          account_type: selectedRole,
          profile_setup_required: false,
        },
      });
      if (metadataError) throw metadataError;

      sessionStorage.removeItem('onboarding_role_required');
      sessionStorage.removeItem(getProfileDraftKey(user.id, 'name'));
      sessionStorage.removeItem(getProfileDraftKey(user.id, 'phone'));
      sessionStorage.removeItem(getProfileDraftKey(user.id, 'role'));
      if (user.email) {
        const normalizedEmail = user.email.trim().toLowerCase();
        localStorage.removeItem(getSignupDraftKey(normalizedEmail, 'name'));
        localStorage.removeItem(getSignupDraftKey(normalizedEmail, 'phone'));
        localStorage.removeItem(getSignupDraftKey(normalizedEmail, 'role'));
      }
      localStorage.removeItem('google_setup_required_user_id');
      localStorage.removeItem(EMAIL_SIGNUP_EMAIL_KEY);
      localStorage.removeItem(EMAIL_SIGNUP_STARTED_AT_KEY);
      toast({ title: 'Profile setup complete', description: 'Welcome to Homingo!' });
      navigate('/', { replace: true });
    } catch (error: unknown) {
      console.error('Failed to create account profile:', error);
      toast({ title: 'Failed to save', description: getErrorMessage(error), variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  const roleCards = [
    { id: 'tenant' as RoleChoice, title: 'Tenant', description: 'Looking for a room, flat, or PG to rent.', icon: Users },
    { id: 'agent' as RoleChoice, title: 'Agent', description: 'I manage rentals or help clients find a property.', icon: Building2 },
    { id: 'broker' as RoleChoice, title: 'Broker', description: 'I help clients buy, sell, or rent properties.', icon: Building2 },
  ];

  if (loading || !user) {
    return (
      <div role="status" aria-live="polite" className="min-h-svh bg-secondary flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-svh bg-secondary flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-2xl animate-fade-in">
        {/* Logo & heading */}
        <div className="text-center mb-4 sm:mb-6">
          <img src={homingoLogo} alt="Homingo" className="w-12 h-12 mx-auto rounded-xl shadow-md mb-2" />
          <h1 className="text-xl md:text-3xl font-bold text-foreground">
            {isNewAccount ? 'Create Your Account' : 'Complete Your Profile'}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Add your name, mobile number, and account type to get started.
          </p>
        </div>

        {/* Name fields */}
        <div className="mb-3">
          <label className="text-sm font-medium text-foreground mb-1 block">Name *</label>
          <Input
            placeholder="Your name"
            autoComplete="name"
            value={fullName}
            onChange={e => {
              setFullName(e.target.value);
              sessionStorage.setItem(getProfileDraftKey(user.id, 'name'), e.target.value);
            }}
            className="h-10 rounded-xl"
          />
        </div>

        {/* Phone */}
        <div className="mb-3">
          <label className="text-sm font-medium text-foreground mb-1 block">Mobile Number *</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground flex items-center gap-1 font-normal">
              <Phone className="w-4 h-4" /> +91
            </span>
            <Input
              type="tel"
              placeholder="10-digit number"
              value={phone}
              onChange={e => {
                const nextPhone = e.target.value.replace(/\D/g, '').slice(0, 10);
                setPhone(nextPhone);
                sessionStorage.setItem(getProfileDraftKey(user.id, 'phone'), nextPhone);
              }}
              className="h-10 rounded-xl pl-20"
              maxLength={10}
            />
          </div>
        </div>

        {/* Role */}
        <label className="text-sm font-medium text-foreground mb-1 block">Account type *</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
          {roleCards.map((role) => {
            const Icon = role.icon;
            const isActive = selectedRole === role.id;
            return (
              <Card
                key={role.id}
                onClick={() => {
                  setSelectedRole(role.id);
                  sessionStorage.setItem(getProfileDraftKey(user.id, 'role'), role.id);
                }}
                role="radio"
                aria-checked={isActive}
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedRole(role.id);
                    sessionStorage.setItem(getProfileDraftKey(user.id, 'role'), role.id);
                  }
                }}
                className={`p-2 sm:p-3 cursor-pointer transition-all text-center border-2 ${
                  isActive ? 'border-[#3b6b4f] bg-[#3b6b4f]/5 ring-1 ring-[#3b6b4f]/20' : 'border-border hover:border-[#3b6b4f]/40'
                }`}
              >
                <Icon className={`w-5 h-5 mx-auto mb-1 ${isActive ? 'text-[#3b6b4f]' : 'text-muted-foreground'}`} />
                <h3 className="text-sm font-semibold text-foreground">{role.title}</h3>
                <p className="hidden sm:block text-xs text-muted-foreground mt-0.5 leading-tight">{role.description}</p>
              </Card>
            );
          })}
        </div>

        <Button
          onClick={handleContinue}
          disabled={isSaving}
          className="w-full h-11 bg-[#3b6b4f] hover:bg-[#2a5a3b] text-white font-semibold text-base rounded-xl"
        >
          {isSaving ? 'Saving...' : 'Continue'}
        </Button>
      </div>
    </div>
  );
};

export default RoleSelection;
