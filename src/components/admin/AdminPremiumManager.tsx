import { useState, useEffect } from 'react';
import {
  Crown, Gift, Loader2, Pause, Play, RefreshCw, Search, Shield, ToggleLeft, ToggleRight, Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import ExportDropdown from './ExportDropdown';
import { adminExportConfigs } from '@/lib/adminExportConfig';

type PremiumOrder = {
  id: string;
  user_id: string;
  plan_id: string;
  amount: number;
  status: string;
  provider: string;
  provider_payment_id: string | null;
  duration_days: number;
  paid_at: string | null;
  expires_at: string | null;
  created_at: string;
  is_paused: boolean;
  paused_at: string | null;
  remaining_days: number | null;
};

const formatDate = (d: string) =>
  new Date(d).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

const AdminPremiumManager = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [globalFree, setGlobalFree] = useState(false);
  const [globalFreeLoading, setGlobalFreeLoading] = useState(true);
  const [togglingGlobal, setTogglingGlobal] = useState(false);

  const [orders, setOrders] = useState<PremiumOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [grantUserId, setGrantUserId] = useState('');
  const [grantDuration, setGrantDuration] = useState('30');
  const [granting, setGranting] = useState(false);

  const [search, setSearch] = useState('');

  // Admin-managed free-tier limits
  const [limitMessages, setLimitMessages] = useState('5');
  const [limitPosts, setLimitPosts] = useState('2');
  const [limitContacts, setLimitContacts] = useState('2');
  const [limitsLoading, setLimitsLoading] = useState(true);
  const [savingLimits, setSavingLimits] = useState(false);

  const fetchLimits = async () => {
    setLimitsLoading(true);
    const { data } = await (supabase as any)
      .from('admin_premium_settings')
      .select('setting_key, setting_value')
      .in('setting_key', ['free_message_limit', 'free_post_limit', 'free_contact_limit']);
    const map: Record<string, string> = {};
    (data || []).forEach((r: any) => { map[r.setting_key] = r.setting_value; });
    setLimitMessages(map.free_message_limit ?? '5');
    setLimitPosts(map.free_post_limit ?? '2');
    setLimitContacts(map.free_contact_limit ?? '2');
    setLimitsLoading(false);
  };

  const saveLimits = async () => {
    if (!user) return;
    setSavingLimits(true);
    const updates = [
      { setting_key: 'free_message_limit', setting_value: String(Math.max(0, parseInt(limitMessages) || 0)) },
      { setting_key: 'free_post_limit', setting_value: String(Math.max(0, parseInt(limitPosts) || 0)) },
      { setting_key: 'free_contact_limit', setting_value: String(Math.max(0, parseInt(limitContacts) || 0)) },
    ];
    for (const u of updates) {
      await (supabase as any)
        .from('admin_premium_settings')
        .update({ setting_value: u.setting_value, updated_at: new Date().toISOString(), updated_by: user.id })
        .eq('setting_key', u.setting_key);
    }
    setSavingLimits(false);
    toast({ title: 'Free-tier limits saved', description: 'New limits apply immediately for free users.' });
  };


  // User search for grant section
  const [allUsers, setAllUsers] = useState<{ user_id: string; name: string | null; phone: string | null; avatar_url: string | null }[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [usersLoading, setUsersLoading] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [selectedUser, setSelectedUser] = useState<{ user_id: string; name: string | null } | null>(null);

  // Fetch global free setting
  const fetchGlobalFree = async () => {
    setGlobalFreeLoading(true);
    const { data } = await (supabase as any)
      .from('admin_premium_settings')
      .select('setting_value')
      .eq('setting_key', 'global_free_premium')
      .maybeSingle();
    setGlobalFree(data?.setting_value === 'true');
    setGlobalFreeLoading(false);
  };

  // Toggle global free
  const toggleGlobalFree = async () => {
    if (!user) return;
    setTogglingGlobal(true);
    const newValue = !globalFree;
    const { error } = await (supabase as any)
      .from('admin_premium_settings')
      .update({ setting_value: String(newValue), updated_at: new Date().toISOString(), updated_by: user.id })
      .eq('setting_key', 'global_free_premium');

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      setGlobalFree(newValue);
      toast({
        title: newValue ? 'Global Free Premium Enabled' : 'Global Free Premium Disabled',
        description: newValue
          ? 'All users now have Pro access for free.'
          : 'Free premium access has been revoked. Users need to purchase or redeem.',
      });
    }
    setTogglingGlobal(false);
  };

  // Fetch active premium orders
  const fetchOrders = async () => {
    setOrdersLoading(true);
    const { data } = await supabase
      .from('premium_orders')
      .select('*')
      .eq('status', 'paid')
      .order('expires_at', { ascending: false });
    setOrders((data || []) as PremiumOrder[]);
    setOrdersLoading(false);
  };

  // Pause/Resume
  const togglePause = async (orderId: string, action: 'pause' | 'resume') => {
    if (!user) return;
    setActionLoading(orderId);
    const { data, error } = await (supabase as any).rpc('admin_toggle_premium_pause', {
      _order_id: orderId,
      _admin_user_id: user.id,
      _action: action,
    });

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      const result = data as { success: boolean; error?: string; action?: string };
      if (result.success) {
        toast({ title: `Plan ${action === 'pause' ? 'paused' : 'resumed'}` });
        fetchOrders();
      } else {
        toast({ title: 'Failed', description: result.error, variant: 'destructive' });
      }
    }
    setActionLoading(null);
  };

  // Grant free premium
  const handleGrant = async () => {
    if (!user || !grantUserId.trim()) return;
    setGranting(true);
    const { data, error } = await (supabase as any).rpc('admin_grant_free_premium', {
      _target_user_id: grantUserId.trim(),
      _duration_days: parseInt(grantDuration),
      _admin_user_id: user.id,
    });

    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      const result = data as { success: boolean; error?: string; expires_at?: string };
      if (result.success) {
        toast({
          title: 'Pro access granted!',
          description: `Expires: ${result.expires_at ? formatDate(result.expires_at) : 'N/A'}`,
        });
        setGrantUserId('');
        setSelectedUser(null);
        fetchOrders();
      } else {
        toast({ title: 'Failed', description: result.error, variant: 'destructive' });
      }
    }
    setGranting(false);
  };

  // Fetch users for grant section
  const fetchUsers = async (q: string) => {
    setUsersLoading(true);
    let query = supabase.from('profiles').select('user_id, name, phone, avatar_url').order('created_at', { ascending: false }).limit(50);
    if (q.trim()) {
      query = query.or(`name.ilike.%${q}%,phone.ilike.%${q}%,user_id.eq.${q.length === 36 ? q : '00000000-0000-0000-0000-000000000000'}`);
    }
    const { data } = await query;
    setAllUsers((data || []) as any);
    setUsersLoading(false);
  };

  useEffect(() => {
    fetchUsers(userSearch);
  }, [userSearch]);

  const handleSelectUser = (u: { user_id: string; name: string | null }) => {
    setSelectedUser(u);
    setGrantUserId(u.user_id);
    setShowUserDropdown(false);
    setUserSearch('');
  };

  useEffect(() => {
    fetchGlobalFree();
    fetchOrders();
    fetchLimits();
  }, []);

  const filtered = orders.filter((o) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return o.user_id.toLowerCase().includes(s) || o.provider.includes(s) || o.plan_id.includes(s);
  });

  const isExpired = (o: PremiumOrder) => o.expires_at && new Date(o.expires_at) < new Date();

  return (
    <div className="space-y-6">
      {/* Global Free Premium Toggle */}
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Global Free Premium
          </CardTitle>
          <CardDescription>
            Enable this to give all users free Pro access — no payment or coins required.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {globalFree ? (
                <ToggleRight className="w-6 h-6 text-green-500" />
              ) : (
                <ToggleLeft className="w-6 h-6 text-muted-foreground" />
              )}
              <div>
                <p className="font-semibold">{globalFree ? 'Active — All users have Pro' : 'Inactive — Normal premium rules apply'}</p>
                <p className="text-xs text-muted-foreground">Changes take effect immediately for all users.</p>
              </div>
            </div>
            {globalFreeLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Switch
                checked={globalFree}
                onCheckedChange={toggleGlobalFree}
                disabled={togglingGlobal}
              />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Free-tier Limits */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Free-tier Limits
          </CardTitle>
          <CardDescription>
            Set how much free users (tenants and buyers) can do before they need Homingo Pro.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {limitsLoading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label className="text-xs mb-1 block">Free messages (per user)</Label>
                <Input type="number" min={0} value={limitMessages} onChange={(e) => setLimitMessages(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Free property posts</Label>
                <Input type="number" min={0} value={limitPosts} onChange={(e) => setLimitPosts(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs mb-1 block">Free property contacts (lifetime)</Label>
                <Input type="number" min={0} value={limitContacts} onChange={(e) => setLimitContacts(e.target.value)} />
              </div>
              <div className="sm:col-span-3 flex justify-end">
                <Button onClick={saveLimits} disabled={savingLimits} className="gap-2">
                  {savingLimits ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                  Save limits
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Grant Free Premium to Specific User */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-primary" />
            Grant Free Pro Access
          </CardTitle>
          <CardDescription>Search and select a user to give free Pro access.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4">
            {/* User Search & Select */}
            <div className="relative">
              <Label className="text-xs mb-1 block">Select User</Label>
              {selectedUser ? (
                <div className="flex items-center justify-between p-3 rounded-lg border border-primary/30 bg-primary/5">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                      {selectedUser.name?.[0]?.toUpperCase() || 'U'}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{selectedUser.name || 'Unnamed'}</p>
                      <p className="text-[11px] text-muted-foreground font-mono">{selectedUser.user_id.slice(0, 20)}...</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => { setSelectedUser(null); setGrantUserId(''); }}>Change</Button>
                </div>
              ) : (
                <div>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search by name, phone, or user ID..."
                      value={userSearch}
                      onChange={(e) => { setUserSearch(e.target.value); setShowUserDropdown(true); }}
                      onFocus={() => setShowUserDropdown(true)}
                      className="pl-10"
                    />
                  </div>
                  {showUserDropdown && (
                    <div className="absolute z-20 mt-1 w-full max-h-60 overflow-y-auto bg-card border border-border rounded-lg shadow-lg">
                      {usersLoading ? (
                        <div className="flex items-center justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
                      ) : allUsers.length === 0 ? (
                        <p className="text-center text-sm text-muted-foreground py-4">No users found</p>
                      ) : (
                        allUsers.map((u) => (
                          <button
                            key={u.user_id}
                            onClick={() => handleSelectUser(u)}
                            className="w-full flex items-center gap-3 p-3 hover:bg-muted transition-colors text-left border-b border-border last:border-0"
                          >
                            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0">
                              {u.name?.[0]?.toUpperCase() || 'U'}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate">{u.name || 'Unnamed User'}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {u.phone || 'No phone'} · <span className="font-mono">{u.user_id.slice(0, 16)}...</span>
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="w-full sm:w-40">
                <Label className="text-xs mb-1 block">Duration</Label>
                <Select value={grantDuration} onValueChange={setGrantDuration}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">7 Days</SelectItem>
                    <SelectItem value="15">15 Days</SelectItem>
                    <SelectItem value="30">30 Days</SelectItem>
                    <SelectItem value="90">90 Days</SelectItem>
                    <SelectItem value="365">1 Year</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button onClick={handleGrant} disabled={granting || !grantUserId.trim()} className="gap-2">
                  {granting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4" />}
                  Grant Pro to {selectedUser?.name?.split(' ')[0] || 'User'}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Active Premium Orders with Pause/Resume */}
      <div className="flex flex-col sm:flex-row justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by user ID..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        <div className="flex gap-2">
          <ExportDropdown data={filtered} filename="premium_orders" columns={adminExportConfigs.payments} title="Premium Orders" />
          <Button variant="outline" size="sm" onClick={fetchOrders} disabled={ordersLoading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${ordersLoading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" /> Active Premium Plans ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {ordersLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No active premium orders</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User ID</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Verified</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Days Left</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((o) => {
                    const daysLeft = o.expires_at && !o.is_paused
                      ? Math.max(0, Math.ceil((new Date(o.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
                      : o.is_paused ? o.remaining_days : 0;
                    const isVerified = o.status === 'paid' && (o.provider_payment_id || o.provider === 'coin_redemption' || o.provider === 'admin_grant');
                    const isCoinRedeemed = o.provider === 'coin_redemption';
                    const isAdminGranted = o.provider === 'admin_grant';
                    const isRazorpay = o.provider === 'razorpay';

                    return (
                      <TableRow key={o.id} className={o.is_paused ? 'opacity-60' : ''}>
                        <TableCell className="text-xs font-mono">{o.user_id.slice(0, 12)}...</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs capitalize">{o.provider.replace('_', ' ')}</Badge>
                        </TableCell>
                        <TableCell>
                          {isCoinRedeemed ? (
                            <Badge className="bg-purple-500/10 text-purple-600 border-purple-200 text-xs">🪙 Coin Redeemed</Badge>
                          ) : isAdminGranted ? (
                            <Badge className="bg-blue-500/10 text-blue-600 border-blue-200 text-xs">🎁 Admin Grant</Badge>
                          ) : isRazorpay ? (
                            <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-200 text-xs">💳 Payment</Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs">Other</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {isVerified ? (
                            <Badge className="bg-green-500/10 text-green-600 border-green-200 text-xs">✅ Verified</Badge>
                          ) : (
                            <Badge className="bg-red-500/10 text-red-600 border-red-200 text-xs">❌ Unverified</Badge>
                          )}
                        </TableCell>
                        <TableCell>{o.duration_days}d</TableCell>
                        <TableCell>
                          {isExpired(o) ? (
                            <span className="text-xs text-destructive font-semibold">0 days</span>
                          ) : (
                            <span className={`text-xs font-semibold ${(daysLeft ?? 0) <= 3 ? 'text-amber-600' : 'text-green-600'}`}>
                              {daysLeft} day{daysLeft !== 1 ? 's' : ''}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {o.is_paused ? (
                            <Badge className="bg-amber-500/10 text-amber-600 border-amber-200">
                              <Pause className="w-3 h-3 mr-1" /> Paused ({o.remaining_days}d left)
                            </Badge>
                          ) : isExpired(o) ? (
                            <Badge variant="destructive">Expired</Badge>
                          ) : (
                            <Badge className="bg-green-500/10 text-green-600 border-green-200">
                              <Play className="w-3 h-3 mr-1" /> Active
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {o.expires_at ? formatDate(o.expires_at) : '-'}
                        </TableCell>
                        <TableCell>
                          {!isExpired(o) && (
                            <Button
                              variant={o.is_paused ? 'default' : 'outline'}
                              size="sm"
                              className="gap-1"
                              disabled={actionLoading === o.id}
                              onClick={() => togglePause(o.id, o.is_paused ? 'resume' : 'pause')}
                            >
                              {actionLoading === o.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : o.is_paused ? (
                                <><Play className="w-3 h-3" /> Resume</>
                              ) : (
                                <><Pause className="w-3 h-3" /> Pause</>
                              )}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminPremiumManager;
