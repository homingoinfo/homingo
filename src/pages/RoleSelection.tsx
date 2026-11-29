import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Briefcase, Building2, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import homingoLogo from '@/assets/homingo-logo.png';
import { isAdminEmail } from '@/lib/admin';

type RoleChoice = 'tenant' | 'broker' | 'agent';

const RoleSelection = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const isNewAccount = user
    ? Date.now() - new Date(user.created_at).getTime() < 60_000
    : false;
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<RoleChoice>('tenant');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/auth', { replace: true });
      return;
    }

    if (isAdminEmail(user.email)) {
      localStorage.removeItem('google_setup_required_user_id');
      navigate('/admin', { replace: true });
      return;
    }

    // Prefill from Google metadata
    const meta: any = user.user_metadata || {};
    const metaName = meta.full_name || meta.name || [meta.given_name, meta.family_name].filter(Boolean).join(' ') || '';
    if (metaName) setFullName(prev => prev || metaName);
    const metaPhone = (meta.phone || user.phone || '').replace(/\D/g, '').slice(-10);
    if (metaPhone) setPhone(prev => prev || metaPhone);

    // Skip onboarding for returning users who already completed profile
    (async () => {
      const [{ data: profile }, { data: role }] = await Promise.all([
        supabase.from('profiles').select('name, phone').eq('user_id', user.id).maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle(),
      ]);
      const accountAgeMs = Date.now() - new Date(user.created_at).getTime();
      const isBrandNew = accountAgeMs < 60_000;
      if (!isBrandNew && profile?.name && profile?.phone && role) {
        navigate('/', { replace: true });
        return;
      }
      // Prefill from saved profile if present
      if (profile?.name) {
        setFullName(prev => prev || profile.name || '');
      }
      if (profile?.phone) {
        setPhone(prev => prev || profile.phone!.replace(/\D/g, '').slice(-10));
      }
    })();
  }, [user, navigate]);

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
    if (password.length < 6) {
      toast({ title: 'Password must have at least 6 characters', variant: 'destructive' });
      return;
    }

    setIsSaving(true);
    try {
      // Update profile with name and phone
      const name = fullName.trim();
      const normalizedPhone = `+91${phone.trim()}`;
      const { data: authData, error: authError } = await supabase.functions.invoke(
        'complete-google-profile',
        {
          body: { phone: normalizedPhone, password, fullName: name },
        },
      );
      if (authError) throw authError;
      if (authData?.error) throw new Error(authData.error);

      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({
          user_id: user.id,
          name,
          phone: normalizedPhone,
        }, { onConflict: 'user_id' });
      if (profileError) throw profileError;

      const dbRole = selectedRole;

      if (dbRole !== 'tenant') {
        const { data: existingRole } = await supabase
          .from('user_roles')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (existingRole?.id) {
          await supabase.from('user_roles').update({ role: dbRole as any }).eq('user_id', user.id);
        } else {
          await supabase.from('user_roles').insert({ user_id: user.id, role: dbRole as any });
        }
      } else {
        await supabase.from('user_roles').update({ role: 'tenant' as any }).eq('user_id', user.id);
      }

      sessionStorage.removeItem('onboarding_role_required');
      localStorage.removeItem('google_setup_required_user_id');
      toast({ title: 'Profile setup complete', description: 'Welcome to Homingo!' });
      navigate('/', { replace: true });
    } catch (error: any) {
      toast({ title: 'Failed to save', description: error?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  const roleCards = [
    { id: 'tenant' as RoleChoice, title: 'Tenant', description: 'Looking for a room, flat, or PG to rent.', icon: Users },
    { id: 'broker' as RoleChoice, title: 'Broker', description: 'I help clients buy, sell, or rent properties.', icon: Building2 },
    { id: 'agent' as RoleChoice, title: 'Agent', description: 'I manage properties and client enquiries.', icon: Briefcase },
  ];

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
            {isNewAccount ? 'Add your name, mobile number, and password to get started.' : 'Tell us about yourself to get started'}
          </p>
        </div>

        {/* Name fields */}
        <div className="mb-3">
          <label className="text-sm font-medium text-foreground mb-1 block">Name *</label>
          <Input
            placeholder="Your name"
            autoComplete="name"
            value={fullName}
            onChange={e => setFullName(e.target.value)}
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
              onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="h-10 rounded-xl pl-20"
              maxLength={10}
            />
          </div>
        </div>

        <div className="mb-3">
          <label className="text-sm font-medium text-foreground mb-1 block">Password *</label>
          <Input
            type="password"
            placeholder="Create a password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="h-10 rounded-xl"
            minLength={6}
          />
          <p className="mt-1 text-xs text-muted-foreground">Use this with email or mobile number to sign in later.</p>
        </div>

        {/* Role */}
        <label className="text-sm font-medium text-foreground mb-1 block">Account type *</label>
        <div className="grid grid-cols-3 gap-2 mb-3">
          {roleCards.map((role) => {
            const Icon = role.icon;
            const isActive = selectedRole === role.id;
            return (
              <Card
                key={role.id}
                onClick={() => setSelectedRole(role.id)}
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
