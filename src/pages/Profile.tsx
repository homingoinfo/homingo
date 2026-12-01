import { useState, useRef, useEffect } from 'react';
import { ArrowLeft, Camera, Mail, Phone, MapPin, Edit2, Save, X, Loader2, Settings, Bell, Moon, Sun, Shield, LogOut, Users, Building2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import Header from '@/components/Header';
import { clearCurrentUserRoleCache } from '@/hooks/useCurrentUserRole';

const getErrorMessage = (error: unknown) =>
  typeof error === 'object' && error !== null && 'message' in error &&
  typeof error.message === 'string'
    ? error.message
    : 'Please try again.';

const Profile = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [activeRole, setActiveRole] = useState<'tenant' | 'broker' | 'agent'>('tenant');
  const [switchingToRole, setSwitchingToRole] = useState<'tenant' | 'broker' | 'agent' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Settings state
  const [settings, setSettings] = useState({
    emailNotifications: true,
    pushNotifications: false,
    darkMode: false,
    twoFactorAuth: false,
  });
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const [profileData, setProfileData] = useState({
    name: '',
    email: user?.email || '',
    phone: '',
    location: '',
    bio: '',
    avatar_url: '',
  });

  // Fetch profile and settings from database
  useEffect(() => {
    const fetchProfile = async () => {
      if (!user) {
        setIsLoading(false);
        return;
      }

      try {
        const [profileResult, prefsResult] = await Promise.all([
          supabase.from('profiles').select('*').eq('user_id', user.id).maybeSingle(),
          supabase.from('user_preferences').select('*').eq('user_id', user.id).maybeSingle(),
        ]);
        const { data: roleData, error: roleError } = await supabase.rpc('get_user_role', {
          _user_id: user.id,
        });
        if (roleError) throw roleError;
        if (roleData === 'tenant' || roleData === 'broker' || roleData === 'agent') {
          setActiveRole(roleData);
        }

        if (profileResult.error) throw profileResult.error;

        if (profileResult.data) {
          setProfileData({
            name: profileResult.data.name || user.email?.split('@')[0] || '',
            email: user.email || '',
            phone: profileResult.data.phone || '',
            location: profileResult.data.location || '',
            bio: profileResult.data.bio || '',
            avatar_url: profileResult.data.avatar_url || '',
          });
        } else {
          setProfileData(prev => ({
            ...prev,
            name: user.email?.split('@')[0] || '',
            email: user.email || '',
          }));
        }

        if (prefsResult.data) {
          const p = prefsResult.data;
          setSettings({
            emailNotifications: p.email_notifications ?? true,
            pushNotifications: p.push_notifications ?? false,
            darkMode: p.dark_mode ?? false,
            twoFactorAuth: p.two_factor_auth ?? false,
          });
          // Apply dark mode
          if (p.dark_mode) {
            document.documentElement.classList.add('dark');
          } else {
            document.documentElement.classList.remove('dark');
          }
        }
        setSettingsLoaded(true);
      } catch (error) {
        console.error('Error fetching profile:', error);
        toast({
          title: 'Error loading profile',
          description: getErrorMessage(error),
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, [user, toast]);

  const handleInputChange = (field: string, value: string) => {
    setProfileData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSettingChange = async (setting: keyof typeof settings) => {
    if (!user) {
      toast({ title: 'Please login first', variant: 'destructive' });
      return;
    }

    const newValue = !settings[setting];
    setSettings(prev => ({ ...prev, [setting]: newValue }));

    // Apply dark mode immediately
    if (setting === 'darkMode') {
      if (newValue) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }

    // Map camelCase to snake_case DB columns
    const columnMap: Record<string, string> = {
      emailNotifications: 'email_notifications',
      pushNotifications: 'push_notifications',
      darkMode: 'dark_mode',
      twoFactorAuth: 'two_factor_auth',
    };

    try {
      const { error } = await supabase
        .from('user_preferences')
        .upsert({
          user_id: user.id,
          [columnMap[setting]]: newValue,
        }, { onConflict: 'user_id' });

      if (error) throw error;

      const labels: Record<string, string> = {
        emailNotifications: 'Email Notifications',
        pushNotifications: 'Push Notifications',
        darkMode: 'Dark Mode',
        twoFactorAuth: 'Two-Factor Auth',
      };

      toast({
        title: `${labels[setting]} ${newValue ? 'enabled' : 'disabled'}`,
      });
    } catch (error) {
      // Revert on error
      setSettings(prev => ({ ...prev, [setting]: !newValue }));
      toast({
        title: 'Failed to save setting',
        description: 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file || !user) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast({
        title: 'Unsupported image format',
        description: 'Choose a JPG, PNG, or WebP image.',
        variant: 'destructive',
      });
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'Image too large',
        description: 'Please select an image under 5MB',
        variant: 'destructive',
      });
      input.value = '';
      return;
    }

    setIsUploading(true);
    let uploadStage: 'storage' | 'profile' = 'storage';

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/avatar.${fileExt}`;

      // Upload to storage
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, file, {
          cacheControl: '3600',
          contentType: file.type,
          upsert: true,
        });

      if (uploadError) throw uploadError;

      uploadStage = 'profile';
      // Get public URL with cache busting
      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName);
      
      const avatarUrlWithTimestamp = `${publicUrl}?t=${Date.now()}`;

      // Upsert profile with avatar URL (creates if doesn't exist)
      const { error: updateError } = await supabase
        .from('profiles')
        .upsert({ 
          user_id: user.id,
          avatar_url: avatarUrlWithTimestamp 
        }, { 
          onConflict: 'user_id' 
        });

      if (updateError) throw updateError;

      setProfileData(prev => ({ ...prev, avatar_url: avatarUrlWithTimestamp }));
      
      toast({
        title: 'Photo updated',
        description: 'Your profile photo has been changed.',
      });
    } catch (error) {
      console.error('Error uploading avatar:', error);
      toast({
        title: uploadStage === 'storage' ? 'Photo upload failed' : 'Could not save profile photo',
        description: getErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
      input.value = '';
    }
  };

  const handleCameraClick = () => {
    if (!user) {
      toast({
        title: 'Login required',
        description: 'Please login to update your profile.',
        variant: 'destructive',
      });
      navigate('/auth');
      return;
    }
    fileInputRef.current?.click();
  };

  const handleSave = async () => {
    if (!user) {
      toast({
        title: 'Login required',
        description: 'Please login to save your profile.',
        variant: 'destructive',
      });
      navigate('/auth');
      return;
    }

    setIsSaving(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .upsert({
          user_id: user.id,
          name: profileData.name,
          phone: profileData.phone,
          location: profileData.location,
          bio: profileData.bio,
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;

      setIsEditing(false);
      toast({
        title: 'Profile updated',
        description: 'Your profile has been saved successfully.',
      });
    } catch (error) {
      console.error('Error saving profile:', error);
      toast({
        title: 'Save failed',
        description: 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
  };

  const handleLogout = async () => {
    try {
      await signOut();
      toast({
        title: 'Logged out',
        description: 'You have been logged out successfully.',
      });
      navigate('/');
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to log out. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleRoleSwitch = async (nextRole: 'tenant' | 'broker') => {
    if (!user || nextRole === activeRole) return;
    setSwitchingToRole(nextRole);
    try {
      const { error: rpcError } = await supabase.rpc('switch_user_role', {
        new_role: nextRole,
      });
      if (rpcError) throw rpcError;

      clearCurrentUserRoleCache(user.id);
      setActiveRole(nextRole);
      toast({
        title: 'Profile switched',
        description: `You are now using the ${nextRole} profile.`,
      });
    } catch (error) {
      toast({
        title: 'Could not switch profile',
        description: getErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setSwitchingToRole(null);
    }
  };


  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-6 max-w-2xl flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-6 max-w-2xl">
        {/* Back Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/')}
          className="mb-6 gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>

        {/* Hidden file input for avatar upload */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          className="hidden"
        />

        <Tabs defaultValue="profile" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="profile" className="gap-2">
              <Edit2 className="w-4 h-4" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-2">
              <Settings className="w-4 h-4" />
              Settings
            </TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile">
            <Card>
              <CardHeader className="text-center pb-2">
                <div className="relative mx-auto mb-4">
                  <Avatar className="w-24 h-24 cursor-pointer" onClick={handleCameraClick}>
                    <AvatarImage src={profileData.avatar_url} />
                    <AvatarFallback className="text-2xl bg-primary text-primary-foreground">
                      {profileData.name.charAt(0).toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <button
                    onClick={handleCameraClick}
                    disabled={isUploading}
                    className="absolute bottom-0 right-0 w-8 h-8 bg-primary rounded-full flex items-center justify-center text-primary-foreground hover:bg-primary/90 transition-colors"
                  >
                    {isUploading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Camera className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <CardTitle className="text-xl">{profileData.name || 'User'}</CardTitle>
                <p className="text-sm text-muted-foreground">{profileData.email}</p>
              </CardHeader>

              <CardContent className="space-y-6">
                <section className="space-y-3 border-b border-border pb-6" aria-labelledby="account-role-heading">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 id="account-role-heading" className="text-sm font-semibold text-foreground">Account role</h3>
                      <p className="mt-1 text-xs text-muted-foreground">Choose how you use Homingo. You can change this anytime.</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium capitalize text-primary">
                      {activeRole}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {([
                      { id: 'tenant', label: 'Tenant', detail: 'Find a place to live', icon: Users },
                      { id: 'broker', label: 'Broker', detail: 'Help clients find homes', icon: Building2 },
                    ] as const).map(({ id, label, detail, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        disabled={switchingToRole !== null || activeRole === id}
                        onClick={() => void handleRoleSwitch(id)}
                        aria-pressed={activeRole === id}
                        className={`flex min-h-14 items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors disabled:cursor-default ${
                          activeRole === id
                            ? 'border-primary/50 bg-primary/[0.06]'
                            : 'border-border bg-background hover:border-primary/40 hover:bg-muted/40'
                        }`}
                      >
                        {switchingToRole === id ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
                        ) : (
                          <Icon className={`h-4 w-4 shrink-0 ${activeRole === id ? 'text-primary' : 'text-muted-foreground'}`} />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-foreground">{label}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">{detail}</span>
                        </span>
                        {activeRole === id && <span className="text-xs font-medium text-primary">Current</span>}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">Your saved properties stay available when you switch roles.</p>
                </section>

                {/* Edit/Save Buttons */}
                <div className="flex justify-end gap-2">
                  {isEditing ? (
                    <>
                      <Button variant="outline" size="sm" onClick={handleCancel} disabled={isSaving}>
                        <X className="w-4 h-4 mr-1" />
                        Cancel
                      </Button>
                      <Button size="sm" onClick={handleSave} disabled={isSaving}>
                        {isSaving ? (
                          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4 mr-1" />
                        )}
                        Save
                      </Button>
                    </>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                      <Edit2 className="w-4 h-4 mr-1" />
                      Edit Profile
                    </Button>
                  )}
                </div>

                {/* Profile Fields */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name" className="flex items-center gap-2 text-sm font-medium">
                      Name
                    </Label>
                    {isEditing ? (
                      <Input
                        id="name"
                        value={profileData.name}
                        onChange={(e) => handleInputChange('name', e.target.value)}
                      />
                    ) : (
                      <p className="text-foreground py-2">{profileData.name || 'Not set'}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email" className="flex items-center gap-2 text-sm font-medium">
                      <Mail className="w-4 h-4 text-muted-foreground" />
                      Email
                    </Label>
                    <p className="text-foreground py-2">{profileData.email || 'Not set'}</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone" className="flex items-center gap-2 text-sm font-medium">
                      <Phone className="w-4 h-4 text-muted-foreground" />
                      Phone
                    </Label>
                    {isEditing ? (
                      <Input
                        id="phone"
                        value={profileData.phone}
                        onChange={(e) => handleInputChange('phone', e.target.value)}
                        placeholder="Enter your phone number"
                      />
                    ) : (
                      <p className="text-foreground py-2">{profileData.phone || 'Not set'}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="location" className="flex items-center gap-2 text-sm font-medium">
                      <MapPin className="w-4 h-4 text-muted-foreground" />
                      Location
                    </Label>
                    {isEditing ? (
                      <Input
                        id="location"
                        value={profileData.location}
                        onChange={(e) => handleInputChange('location', e.target.value)}
                        placeholder="Enter your city"
                      />
                    ) : (
                      <p className="text-foreground py-2">{profileData.location || 'Not set'}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bio" className="text-sm font-medium">
                      Bio
                    </Label>
                    {isEditing ? (
                      <Textarea
                        id="bio"
                        value={profileData.bio}
                        onChange={(e) => handleInputChange('bio', e.target.value)}
                        placeholder="Tell us about yourself"
                        rows={3}
                      />
                    ) : (
                      <p className="text-foreground py-2">{profileData.bio || 'Not set'}</p>
                    )}
                  </div>
                </div>

                {!user && (
                  <div className="text-center pt-4">
                    <p className="text-muted-foreground text-sm mb-2">Login to save your profile</p>
                    <Button onClick={() => navigate('/auth')}>Login</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings">
            <div className="space-y-4">
              {/* Notifications Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Bell className="w-5 h-5" />
                    Notifications
                  </CardTitle>
                  <CardDescription>Manage how you receive notifications</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Email Notifications</p>
                      <p className="text-sm text-muted-foreground">Receive updates via email</p>
                    </div>
                    <Switch
                      checked={settings.emailNotifications}
                      onCheckedChange={() => handleSettingChange('emailNotifications')}
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Push Notifications</p>
                      <p className="text-sm text-muted-foreground">Receive push notifications</p>
                    </div>
                    <Switch
                      checked={settings.pushNotifications}
                      onCheckedChange={() => handleSettingChange('pushNotifications')}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Appearance Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    {settings.darkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                    Appearance
                  </CardTitle>
                  <CardDescription>Customize how the app looks</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Dark Mode</p>
                      <p className="text-sm text-muted-foreground">Use dark theme</p>
                    </div>
                    <Switch
                      checked={settings.darkMode}
                      onCheckedChange={() => handleSettingChange('darkMode')}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Security Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Shield className="w-5 h-5" />
                    Security
                  </CardTitle>
                  <CardDescription>Manage your account security</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Two-Factor Authentication</p>
                      <p className="text-sm text-muted-foreground">Add an extra layer of security</p>
                    </div>
                    <Switch
                      checked={settings.twoFactorAuth}
                      onCheckedChange={() => handleSettingChange('twoFactorAuth')}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Sign Out */}
              {user && (
                <Card>
                  <CardContent className="pt-6">
                    <Button variant="outline" className="w-full justify-start gap-2" onClick={handleLogout}>
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Profile;
