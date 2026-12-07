import { useState, useEffect } from 'react';
import {
  ArrowLeft, MessageSquare, MapPin, Wallet, Clock, Loader2, RefreshCw,
  Crown, Star, GripVertical, Settings2, Eye, Users, BarChart3, Bell,
  Shield, Search, Ban, UserCheck, Trash2, Home, Building2, AlertTriangle,
  EyeOff, CheckCircle, XCircle, Send, TrendingUp, Activity, FileText,
  CreditCard, Megaphone, Download, CheckSquare, Edit, Plus, Image as ImageIcon, UserPlus, Reply, Bot, X, Mail
} from 'lucide-react';
import { adminExportConfigs } from '@/lib/adminExportConfig';
import ExportDropdown from '@/components/admin/ExportDropdown';
import AdminPayments from '@/components/admin/AdminPayments';

import AdminPremiumManager from '@/components/admin/AdminPremiumManager';
import AdminAnalytics from '@/components/admin/AdminAnalytics';
import AdminFeaturedProperties from '@/components/admin/AdminFeaturedProperties';
import AdminAIConversations from '@/components/admin/AdminAIConversations';
import AdminPromotions from '@/components/admin/AdminPromotions';
import AdminPropertyFeedback from '@/components/admin/AdminPropertyFeedback';
import AdminPropertyAlerts from '@/components/admin/AdminPropertyAlerts';
import AdminEmailSubscribers from '@/components/admin/AdminEmailSubscribers';
import SecurityCenter from '@/components/admin/SecurityCenter';
import { useNavigate } from 'react-router-dom';
import { isAdminEmail } from '@/lib/admin';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import Header from '@/components/Header';
import { useToast } from '@/hooks/use-toast';
import LocationAutocompleteInput from '@/components/LocationAutocompleteInput';

// Types
type UserProfile = {
  user_id: string;
  name: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  location: string | null;
  bio: string | null;
  phone_verified: boolean | null;
};

type UserWithRole = UserProfile & {
  role?: string;
  trust_level?: string;
  is_suspended?: boolean;
  total_posts?: number;
  total_reports_received?: number;
};

type ListerUser = Pick<UserProfile, 'user_id' | 'name' | 'phone'>;
const PHONE_ONLY_LISTER = 'new-phone-only';
const PG_PROPERTY_TYPE_OPTIONS = [
  { value: 'pg_boys', label: 'Boys PG', tenantType: 'boys' },
  { value: 'pg_girls', label: 'Girls PG', tenantType: 'girls' },
  { value: 'pg_co_living', label: 'Co-living', tenantType: 'co_living' },
];

const normalizePgTenantType = (tenantType: string | null) => {
  const normalized = tenantType?.toLowerCase();
  if (normalized === 'male') return 'boys';
  if (normalized === 'female') return 'girls';
  if (normalized === 'co-living' || normalized === 'coliving') return 'co_living';
  return PG_PROPERTY_TYPE_OPTIONS.find((option) => option.tenantType === normalized)?.tenantType || '';
};

const isPgPropertyType = (propertyType: string) =>
  propertyType.toLowerCase() === 'pg' ||
  PG_PROPERTY_TYPE_OPTIONS.some((option) => option.value === propertyType.toLowerCase());

const getPgPropertyType = (tenantType: string | null) => {
  const normalizedTenantType = normalizePgTenantType(tenantType);
  return PG_PROPERTY_TYPE_OPTIONS.find((option) => option.tenantType === normalizedTenantType)?.value || '';
};

type Property = {
  id: string;
  title: string;
  city: string;
  area: string;
  rent: number;
  property_type: string;
  status: string | null;
  user_id: string;
  created_at: string;
  report_count: number | null;
  is_hidden: boolean | null;
  images: string[] | null;
  description: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  sqft: number | null;
  furnishing: string | null;
  address: string | null;
  security_deposit: number | null;
  sharing_type: string | null;
  meal_included: string | null;
  room_type: string | null;
  tenant_type: string | null;
  available_date: string | null;
  facing: string | null;
  plot_area: string | null;
  star_rating: string | null;
  latitude: number | null;
  longitude: number | null;
};

type ChatLead = {
  id: string;
  requirement: string;
  budget: string;
  location: string;
  created_at: string;
};

type DashboardStats = {
  totalUsers: number;
  totalProperties: number;
  activeProperties: number;
  hiddenProperties: number;
  totalLeads: number;
  todayLeads: number;
  premiumUsers: number;
  reportedProperties: number;
};

const getAdminErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'An unexpected database error occurred.';
};

const normalizeIndianMobileDigits = (value: string) => {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('91') && (digits.length > 10 || value.trim().startsWith('+'))) {
    digits = digits.slice(2);
  }
  return digits.replace(/^0+/, '').slice(0, 10);
};

const IndianMobileField = ({
  id,
  label,
  value,
  onChange,
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) => (
  <div>
    <Label htmlFor={id}>
      {label}{required && <span className="text-destructive"> *</span>}
    </Label>
    <div className="flex">
      <span className="flex items-center rounded-l-lg border border-r-0 bg-muted px-3 text-sm text-muted-foreground">
        +91
      </span>
      <Input
        id={id}
        type="tel"
        inputMode="numeric"
        pattern="[6-9][0-9]{9}"
        autoComplete="tel-national"
        required={required}
        value={value}
        onChange={event => onChange(normalizeIndianMobileDigits(event.target.value))}
        placeholder="10-digit mobile number"
        className="rounded-l-none"
      />
    </div>
    <p className="mt-1 text-xs text-muted-foreground">Enter 10 digits; +91 is added automatically.</p>
  </div>
);

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);
  const [adminCheckError, setAdminCheckError] = useState<string | null>(null);

  // Grant Admin
  const [grantAdminEmail, setGrantAdminEmail] = useState('');
  const [grantingAdmin, setGrantingAdmin] = useState(false);
  const [adminCount, setAdminCount] = useState(0);

  // Dashboard
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0, totalProperties: 0, activeProperties: 0, hiddenProperties: 0,
    totalLeads: 0, todayLeads: 0, premiumUsers: 0, reportedProperties: 0,
  });
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  // Users
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [deletingUser, setDeletingUser] = useState<UserWithRole | null>(null);
  const [userDeleteLoading, setUserDeleteLoading] = useState(false);

  // User edit modal
  const [editingUser, setEditingUser] = useState<UserWithRole | null>(null);
  const [editUserForm, setEditUserForm] = useState({ name: '', phone: '', bio: '', location: '' });

  // Content
  const [properties, setProperties] = useState<Property[]>([]);
  const [propertiesLoading, setPropertiesLoading] = useState(false);
  const [propertyFilter, setPropertyFilter] = useState('all');
  const [propertySearch, setPropertySearch] = useState('');
  const [listerUsers, setListerUsers] = useState<ListerUser[]>([]);
  const [listerUsersLoading, setListerUsersLoading] = useState(false);
  const [listerUsersError, setListerUsersError] = useState<string | null>(null);
  const [listerUserSearch, setListerUserSearch] = useState('');

  // Property edit/add modal
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [addingProperty, setAddingProperty] = useState(false);
  const [propertyForm, setPropertyForm] = useState({
    title: '', city: '', area: '', rent: '', property_type: 'BHK',
    description: '', bedrooms: '0', bathrooms: '0', sqft: '',
    furnishing: '', address: '', user_id: '', security_deposit: '',
    sharing_type: '', meal_included: '', room_type: '', tenant_type: 'anyone',
    available_date: '', facing: '', plot_area: '', star_rating: '',
    owner_phone: '',
  });
  const [propertyImages, setPropertyImages] = useState<string[]>([]);
  const [propertyCoordinates, setPropertyCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Leads
  const [leads, setLeads] = useState<ChatLead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);

  // Notifications
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifImageUrl, setNotifImageUrl] = useState('');
  const [notifImageUploading, setNotifImageUploading] = useState(false);
  const [notifTarget, setNotifTarget] = useState('all');
  const [notifTargetUserId, setNotifTargetUserId] = useState('');
  const [notifUserSearch, setNotifUserSearch] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);
  const [sentNotifications, setSentNotifications] = useState<any[]>([]);
  const [sentNotifsLoading, setSentNotifsLoading] = useState(false);
  const [editingNotifId, setEditingNotifId] = useState<string | null>(null);
  const [editNotifTitle, setEditNotifTitle] = useState('');
  const [editNotifBody, setEditNotifBody] = useState('');
  const [replyingNotifId, setReplyingNotifId] = useState<string | null>(null);
  const [adminReplyText, setAdminReplyText] = useState('');
  const [adminMessage, setAdminMessage] = useState('');
  const [adminMessageTarget, setAdminMessageTarget] = useState('all');
  const [adminMessageTargetUserId, setAdminMessageTargetUserId] = useState('');
  const [adminMessageUserSearch, setAdminMessageUserSearch] = useState('');
  const [sendingAdminMessage, setSendingAdminMessage] = useState(false);

  // Bulk actions
  const [selectedProperties, setSelectedProperties] = useState<Set<string>>(new Set());

  // Editable stats
  const [editingStat, setEditingStat] = useState<string | null>(null);
  const [editStatValue, setEditStatValue] = useState('');
  const [statDetailOpen, setStatDetailOpen] = useState<string | null>(null);
  const [statDetailData, setStatDetailData] = useState<any[]>([]);
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [editingLeadField, setEditingLeadField] = useState<string | null>(null);
  const [editingLeadValue, setEditingLeadValue] = useState('');
  const [editingSummaryKey, setEditingSummaryKey] = useState<keyof DashboardStats | null>(null);
  const [editingSummaryValue, setEditingSummaryValue] = useState('');

  // Referrals & Withdrawals
  const [referralCodes, setReferralCodes] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [userCoins, setUserCoins] = useState<any[]>([]);
  const [scratchCards, setScratchCards] = useState<any[]>([]);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [refWithdrawLoading, setRefWithdrawLoading] = useState(false);
  const [refSearch, setRefSearch] = useState('');
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);

  // User preferences
  const [userPreferences, setUserPreferences] = useState<any[]>([]);
  const [prefsLoading, setPrefsLoading] = useState(false);

  // Featured properties
  const [featuredProps, setFeaturedProps] = useState<any[]>([]);
  const [featuredLoading, setFeaturedLoading] = useState(false);
  const [featuredPropertyId, setFeaturedPropertyId] = useState('');
  const [featuredOrder, setFeaturedOrder] = useState(0);
  const [featuredRow, setFeaturedRow] = useState(1);
  const [featuredCol, setFeaturedCol] = useState(1);
  const [premiumUsers, setPremiumUsers] = useState<any[]>([]);

  // Check admin role
  useEffect(() => {
    let active = true;
    const checkAdmin = async () => {
      if (!user) {
        setIsAdmin(false);
        setAdminChecked(true);
        return;
      }

      if (isAdminEmail(user.email)) {
        setIsAdmin(true);
        setAdminChecked(true);
        return;
      }

      try {
        const { data, error } = await supabase.rpc('has_role', { _user_id: user.id, _role: 'admin' });
        if (error) {
          console.error('Failed to check admin role:', error);
          if (active) setAdminCheckError('Admin access could not be verified. Please try again later.');
          return;
        }
        if (active) setIsAdmin(!!data);
      } catch (error) {
        console.error('Failed to check admin role:', error);
        if (active) setAdminCheckError('Admin access could not be verified. Please try again later.');
      } finally {
        if (active) setAdminChecked(true);
      }
    };
    void checkAdmin();

    return () => {
      active = false;
    };
  }, [user]);

  // Fetch dashboard stats
  const fetchStats = async () => {
    setStatsLoading(true);
    setStatsError(null);
    try {
      const [profilesRes, propertiesRes, leadsRes, premiumRes] = await Promise.all([
        supabase.from('profiles').select('user_id', { count: 'exact', head: true }),
        supabase.from('properties').select('id, status, is_hidden, report_count'),
        supabase.from('chat_leads').select('id, created_at'),
        supabase.from('premium_orders').select('user_id').eq('status', 'paid'),
      ]);

      const queryErrors = [
        profilesRes.error ? `users: ${profilesRes.error.message}` : null,
        propertiesRes.error ? `properties: ${propertiesRes.error.message}` : null,
        leadsRes.error ? `leads: ${leadsRes.error.message}` : null,
        premiumRes.error ? `premium orders: ${premiumRes.error.message}` : null,
      ].filter((message): message is string => message !== null);
      if (queryErrors.length > 0) {
        throw new Error(queryErrors.join('; '));
      }

      const props = propertiesRes.data || [];
      const allLeads = leadsRes.data || [];
      const today = new Date().toDateString();

      setStats({
        totalUsers: profilesRes.count || 0,
        totalProperties: props.length,
        activeProperties: props.filter(p => p.status === 'active' && !p.is_hidden).length,
        hiddenProperties: props.filter(p => p.is_hidden).length,
        totalLeads: allLeads.length,
        todayLeads: allLeads.filter(l => new Date(l.created_at).toDateString() === today).length,
        premiumUsers: new Set((premiumRes.data || []).map(b => b.user_id)).size,
        reportedProperties: props.filter(p => (p.report_count || 0) > 0).length,
      });
    } catch (err) {
      console.error('Stats error:', err);
      setStatsError(getAdminErrorMessage(err));
    } finally {
      setStatsLoading(false);
    }
  };

  // Fetch users
  const fetchUsers = async () => {
    setUsersLoading(true);
    try {
      const [profilesResult, rolesResult, trustsResult] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('user_roles').select('user_id, role'),
        supabase.from('user_trust').select('user_id, trust_level, is_suspended, total_posts, total_reports_received'),
      ]);
      if (profilesResult.error) throw profilesResult.error;
      const rolesTableMissing = rolesResult.error?.code === 'PGRST205' || rolesResult.error?.code === '42P01';
      const trustTableMissing = trustsResult.error?.code === 'PGRST205' || trustsResult.error?.code === '42P01';
      if (rolesResult.error && !rolesTableMissing) throw rolesResult.error;
      if (trustsResult.error && !trustTableMissing) throw trustsResult.error;

      if (rolesTableMissing || trustTableMissing) {
        console.warn('User role/trust metadata is unavailable; displaying profiles with default metadata.');
        toast({
          title: 'Some user details are unavailable',
          description: 'Users are shown, but role and trust information requires the missing metadata tables.',
          variant: 'destructive',
        });
      }

      const roleMap = new Map((rolesResult.data || []).map(r => [r.user_id, r.role]));
      const trustMap = new Map((trustsResult.data || []).map(t => [t.user_id, t]));

      const combined: UserWithRole[] = (profilesResult.data || []).map(p => ({
        ...p,
        role: roleMap.get(p.user_id) || 'tenant',
        trust_level: trustMap.get(p.user_id)?.trust_level || 'new',
        is_suspended: trustMap.get(p.user_id)?.is_suspended || false,
        total_posts: trustMap.get(p.user_id)?.total_posts || 0,
        total_reports_received: trustMap.get(p.user_id)?.total_reports_received || 0,
      }));

      setUsers(combined);
    } catch (err) {
      console.error('Users error:', err);
      toast({
        title: 'Could not load users',
        description: getAdminErrorMessage(err),
        variant: 'destructive',
      });
    } finally {
      setUsersLoading(false);
    }
  };

  const fetchListerUsers = async () => {
    setListerUsersLoading(true);
    setListerUsersError(null);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, name, phone')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setListerUsers(data || []);
    } catch (error) {
      const message = getAdminErrorMessage(error);
      console.error('Lister users error:', error);
      setListerUsersError(message);
      toast({ title: 'Could not load users', description: message, variant: 'destructive' });
    } finally {
      setListerUsersLoading(false);
    }
  };

  // Fetch properties
  const fetchProperties = async () => {
    setPropertiesLoading(true);
    try {
      const { data, error } = await supabase.from('properties').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setProperties(data || []);
    } catch (err) {
      console.error('Properties error:', err);
      toast({
        title: 'Could not load properties',
        description: getAdminErrorMessage(err),
        variant: 'destructive',
      });
    } finally {
      setPropertiesLoading(false);
    }
  };

  // Fetch leads
  const fetchLeads = async () => {
    setLeadsLoading(true);
    try {
      const { data, error } = await supabase.from('chat_leads').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setLeads(data || []);
    } catch (err) {
      console.error('Leads error:', err);
      toast({
        title: 'Could not load leads',
        description: getAdminErrorMessage(err),
        variant: 'destructive',
      });
    } finally {
      setLeadsLoading(false);
    }
  };

  // Fetch user preferences
  const fetchUserPreferences = async () => {
    setPrefsLoading(true);
    try {
      const { data, error } = await supabase.from('user_preferences').select('*').order('updated_at', { ascending: false });
      if (error) throw error;
      setUserPreferences(data || []);
    } catch (err) {
      console.error('User preferences error:', err);
      toast({
        title: 'Could not load user preferences',
        description: getAdminErrorMessage(err),
        variant: 'destructive',
      });
    } finally {
      setPrefsLoading(false);
    }
  };

  // Fetch featured properties
  const fetchFeaturedProps = async () => {
    setFeaturedLoading(true);
    try {
      const [featRes, premRes] = await Promise.all([
        supabase.from('featured_properties').select('*, properties(id, title, city, area, rent, user_id, property_type, images)').order('display_order', { ascending: true }),
        supabase.from('premium_orders').select('*').eq('status', 'paid').order('created_at', { ascending: false }),
      ]);
      if (featRes.error) throw featRes.error;
      if (premRes.error) throw premRes.error;
      setFeaturedProps(featRes.data || []);
      setPremiumUsers(premRes.data || []);
    } catch (err) {
      console.error('Featured properties error:', err);
      toast({
        title: 'Could not load featured or premium data',
        description: getAdminErrorMessage(err),
        variant: 'destructive',
      });
    } finally {
      setFeaturedLoading(false);
    }
  };

  const handleAddFeatured = async () => {
    if (!featuredPropertyId.trim()) return;
    const { error } = await supabase.from('featured_properties').insert({
      property_id: featuredPropertyId.trim(),
      display_order: featuredOrder,
      row_position: featuredRow,
      column_position: featuredCol,
      source: 'admin',
    });
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Property added to featured!' });
      setFeaturedPropertyId('');
      setFeaturedOrder(0);
      setFeaturedRow(1);
      setFeaturedCol(1);
      fetchFeaturedProps();
    }
  };

  const handleRemoveFeatured = async (id: string) => {
    await supabase.from('featured_properties').delete().eq('id', id);
    toast({ title: 'Removed from featured' });
    fetchFeaturedProps();
  };

  const handleUpdateFeaturedOrder = async (id: string, order: number, row: number, col: number) => {
    await supabase.from('featured_properties').update({ display_order: order, row_position: row, column_position: col }).eq('id', id);
    toast({ title: 'Position updated' });
    fetchFeaturedProps();
  };

  const fetchReferralData = async () => {
    setRefWithdrawLoading(true);
    try {
      const [codesRes, withdrawRes, coinsRes, scratchRes, referralsRes] = await Promise.all([
        supabase.from('referral_codes').select('*').order('created_at', { ascending: false }),
        supabase.from('withdrawal_requests').select('*').order('created_at', { ascending: false }),
        supabase.from('user_coins').select('*').order('balance', { ascending: false }),
        supabase.from('daily_scratch_cards').select('*').order('created_at', { ascending: false }).limit(100),
        supabase.from('referrals').select('*').order('created_at', { ascending: false }),
      ]);
      const failedQuery = [
        codesRes.error ? `referral codes: ${codesRes.error.message}` : null,
        withdrawRes.error ? `withdrawals: ${withdrawRes.error.message}` : null,
        coinsRes.error ? `coins: ${coinsRes.error.message}` : null,
        scratchRes.error ? `scratch cards: ${scratchRes.error.message}` : null,
        referralsRes.error ? `referrals: ${referralsRes.error.message}` : null,
      ].filter((message): message is string => message !== null);
      if (failedQuery.length > 0) throw new Error(failedQuery.join('; '));

      setReferralCodes(codesRes.data || []);
      setWithdrawals(withdrawRes.data || []);
      setUserCoins(coinsRes.data || []);
      setScratchCards(scratchRes.data || []);
      setReferrals(referralsRes.data || []);
    } catch (err) {
      console.error('Referral data error:', err);
      toast({
        title: 'Could not load referral data',
        description: getAdminErrorMessage(err),
        variant: 'destructive',
      });
    } finally {
      setRefWithdrawLoading(false);
    }
  };

  const handleWithdrawalAction = async (id: string, status: 'approved' | 'rejected') => {
    try {
      const { error } = await supabase.from('withdrawal_requests').update({ status, processed_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
      
      // Notify the user
      const withdrawal = withdrawals.find(w => w.id === id);
      if (withdrawal) {
        await supabase.from('user_notifications').insert({
          user_id: withdrawal.user_id,
          title: status === 'approved' ? '✅ Withdrawal Approved' : '❌ Withdrawal Rejected',
          body: status === 'approved' 
            ? `Your withdrawal of ₹${withdrawal.amount} to UPI ${withdrawal.upi_id} has been approved. Payment will be sent shortly.`
            : `Your withdrawal of ₹${withdrawal.amount} has been rejected.`,
          data: { type: 'withdrawal_update', withdrawal_id: id, status },
        });
      }
      
      toast({ title: `Withdrawal ${status}` });
      fetchReferralData();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleMarkAsSent = async (id: string) => {
    try {
      const { error } = await supabase.from('withdrawal_requests').update({ status: 'sent', processed_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
      
      const withdrawal = withdrawals.find(w => w.id === id);
      if (withdrawal) {
        await supabase.from('user_notifications').insert({
          user_id: withdrawal.user_id,
          title: '💰 Payment Sent!',
          body: `₹${withdrawal.amount} has been sent to your UPI ID ${withdrawal.upi_id}. Please check your bank account.`,
          data: { type: 'withdrawal_sent', withdrawal_id: id },
        });
      }
      
      toast({ title: 'Marked as sent & user notified!' });
      fetchReferralData();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  useEffect(() => {
    if (isAdmin) { fetchStats(); fetchLeads(); }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin && activeTab === 'users') { fetchUsers(); fetchAdminCount(); }
    if (isAdmin && activeTab === 'content') fetchProperties();
    if (isAdmin && activeTab === 'notifications') { fetchUsers(); fetchSentNotifications(); }
    if (isAdmin && activeTab === 'referrals') fetchReferralData();
  }, [isAdmin, activeTab]);

  // ========== User Actions ==========
  const handleUpdateRole = async (userId: string, newRole: string) => {
    try {
      const { error } = await supabase.from('user_roles').update({ role: newRole as any }).eq('user_id', userId);
      if (error) throw error;
      toast({ title: 'Role updated', description: `User role changed to ${newRole}` });
      fetchUsers();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleBlockUser = async (userId: string, block: boolean) => {
    try {
      // Check if user_trust row exists
      const { data: existing } = await supabase.from('user_trust').select('id').eq('user_id', userId).maybeSingle();
      if (existing) {
        await supabase.from('user_trust').update({
          is_suspended: block,
          suspension_reason: block ? 'Blocked by admin' : null,
          suspended_until: block ? null : null,
        }).eq('user_id', userId);
      } else {
        await supabase.from('user_trust').insert({
          user_id: userId,
          is_suspended: block,
          suspension_reason: block ? 'Blocked by admin' : null,
        });
      }
      toast({ title: block ? 'User blocked' : 'User unblocked' });
      fetchUsers();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const openEditUser = (u: UserWithRole) => {
    setEditingUser(u);
    setEditUserForm({
      name: u.name || '',
      phone: u.phone || '',
      bio: u.bio || '',
      location: u.location || '',
    });
  };

  const handleSaveUser = async () => {
    if (!editingUser) return;
    try {
      const { error } = await supabase.from('profiles').update({
        name: editUserForm.name || null,
        phone: editUserForm.phone || null,
        bio: editUserForm.bio || null,
        location: editUserForm.location || null,
      }).eq('user_id', editingUser.user_id);
      if (error) throw error;
      toast({ title: 'User profile updated' });
      setEditingUser(null);
      fetchUsers();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;

    setUserDeleteLoading(true);
    try {
      const { error } = await supabase.functions.invoke('admin-delete-user', {
        body: { targetUserId: deletingUser.user_id },
      });
      if (error) {
        const context = 'context' in error ? error.context : null;
        if (context instanceof Response) {
          const responseBody: unknown = await context.json();
          if (typeof responseBody === 'object' && responseBody !== null && 'error' in responseBody && typeof responseBody.error === 'string') {
            throw new Error(responseBody.error);
          }
        }
        throw error;
      }

      toast({
        title: 'User account deleted',
        description: `${deletingUser.name || 'The user'} and their profile have been permanently removed.`,
      });
      setUsers(currentUsers => currentUsers.filter(currentUser => currentUser.user_id !== deletingUser.user_id));
      setDeletingUser(null);
      void fetchStats();
    } catch (err) {
      console.error('User deletion error:', err);
      toast({
        title: 'Could not delete user',
        description: getAdminErrorMessage(err),
        variant: 'destructive',
      });
    } finally {
      setUserDeleteLoading(false);
    }
  };

  // ========== Property Actions ==========
  const handleTogglePropertyVisibility = async (propertyId: string, hide: boolean) => {
    try {
      const { error } = await supabase.from('properties').update({
        is_hidden: hide, hidden_reason: hide ? 'Hidden by admin' : null,
      }).eq('id', propertyId);
      if (error) throw error;
      toast({ title: hide ? 'Property hidden' : 'Property visible' });
      fetchProperties();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleDeleteProperty = async (propertyId: string) => {
    if (!confirm('Are you sure you want to delete this property?')) return;
    try {
      const { error } = await supabase.from('properties').delete().eq('id', propertyId);
      if (error) throw error;
      toast({ title: 'Property deleted' });
      fetchProperties();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const openEditProperty = async (p: Property) => {
    setEditingProperty(p);
    setAddingProperty(false);
    // Fetch owner phone from profiles
    let ownerPhone = '';
    const { data: profile } = await supabase.from('profiles').select('phone').eq('user_id', p.user_id).maybeSingle();
    if (profile?.phone) ownerPhone = normalizeIndianMobileDigits(profile.phone);
    const isLegacyPg = p.property_type.toLowerCase() === 'pg';
    const normalizedPgTenantType = normalizePgTenantType(p.tenant_type);
    setPropertyForm({
      title: p.title, city: p.city, area: p.area, rent: String(p.rent),
      property_type: isLegacyPg ? getPgPropertyType(p.tenant_type) : p.property_type, description: p.description || '',
      bedrooms: String(p.bedrooms || 0), bathrooms: String(p.bathrooms || 0),
      sqft: String(p.sqft || ''), furnishing: p.furnishing || '',
      address: p.address || '', user_id: p.user_id,
      security_deposit: String(p.security_deposit || ''),
      sharing_type: p.sharing_type || '', meal_included: p.meal_included || '',
      room_type: p.room_type || '',
      tenant_type: isLegacyPg
        ? normalizedPgTenantType
        : p.tenant_type || 'anyone',
      available_date: p.available_date || '', facing: p.facing || '',
      plot_area: p.plot_area || '', star_rating: p.star_rating || '',
      owner_phone: ownerPhone,
    });
    setPropertyImages(p.images || []);
    setPropertyCoordinates(
      typeof p.latitude === 'number' && typeof p.longitude === 'number'
        ? { lat: p.latitude, lng: p.longitude }
        : null,
    );
  };

  const openAddProperty = () => {
    setEditingProperty(null);
    setAddingProperty(true);
    setPropertyForm({
      title: '', city: '', area: '', rent: '', property_type: 'BHK',
      description: '', bedrooms: '0', bathrooms: '0', sqft: '',
      furnishing: '', address: '', user_id: '', security_deposit: '',
      sharing_type: '', meal_included: '', room_type: '', tenant_type: 'anyone',
      available_date: '', facing: '', plot_area: '', star_rating: '',
      owner_phone: '',
    });
    setPropertyImages([]);
    setPropertyCoordinates(null);
    setListerUserSearch('');
    if (listerUsers.length === 0 && !listerUsersLoading) {
      void fetchListerUsers();
    }
  };

  const handleSaveProperty = async () => {
    if (!propertyForm.title || !propertyForm.city || !propertyForm.area || !propertyForm.rent) {
      toast({ title: 'Fill required fields', description: 'Title, city, area, and rent are required', variant: 'destructive' });
      return;
    }
    if (!propertyForm.property_type || propertyForm.property_type.toLowerCase() === 'pg') {
      toast({ title: 'Select property type', description: 'Choose a property type before saving.', variant: 'destructive' });
      return;
    }
    if (isPhoneOnlyLister && !propertyForm.owner_phone) {
      toast({
        title: 'Mobile number required',
        description: 'Enter the new member’s 10-digit mobile number.',
        variant: 'destructive',
      });
      return;
    }
    if (propertyForm.owner_phone && !/^[6-9]\d{9}$/.test(propertyForm.owner_phone)) {
      toast({
        title: 'Invalid owner mobile number',
        description: 'Enter a valid 10-digit Indian mobile number after +91.',
        variant: 'destructive',
      });
      return;
    }

    const selectedPgType = PG_PROPERTY_TYPE_OPTIONS.find((option) => option.value === propertyForm.property_type.toLowerCase());
    const payload: any = {
      title: propertyForm.title,
      city: propertyForm.city,
      area: propertyForm.area,
      rent: parseInt(propertyForm.rent),
      property_type: selectedPgType ? 'PG' : propertyForm.property_type,
      description: propertyForm.description || null,
      bedrooms: parseInt(propertyForm.bedrooms) || 0,
      bathrooms: parseInt(propertyForm.bathrooms) || 0,
      sqft: parseInt(propertyForm.sqft) || null,
      furnishing: propertyForm.furnishing || null,
      address: propertyForm.address || null,
      images: propertyImages,
      security_deposit: propertyForm.security_deposit ? parseInt(propertyForm.security_deposit) : null,
      sharing_type: propertyForm.sharing_type || null,
      meal_included: propertyForm.meal_included || null,
      room_type: propertyForm.room_type || null,
      tenant_type: selectedPgType?.tenantType || propertyForm.tenant_type || 'anyone',
      available_date: propertyForm.available_date || null,
      facing: propertyForm.facing || null,
      plot_area: propertyForm.plot_area || null,
      star_rating: propertyForm.star_rating || null,
      latitude: propertyCoordinates?.lat ?? null,
      longitude: propertyCoordinates?.lng ?? null,
    };
    if (propertyForm.owner_phone) {
      payload.contact_phone = `+91${propertyForm.owner_phone}`;
    }

    try {
      if (editingProperty) {
        const { error } = await supabase.from('properties').update(payload).eq('id', editingProperty.id);
        if (error) throw error;
        // Update owner phone if changed
        if (propertyForm.owner_phone) {
          await supabase.from('profiles').update({ phone: `+91${propertyForm.owner_phone}` }).eq('user_id', editingProperty.user_id);
        }
        toast({ title: 'Property updated' });
      } else {
        const propertyUserId = isPhoneOnlyLister ? user?.id : propertyForm.user_id;
        if (!propertyUserId) {
          toast({ title: 'Select a user', description: 'Choose the lister (user) for this property', variant: 'destructive' });
          return;
        }
        const { error } = await supabase.from('properties').insert({ ...payload, user_id: propertyUserId });
        if (error) throw error;
        // Update owner phone if provided
        if (propertyForm.owner_phone && !isPhoneOnlyLister) {
          await supabase.from('profiles').update({ phone: `+91${propertyForm.owner_phone}` }).eq('user_id', propertyForm.user_id);
        }
        toast({ title: 'Property added' });
      }
      setEditingProperty(null);
      setAddingProperty(false);
      fetchProperties();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handlePropertyImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (propertyImages.length + files.length > 10) {
      toast({ title: 'Max 10 images allowed', variant: 'destructive' });
      return;
    }
    setUploadingImage(true);
    try {
      for (const file of Array.from(files)) {
        const fileName = `admin-${Date.now()}-${Math.random().toString(36).slice(2)}.${file.name.split('.').pop()}`;
        const { data, error } = await supabase.storage.from('avatars').upload(`properties/${fileName}`, file, { cacheControl: '3600', upsert: false });
        if (error) throw error;
        const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(`properties/${fileName}`);
        setPropertyImages(prev => [...prev, urlData.publicUrl]);
      }
    } catch (err: any) {
      toast({ title: 'Upload failed', description: err.message, variant: 'destructive' });
    }
    setUploadingImage(false);
    e.target.value = '';
  };

  const removePropertyImage = (index: number) => {
    setPropertyImages(prev => prev.filter((_, i) => i !== index));
  };

  const togglePropertySelection = (id: string) => {
    setSelectedProperties(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const selectAllProperties = () => {
    if (selectedProperties.size === filteredProperties.length) {
      setSelectedProperties(new Set());
    } else {
      setSelectedProperties(new Set(filteredProperties.map(p => p.id)));
    }
  };

  const handleBulkHide = async () => {
    if (selectedProperties.size === 0) return;
    if (!confirm(`Hide ${selectedProperties.size} properties?`)) return;
    for (const id of selectedProperties) {
      await supabase.from('properties').update({ is_hidden: true, hidden_reason: 'Bulk hidden by admin' }).eq('id', id);
    }
    toast({ title: `${selectedProperties.size} properties hidden` });
    setSelectedProperties(new Set());
    fetchProperties();
  };

  const handleBulkDelete = async () => {
    if (selectedProperties.size === 0) return;
    if (!confirm(`DELETE ${selectedProperties.size} properties? This cannot be undone!`)) return;
    for (const id of selectedProperties) {
      await supabase.from('properties').delete().eq('id', id);
    }
    toast({ title: `${selectedProperties.size} properties deleted` });
    setSelectedProperties(new Set());
    fetchProperties();
  };

  // Export leads as CSV
  const exportLeadsCSV = () => {
    if (leads.length === 0) return;
    const headers = ['Requirement', 'Budget', 'Location', 'Date'];
    const rows = leads.map(l => [
      `"${l.requirement.replace(/"/g, '""')}"`,
      `"${l.budget}"`, `"${l.location}"`,
      new Date(l.created_at).toLocaleDateString('en-IN'),
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `homingo-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  // ========== Notifications ==========
  const handleNotifImageUpload = async (file: File) => {
    if (!file || !user) return;
    setNotifImageUploading(true);
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `notifications/${user.id}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path);
      setNotifImageUrl(pub.publicUrl);
      toast({ title: 'Image uploaded' });
    } catch (e: any) {
      toast({ title: 'Upload failed', description: e.message, variant: 'destructive' });
    }
    setNotifImageUploading(false);
  };

  const handleSendNotification = async () => {
    if (!notifTitle || !notifBody) {
      toast({ title: 'Fill all fields', variant: 'destructive' });
      return;
    }
    setSendingNotif(true);
    try {
      const baseData: any = { type: 'admin_broadcast', sender_id: user?.id };
      if (notifImageUrl) baseData.image_url = notifImageUrl;
      if (notifTarget === 'individual') {
        if (!notifTargetUserId) {
          toast({ title: 'Select a user', variant: 'destructive' });
          setSendingNotif(false);
          return;
        }
        const { error } = await supabase.from('user_notifications').insert({
          user_id: notifTargetUserId,
          title: notifTitle,
          body: notifBody,
          data: baseData,
        });
        if (error) throw error;
        toast({ title: 'Notification sent!', description: 'Sent to selected user' });
      } else {
        const { data: allUsers, error: usersError } = await supabase.from('profiles').select('user_id');
        if (usersError) throw usersError;
        const notifications = (allUsers || []).map(u => ({
          user_id: u.user_id, title: notifTitle, body: notifBody,
          data: baseData,
        }));
        if (notifications.length === 0) throw new Error('There are no users to receive this notification.');
        for (let i = 0; i < notifications.length; i += 100) {
          const { error } = await supabase.from('user_notifications').insert(notifications.slice(i, i + 100));
          if (error) throw error;
        }
        toast({ title: 'Notification sent!', description: `Sent to all ${notifications.length} users` });
      }
      setNotifTitle(''); setNotifBody(''); setNotifTargetUserId(''); setNotifImageUrl('');
      fetchSentNotifications();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
    setSendingNotif(false);
  };

  const handleSendAdminMessage = async () => {
    if (!adminMessage.trim()) {
      toast({ title: 'Write a message first', variant: 'destructive' });
      return;
    }
    if (adminMessageTarget === 'individual' && !adminMessageTargetUserId) {
      toast({ title: 'Select a user', variant: 'destructive' });
      return;
    }

    setSendingAdminMessage(true);
    try {
      const { data: sentCount, error } = await supabase.rpc('send_admin_broadcast_message', {
        _content: adminMessage.trim(),
        _receiver_user_id: adminMessageTarget === 'individual' ? adminMessageTargetUserId : null,
      });
      if (error) throw error;

      toast({
        title: 'Message sent',
        description: adminMessageTarget === 'all'
          ? `Delivered to ${sentCount} users as a private chat.`
          : 'Delivered as a private chat to the selected user.',
      });
      setAdminMessage('');
      setAdminMessageTargetUserId('');
      setAdminMessageUserSearch('');
    } catch (error) {
      console.error('Admin message send failed:', error);
      toast({
        title: 'Could not send message',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSendingAdminMessage(false);
    }
  };

  const fetchSentNotifications = async () => {
    setSentNotifsLoading(true);
    try {
      const { data, error } = await supabase
        .from('user_notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      setSentNotifications(data || []);
    } catch (err) {
      console.error('Sent notifications error:', err);
      toast({
        title: 'Could not load notifications',
        description: getAdminErrorMessage(err),
        variant: 'destructive',
      });
    } finally {
      setSentNotifsLoading(false);
    }
  };

  // Admin notification actions
  const handleDeleteNotification = async (id: string) => {
    try {
      await supabase.from('user_notifications').delete().eq('id', id);
      setSentNotifications(prev => prev.filter(n => n.id !== id));
      toast({ title: 'Notification deleted' });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleEditNotification = async (id: string) => {
    try {
      const { error } = await supabase.from('user_notifications').update({ title: editNotifTitle, body: editNotifBody }).eq('id', id);
      if (error) throw error;
      setSentNotifications(prev => prev.map(n => n.id === id ? { ...n, title: editNotifTitle, body: editNotifBody } : n));
      setEditingNotifId(null);
      toast({ title: 'Notification updated' });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleAdminReply = async (notif: any) => {
    if (!adminReplyText.trim()) return;
    try {
      // For user replies, reply back to the sender; for other notifs, reply to the user_id
      const targetUserId = notif.data?.sender_id || notif.user_id;
      if (!targetUserId) {
        toast({ title: 'Cannot reply', description: 'No user info found', variant: 'destructive' });
        return;
      }
      await supabase.from('user_notifications').insert({
        user_id: targetUserId,
        title: `Admin Reply`,
        body: `Re: "${notif.title}" — ${adminReplyText}`,
        data: { type: 'admin_reply', original_notification_id: notif.id, sender_id: user?.id },
      });
      toast({ title: 'Reply sent!' });
      setReplyingNotifId(null);
      setAdminReplyText('');
      fetchSentNotifications();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };


  const fetchAdminCount = async () => {
    const { count, error } = await supabase.from('user_roles').select('*', { count: 'exact', head: true }).eq('role', 'admin');
    if (error) {
      toast({
        title: 'Could not load administrator count',
        description: getAdminErrorMessage(error),
        variant: 'destructive',
      });
      return;
    }
    setAdminCount(count || 0);
  };

  const handleGrantAdmin = async () => {
    if (!isAdminEmail(user?.email)) {
      toast({ title: 'Only the primary admin can grant admin access', variant: 'destructive' });
      return;
    }
    if (!grantAdminEmail.trim()) {
      toast({ title: 'Enter the user email', variant: 'destructive' });
      return;
    }
    if (adminCount >= 5) {
      toast({ title: 'Maximum 5 admins allowed', description: 'Remove an existing admin first.', variant: 'destructive' });
      return;
    }
    setGrantingAdmin(true);
    try {
      const email = grantAdminEmail.trim().toLowerCase();
      const { error } = await supabase.rpc('request_admin_access', {
        _email: email,
      });
      if (error) throw error;
      toast({
        title: 'Invitation sent',
        description: `${email} must accept the invitation before admin access is enabled.`,
      });
      setGrantAdminEmail('');
    } catch (error: unknown) {
      console.error('Failed to send admin invitation:', error);
      toast({
        title: 'Could not send admin invitation',
        description: getAdminErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setGrantingAdmin(false);
    }
  };

  // Helpers
  const formatDate = (d: string) => new Date(d).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  const formatPrice = (p: number) => p >= 100000 ? `₹${(p / 100000).toFixed(1)}L` : `₹${p.toLocaleString('en-IN')}`;

  const renderUserId = (uid: string) => (
    <span
      className="text-xs font-mono cursor-pointer hover:text-primary transition-colors"
      onClick={() => {
        setExpandedUserId(expandedUserId === uid ? null : uid);
        navigator.clipboard.writeText(uid);
        toast({ title: 'User ID copied!', description: uid });
      }}
      title="Click to copy full ID"
    >
      {expandedUserId === uid ? uid : `${uid.slice(0, 8)}...`}
    </span>
  );

  const gs = globalSearch.toLowerCase();
  const filteredUsers = users.filter(u => {
    const matchSearch = !userSearch || (u.name || '').toLowerCase().includes(userSearch.toLowerCase()) || (u.phone || '').includes(userSearch);
    const matchRole = userRoleFilter === 'all' || u.role === userRoleFilter;
    const matchGlobal = !gs || (u.name || '').toLowerCase().includes(gs) || (u.phone || '').includes(gs) || u.user_id.includes(gs) || (u.location || '').toLowerCase().includes(gs);
    return matchSearch && matchRole && matchGlobal;
  });

  const filteredProperties = properties.filter(p => {
    const matchSearch = !propertySearch || p.title.toLowerCase().includes(propertySearch.toLowerCase()) || p.area.toLowerCase().includes(propertySearch.toLowerCase());
    const matchFilter = propertyFilter === 'all' || (propertyFilter === 'active' && p.status === 'active' && !p.is_hidden) || (propertyFilter === 'hidden' && p.is_hidden) || (propertyFilter === 'reported' && (p.report_count || 0) > 0);
    const matchGlobal = !gs || p.title.toLowerCase().includes(gs) || p.area.toLowerCase().includes(gs) || p.city.toLowerCase().includes(gs) || p.id.includes(gs);
    return matchSearch && matchFilter && matchGlobal;
  });

  // Auth guards
  if (authLoading || !adminChecked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-12 text-center">
          <Shield className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
          <h1 className="text-2xl font-bold mb-4">Admin Access Required</h1>
          <p className="text-muted-foreground mb-6">Please login to access the admin panel.</p>
          <Button onClick={() => navigate('/auth')}>Login</Button>
        </main>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-12 text-center">
          <Shield className="w-16 h-16 mx-auto mb-4 text-destructive" />
          <h1 className="text-2xl font-bold mb-4">Access Denied</h1>
          <p className="text-muted-foreground mb-6">
            {adminCheckError
              ? adminCheckError
              : user?.email
                ? `Signed in as ${user.email}. This account does not currently have admin privileges.`
                : "This account does not currently have admin privileges."}
          </p>
          <Button onClick={() => navigate('/')}>Go Home</Button>
        </main>
      </div>
    );
  }


  const handleStatEdit = (label: string, currentValue: number | string) => {
    setEditingStat(label);
    setEditStatValue(String(currentValue));
  };

  const handleLeadSave = (leadId: string, field: string) => {
    setLeads(prev => prev.map(l => l.id === leadId ? { ...l, [field]: editingLeadValue } : l));
    setEditingLeadId(null);
    setEditingLeadField(null);
    toast({ title: 'Lead updated', description: `${field} updated successfully` });
  };

  const handleStatSave = (label: string) => {
    const numVal = Number(editStatValue);
    if (isNaN(numVal)) { setEditingStat(null); return; }
    setStats(prev => {
      const keyMap: Record<string, keyof DashboardStats> = {
        'Total Users': 'totalUsers',
        'Total Properties': 'totalProperties',
        'Active Listings': 'activeProperties',
        'Hidden': 'hiddenProperties',
        'Total Leads': 'totalLeads',
        "Today's Leads": 'todayLeads',
        'Premium Users': 'premiumUsers',
        'Reported': 'reportedProperties',
      };
      const key = keyMap[label];
      return key ? { ...prev, [key]: numVal } : prev;
    });
    setEditingStat(null);
    toast({ title: 'Stat updated', description: `${label} set to ${numVal}` });
  };

  const fetchStatDetail = async (label: string) => {
    setStatDetailOpen(label);
    setStatDetailData([]);
    try {
      if (label === 'Total Users' || label === 'Total Inquiries') {
        const { data, error } = await supabase.from('profiles').select('user_id, name, phone, created_at, location').order('created_at', { ascending: false });
        if (error) throw error;
        setStatDetailData(data || []);
      } else if (label === 'Total Properties') {
        const { data, error } = await supabase.from('properties').select('id, title, city, area, rent, property_type, status, is_hidden, created_at').order('created_at', { ascending: false });
        if (error) throw error;
        setStatDetailData(data || []);
      } else if (label === 'Active Listings') {
        const { data, error } = await supabase.from('properties').select('id, title, city, area, rent, property_type, created_at').eq('status', 'active').eq('is_hidden', false).order('created_at', { ascending: false });
        if (error) throw error;
        setStatDetailData(data || []);
      } else if (label === 'Hidden') {
        const { data, error } = await supabase.from('properties').select('id, title, city, area, rent, hidden_reason, created_at').eq('is_hidden', true).order('created_at', { ascending: false });
        if (error) throw error;
        setStatDetailData(data || []);
      } else if (label === 'Total Leads' || label === "Today's Leads") {
        let query = supabase.from('chat_leads').select('*').order('created_at', { ascending: false });
        if (label === "Today's Leads") {
          const today = new Date().toISOString().slice(0, 10);
          query = query.gte('created_at', today);
        }
        const { data, error } = await query;
        if (error) throw error;
        setStatDetailData(data || []);
      } else if (label === 'Premium Users') {
        const { data, error } = await supabase.from('premium_orders').select('user_id, plan_id, amount, status, paid_at, expires_at').eq('status', 'paid').order('paid_at', { ascending: false });
        if (error) throw error;
        setStatDetailData(data || []);
      } else if (label === 'Reported') {
        const { data, error } = await supabase.from('properties').select('id, title, city, area, report_count, is_hidden, created_at').gt('report_count', 0).order('report_count', { ascending: false });
        if (error) throw error;
        setStatDetailData(data || []);
      } else if (label === 'Today') {
        const today = new Date().toISOString().slice(0, 10);
        const { data, error } = await supabase.from('chat_leads').select('*').gte('created_at', today).order('created_at', { ascending: false });
        if (error) throw error;
        setStatDetailData(data || []);
      } else if (label === 'Locations') {
        const { data, error } = await supabase.from('chat_leads').select('location');
        if (error) throw error;
        const locs: Record<string, number> = {};
        (data || []).forEach(d => { const l = d.location.toLowerCase(); locs[l] = (locs[l] || 0) + 1; });
        setStatDetailData(Object.entries(locs).map(([location, count]) => ({ location, count })).sort((a, b) => b.count - a.count));
      }
    } catch (err) {
      console.error('Detail fetch error:', err);
      toast({
        title: 'Could not load dashboard details',
        description: getAdminErrorMessage(err),
        variant: 'destructive',
      });
    }
  };

  const StatCard = ({ icon: Icon, label, value, color = 'text-primary', bg = 'bg-primary/10' }: { icon: any; label: string; value: number | string; color?: string; bg?: string }) => (
    <Card className="group relative cursor-pointer hover:shadow-md transition-shadow" onClick={() => fetchStatDetail(label)}>
      <CardContent className="pt-6">
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-full ${bg} flex items-center justify-center`}>
            <Icon className={`w-6 h-6 ${color}`} />
          </div>
          <div className="flex-1">
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-sm text-muted-foreground">{label}</p>
          </div>
          <Eye className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity absolute top-3 right-3" />
        </div>
      </CardContent>
    </Card>
  );

  const listerSearch = listerUserSearch.trim().toLowerCase();
  const listerPhoneSearch = normalizeIndianMobileDigits(listerUserSearch);
  const isPhoneOnlyLister = !editingProperty && propertyForm.user_id === PHONE_ONLY_LISTER;
  const filteredListerUsers = listerUsers.filter(candidate =>
    !listerSearch ||
    (candidate.name || '').toLowerCase().includes(listerSearch) ||
    (candidate.phone || '').toLowerCase().includes(listerSearch) ||
    (listerPhoneSearch.length > 0 && normalizeIndianMobileDigits(candidate.phone || '').includes(listerPhoneSearch))
  );

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-6">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="gap-2">
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Shield className="w-6 h-6 text-primary" /> Admin Panel
            </h1>
            <p className="text-sm text-muted-foreground">Manage your platform</p>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <div className="overflow-x-auto">
            <TabsList className="inline-flex w-auto min-w-full md:min-w-0">
              <TabsTrigger value="dashboard" className="gap-1.5 text-xs md:text-sm"><BarChart3 className="w-4 h-4" /> Dashboard</TabsTrigger>
              <TabsTrigger value="users" className="gap-1.5 text-xs md:text-sm"><Users className="w-4 h-4" /> Users</TabsTrigger>
              <TabsTrigger value="content" className="gap-1.5 text-xs md:text-sm"><Building2 className="w-4 h-4" /> Content</TabsTrigger>
              <TabsTrigger value="community" className="gap-1.5 text-xs md:text-sm"><MessageSquare className="w-4 h-4" /> Community</TabsTrigger>
              <TabsTrigger value="security" className="gap-1.5 text-xs md:text-sm"><Shield className="w-4 h-4" /> Security Center</TabsTrigger>
              <TabsTrigger value="property-alerts" className="gap-1.5 text-xs md:text-sm"><Bell className="w-4 h-4" /> Alerts</TabsTrigger>
              <TabsTrigger value="subscribers" className="gap-1.5 text-xs md:text-sm"><Mail className="w-4 h-4" /> Email list</TabsTrigger>
              <TabsTrigger value="payments" className="gap-1.5 text-xs md:text-sm"><CreditCard className="w-4 h-4" /> Payments</TabsTrigger>
              
              <TabsTrigger value="leads" className="gap-1.5 text-xs md:text-sm"><MessageSquare className="w-4 h-4" /> Leads</TabsTrigger>
              <TabsTrigger value="analytics" className="gap-1.5 text-xs md:text-sm"><TrendingUp className="w-4 h-4" /> Analytics</TabsTrigger>
              <TabsTrigger value="notifications" className="gap-1.5 text-xs md:text-sm"><Bell className="w-4 h-4" /> Notify</TabsTrigger>
              <TabsTrigger value="referrals" className="gap-1.5 text-xs md:text-sm"><Wallet className="w-4 h-4" /> Referrals</TabsTrigger>
              <TabsTrigger value="premium" className="gap-1.5 text-xs md:text-sm"><Crown className="w-4 h-4" /> Premium</TabsTrigger>
              <TabsTrigger value="featured" className="gap-1.5 text-xs md:text-sm"><Star className="w-4 h-4" /> Featured</TabsTrigger>
              <TabsTrigger value="ai-chats" className="gap-1.5 text-xs md:text-sm"><Bot className="w-4 h-4" /> AI Chats</TabsTrigger>
              <TabsTrigger value="promotions" className="gap-1.5 text-xs md:text-sm"><Megaphone className="w-4 h-4" /> Promos</TabsTrigger>
            </TabsList>
          </div>

          {/* Global Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search across all data (users, properties, leads, etc.)..."
              value={globalSearch}
              onChange={e => setGlobalSearch(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* ==================== DASHBOARD ==================== */}
          <TabsContent value="dashboard" className="space-y-6">
            <div className="flex justify-end gap-2">
              <ExportDropdown
                data={[
                  { metric: 'Total Users', value: stats.totalUsers },
                  { metric: 'Total Properties', value: stats.totalProperties },
                  { metric: 'Active Listings', value: stats.activeProperties },
                  { metric: 'Hidden Properties', value: stats.hiddenProperties },
                  { metric: 'Total Leads', value: stats.totalLeads },
                  { metric: "Today's Leads", value: stats.todayLeads },
                  { metric: 'Premium Users', value: stats.premiumUsers },
                  { metric: 'Reported Properties', value: stats.reportedProperties },
                ]}
                filename="dashboard_stats"
                columns={adminExportConfigs.dashboard}
                title="Dashboard Statistics"
              />
              <Button variant="outline" size="sm" onClick={fetchStats} disabled={statsLoading}>
                <RefreshCw className={`w-4 h-4 mr-2 ${statsLoading ? 'animate-spin' : ''}`} /> Refresh
              </Button>
            </div>
            {statsError && (
              <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
                <p className="font-medium text-destructive">Dashboard data could not be loaded.</p>
                <p className="mt-1 text-muted-foreground">{statsError}</p>
                <p className="mt-1 text-muted-foreground">
                  Confirm the Supabase migrations are applied and this account has the admin database role, then refresh.
                </p>
              </div>
            )}
            {statsLoading ? (
              <div className="flex items-center justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <StatCard icon={Users} label="Total Users" value={statsError ? '—' : stats.totalUsers} />
                  <StatCard icon={Home} label="Total Properties" value={statsError ? '—' : stats.totalProperties} color="text-blue-500" bg="bg-blue-500/10" />
                  <StatCard icon={CheckCircle} label="Active Listings" value={statsError ? '—' : stats.activeProperties} color="text-green-500" bg="bg-green-500/10" />
                  <StatCard icon={EyeOff} label="Hidden" value={statsError ? '—' : stats.hiddenProperties} color="text-orange-500" bg="bg-orange-500/10" />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <StatCard icon={MessageSquare} label="Total Leads" value={statsError ? '—' : stats.totalLeads} />
                  <StatCard icon={TrendingUp} label="Today's Leads" value={statsError ? '—' : stats.todayLeads} color="text-green-500" bg="bg-green-500/10" />
                  <StatCard icon={Crown} label="Premium Users" value={statsError ? '—' : stats.premiumUsers} color="text-amber-500" bg="bg-amber-500/10" />
                  <StatCard icon={AlertTriangle} label="Reported" value={statsError ? '—' : stats.reportedProperties} color="text-red-500" bg="bg-red-500/10" />
                </div>
              </>
            )}
          </TabsContent>

          {/* ==================== USER MANAGEMENT ==================== */}
          <TabsContent value="users" className="space-y-6">
            <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
              <div className="flex gap-2 flex-1 w-full md:w-auto">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input placeholder="Search by name or phone..." value={userSearch} onChange={e => setUserSearch(e.target.value)} className="pl-10" />
                </div>
                <Select value={userRoleFilter} onValueChange={setUserRoleFilter}>
                  <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="tenant">Tenant</SelectItem>
                    <SelectItem value="agent">Agent</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <ExportDropdown data={filteredUsers} filename="users" columns={adminExportConfigs.users} title="Users" />
                <Button variant="outline" size="sm" onClick={fetchUsers} disabled={usersLoading}>
                  <RefreshCw className={`w-4 h-4 mr-2 ${usersLoading ? 'animate-spin' : ''}`} /> Refresh
                </Button>
              </div>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Users className="w-5 h-5" /> Users ({filteredUsers.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {usersLoading ? (
                  <div className="flex items-center justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
                ) : filteredUsers.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No users found</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>User</TableHead>
                          <TableHead>Phone</TableHead>
                          <TableHead>Role</TableHead>
                          <TableHead>Trust</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Joined</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredUsers.map(u => (
                          <TableRow key={u.user_id} className={u.is_suspended ? 'opacity-60' : ''}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {u.avatar_url ? (
                                  <img src={u.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover" />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                                    <Users className="w-4 h-4 text-muted-foreground" />
                                  </div>
                                )}
                                <div>
                                  <p className="font-medium text-sm">{u.name || 'Unknown'}</p>
                                  <p className="text-xs text-muted-foreground truncate max-w-[120px]">{u.location || '-'}</p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-sm">{u.phone || '-'}</TableCell>
                            <TableCell>
                              <Select value={u.role || 'tenant'} onValueChange={v => handleUpdateRole(u.user_id, v)}>
                                <SelectTrigger className="w-24 h-7 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="tenant">Tenant</SelectItem>
                                  <SelectItem value="agent">Agent</SelectItem>
                                  <SelectItem value="admin">Admin</SelectItem>
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              <Badge variant={u.trust_level === 'trusted' ? 'default' : u.trust_level === 'broker_flagged' ? 'destructive' : 'secondary'} className="text-xs">
                                {u.trust_level}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {u.is_suspended ? (
                                <Badge variant="destructive" className="text-xs">Blocked</Badge>
                              ) : (
                                <Badge variant="outline" className="text-xs text-green-600">Active</Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {new Date(u.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })}
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  title="Delete user account"
                                  aria-label={`Delete ${u.name || 'user'} account`}
                                  disabled={u.user_id === user?.id}
                                  onClick={() => setDeletingUser(u)}
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-destructive" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" title="Edit profile" onClick={() => openEditUser(u)}>
                                  <Edit className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost" size="icon" className="h-7 w-7"
                                  title={u.is_suspended ? 'Unblock' : 'Block'}
                                  onClick={() => handleBlockUser(u.user_id, !u.is_suspended)}
                                >
                                  {u.is_suspended ? <UserCheck className="w-3.5 h-3.5 text-green-500" /> : <Ban className="w-3.5 h-3.5 text-destructive" />}
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {isAdminEmail(user?.email) && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Shield className="w-5 h-5" /> Invite Admin</CardTitle>
                  <CardDescription>Only the primary admin can invite admins (maximum 5 admins: {adminCount}/5).</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {adminCount >= 5 ? (
                    <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm font-medium">
                      Maximum 5 admins reached. Remove an existing admin before adding a new one.
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-3 items-end">
                        <div className="flex-1">
                          <Label>User Email</Label>
                          <Input
                            type="email"
                            placeholder="user@example.com"
                            value={grantAdminEmail}
                            onChange={e => setGrantAdminEmail(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') handleGrantAdmin(); }}
                          />
                        </div>
                        <Button onClick={handleGrantAdmin} disabled={grantingAdmin} className="gap-2">
                          {grantingAdmin ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                          Send Invitation
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">The user must have signed up already and accept the invitation from Notifications before their role changes.</p>
                    </>
                  )}
                </CardContent>
              </Card>
            )}

          </TabsContent>
          <TabsContent value="content" className="space-y-6">
            <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
              <div className="flex gap-2 flex-1 w-full md:w-auto">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input placeholder="Search properties..." value={propertySearch} onChange={e => setPropertySearch(e.target.value)} className="pl-10" />
                </div>
                <Select value={propertyFilter} onValueChange={setPropertyFilter}>
                  <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="hidden">Hidden</SelectItem>
                    <SelectItem value="reported">Reported</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <ExportDropdown data={filteredProperties} filename="properties" columns={adminExportConfigs.properties} title="Properties" />
                <Button size="sm" onClick={openAddProperty} className="gap-1.5">
                  <Plus className="w-4 h-4" /> Add Property
                </Button>
                <Button variant="outline" size="sm" onClick={fetchProperties} disabled={propertiesLoading}>
                  <RefreshCw className={`w-4 h-4 mr-2 ${propertiesLoading ? 'animate-spin' : ''}`} /> Refresh
                </Button>
              </div>
            </div>

            {selectedProperties.size > 0 && (
              <div className="flex items-center gap-3 p-3 bg-muted rounded-lg border border-border">
                <CheckSquare className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium">{selectedProperties.size} selected</span>
                <Button variant="outline" size="sm" onClick={handleBulkHide}><EyeOff className="w-3 h-3 mr-1" /> Hide All</Button>
                <Button variant="destructive" size="sm" onClick={handleBulkDelete}><Trash2 className="w-3 h-3 mr-1" /> Delete All</Button>
                <Button variant="ghost" size="sm" onClick={() => setSelectedProperties(new Set())}>Clear</Button>
              </div>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2"><Building2 className="w-5 h-5" /> Properties ({filteredProperties.length})</span>
                  {filteredProperties.length > 0 && (
                    <Button variant="ghost" size="sm" onClick={selectAllProperties}>
                      {selectedProperties.size === filteredProperties.length ? 'Deselect All' : 'Select All'}
                    </Button>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {propertiesLoading ? (
                  <div className="flex items-center justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
                ) : filteredProperties.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No properties found</p>
                ) : (
                  <div className="space-y-3">
                    {filteredProperties.map(p => (
                      <div key={p.id} className={`border rounded-lg p-4 transition-colors ${selectedProperties.has(p.id) ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/30'}`}>
                        <div className="flex items-start gap-4">
                          <input type="checkbox" checked={selectedProperties.has(p.id)} onChange={() => togglePropertySelection(p.id)} className="mt-2 h-4 w-4 rounded border-border" />
                          <div className="w-16 h-16 rounded-lg overflow-hidden bg-muted shrink-0">
                            {p.images?.[0] ? (
                              <img src={p.images[0]} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center"><Home className="w-5 h-5 text-muted-foreground" /></div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <Badge variant={p.status === 'active' && !p.is_hidden ? 'default' : 'secondary'} className="text-xs">
                                {p.is_hidden ? 'Hidden' : p.status || 'active'}
                              </Badge>
                              <Badge variant="outline" className="text-xs uppercase">{p.property_type}</Badge>
                              {(p.report_count || 0) > 0 && (
                                <Badge variant="destructive" className="text-xs"><AlertTriangle className="w-3 h-3 mr-1" /> {p.report_count} reports</Badge>
                              )}
                            </div>
                            <h3 className="font-semibold text-sm truncate">{p.title}</h3>
                            <p className="text-xs text-muted-foreground">{p.area}, {p.city} • {formatPrice(p.rent)}/mo</p>
                          </div>
                          <div className="flex gap-1 shrink-0">
                            <Button variant="ghost" size="icon" className="h-8 w-8" title="Edit" onClick={() => openEditProperty(p)}>
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" title="View" onClick={() => window.open(`/property/${p.id}`, '_blank')}>
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" title={p.is_hidden ? 'Unhide' : 'Hide'} onClick={() => handleTogglePropertyVisibility(p.id, !p.is_hidden)}>
                              {p.is_hidden ? <Eye className="w-4 h-4 text-green-500" /> : <EyeOff className="w-4 h-4 text-orange-500" />}
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Delete" onClick={() => handleDeleteProperty(p.id)}>
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Featured Properties Management */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2"><Star className="w-5 h-5 text-amber-500" /> Featured Properties</CardTitle>
                  <Button variant="outline" size="sm" onClick={fetchFeaturedProps} disabled={featuredLoading}>
                    <RefreshCw className={`w-4 h-4 mr-1 ${featuredLoading ? 'animate-spin' : ''}`} /> Load
                  </Button>
                </div>
                <CardDescription>Manage which properties appear in Featured Posts. Premium users' properties are auto-featured.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Add new featured property */}
                <div className="p-4 rounded-lg border border-border bg-muted/30 space-y-3">
                  <p className="text-sm font-medium">Add Property to Featured</p>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                    <div className="col-span-2 md:col-span-1">
                      <Label className="text-xs">Property ID</Label>
                      <Input placeholder="Paste property ID" value={featuredPropertyId} onChange={e => setFeaturedPropertyId(e.target.value)} className="text-xs" />
                    </div>
                    <div>
                      <Label className="text-xs">Order</Label>
                      <Input type="number" value={featuredOrder} onChange={e => setFeaturedOrder(Number(e.target.value))} className="text-xs" />
                    </div>
                    <div>
                      <Label className="text-xs">Row</Label>
                      <Input type="number" value={featuredRow} onChange={e => setFeaturedRow(Number(e.target.value))} min={1} className="text-xs" />
                    </div>
                    <div>
                      <Label className="text-xs">Column</Label>
                      <Input type="number" value={featuredCol} onChange={e => setFeaturedCol(Number(e.target.value))} min={1} max={4} className="text-xs" />
                    </div>
                    <div className="flex items-end">
                      <Button size="sm" onClick={handleAddFeatured} className="w-full gap-1">
                        <Plus className="w-3 h-3" /> Add
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Premium users */}
                {premiumUsers.length > 0 && (
                  <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800">
                    <p className="text-sm font-medium flex items-center gap-1 mb-2"><Crown className="w-4 h-4 text-amber-500" /> Active Premium Users ({premiumUsers.filter(p => new Date(p.expires_at) > new Date()).length})</p>
                    <div className="flex flex-wrap gap-2">
                      {premiumUsers.filter(p => new Date(p.expires_at) > new Date()).map(p => (
                        <span key={p.id} className="px-2 py-1 rounded bg-amber-100 dark:bg-amber-900 text-xs font-mono">
                          {p.user_id.slice(0, 8)}... • {p.plan_id} • expires {new Date(p.expires_at).toLocaleDateString('en-IN')}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Current featured list */}
                {featuredLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
                ) : featuredProps.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">No featured properties yet. Click "Load" to fetch.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Property</TableHead>
                          <TableHead>City</TableHead>
                          <TableHead>Rent</TableHead>
                          <TableHead>Order</TableHead>
                          <TableHead>Row</TableHead>
                          <TableHead>Col</TableHead>
                          <TableHead>Source</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {featuredProps.map((f: any) => (
                          <TableRow key={f.id}>
                            <TableCell>
                              <div>
                                <p className="text-sm font-medium">{f.properties?.title || 'Unknown'}</p>
                                <p className="text-xs font-mono text-muted-foreground">{f.property_id.slice(0, 8)}...</p>
                              </div>
                            </TableCell>
                            <TableCell className="text-sm">{f.properties?.city}, {f.properties?.area}</TableCell>
                            <TableCell className="text-sm font-medium">₹{f.properties?.rent?.toLocaleString('en-IN')}</TableCell>
                            <TableCell>
                              <Input type="number" defaultValue={f.display_order} className="w-16 h-7 text-xs"
                                onBlur={e => handleUpdateFeaturedOrder(f.id, Number(e.target.value), f.row_position, f.column_position)} />
                            </TableCell>
                            <TableCell>
                              <Input type="number" defaultValue={f.row_position} className="w-14 h-7 text-xs" min={1}
                                onBlur={e => handleUpdateFeaturedOrder(f.id, f.display_order, Number(e.target.value), f.column_position)} />
                            </TableCell>
                            <TableCell>
                              <Input type="number" defaultValue={f.column_position} className="w-14 h-7 text-xs" min={1} max={4}
                                onBlur={e => handleUpdateFeaturedOrder(f.id, f.display_order, f.row_position, Number(e.target.value))} />
                            </TableCell>
                            <TableCell>
                              <span className={`px-2 py-0.5 rounded text-xs font-medium ${f.source === 'premium' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200' : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'}`}>
                                {f.source}
                              </span>
                            </TableCell>
                            <TableCell>
                              <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive hover:text-destructive gap-1" onClick={() => handleRemoveFeatured(f.id)}>
                                <Trash2 className="w-3 h-3" /> Remove
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="community">
            <AdminPropertyFeedback />
          </TabsContent>
          <TabsContent value="security">
            <SecurityCenter />
          </TabsContent>
          <TabsContent value="property-alerts">
            <AdminPropertyAlerts />
          </TabsContent>
          <TabsContent value="subscribers">
            <AdminEmailSubscribers />
          </TabsContent>
          <TabsContent value="payments"><AdminPayments /></TabsContent>


          {/* ==================== LEADS ==================== */}
          <TabsContent value="leads" className="space-y-6">
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={exportLeadsCSV} disabled={leads.length === 0}>
                <Download className="w-4 h-4 mr-2" /> Export CSV
              </Button>
              <Button variant="outline" size="sm" onClick={fetchLeads} disabled={leadsLoading}>
                <RefreshCw className={`w-4 h-4 mr-2 ${leadsLoading ? 'animate-spin' : ''}`} /> Refresh
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard icon={MessageSquare} label="Total Inquiries" value={leads.length} />
              <StatCard icon={Clock} label="Today" value={leads.filter(l => new Date(l.created_at).toDateString() === new Date().toDateString()).length} color="text-green-500" bg="bg-green-500/10" />
              <StatCard icon={MapPin} label="Locations" value={new Set(leads.map(l => l.location.toLowerCase())).size} color="text-blue-500" bg="bg-blue-500/10" />
            </div>
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Chat Leads</CardTitle>
                  <ExportDropdown data={leads} filename="leads" columns={adminExportConfigs.leads} title="Chat Leads" />
                </div>
              </CardHeader>
              <CardContent>
                {leadsLoading ? (
                  <div className="flex items-center justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
                ) : leads.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No leads yet</p>
                ) : (
                  <div className="space-y-3">
                    {leads.map(l => (
                      <div key={l.id} className="border border-border rounded-lg p-4">
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mb-2"><Clock className="w-3 h-3" /> {formatDate(l.created_at)}</p>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {(['requirement', 'budget', 'location'] as const).map(field => (
                            <div key={field}>
                              <p className="text-xs text-muted-foreground uppercase mb-0.5">{field}</p>
                              {editingLeadId === l.id && editingLeadField === field ? (
                                <div className="flex items-center gap-1">
                                  <Input
                                    value={editingLeadValue}
                                    onChange={e => setEditingLeadValue(e.target.value)}
                                    className="h-7 text-sm"
                                    autoFocus
                                    onKeyDown={e => { if (e.key === 'Enter') handleLeadSave(l.id, field); if (e.key === 'Escape') setEditingLeadId(null); }}
                                  />
                                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => handleLeadSave(l.id, field)}>
                                    <CheckCircle className="w-3 h-3 text-green-500" />
                                  </Button>
                                </div>
                              ) : (
                                <p
                                  className="text-sm font-medium cursor-pointer hover:text-primary transition-colors group flex items-center gap-1"
                                  onClick={() => { setEditingLeadId(l.id); setEditingLeadField(field); setEditingLeadValue(l[field]); }}
                                >
                                  {l[field]} <Edit className="w-3 h-3 opacity-0 group-hover:opacity-100 text-muted-foreground" />
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ==================== NOTIFICATIONS ==================== */}
          <TabsContent value="notifications" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-6">
              {/* Send Notification Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Send className="w-5 h-5" /> Send Notification</CardTitle>
                  <CardDescription>Send announcements to all or specific users</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label>Target</Label>
                    <Select value={notifTarget} onValueChange={v => { setNotifTarget(v); setNotifTargetUserId(''); setNotifUserSearch(''); }}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Users</SelectItem>
                        <SelectItem value="individual">Specific User</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {notifTarget === 'individual' && (
                    <div className="space-y-2">
                      <Label>Search & Select User</Label>
                      <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          placeholder="Search by name or phone..."
                          value={notifUserSearch}
                          onChange={e => setNotifUserSearch(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                      {users.length === 0 ? (
                        <Button variant="outline" size="sm" className="w-full" onClick={fetchUsers}>
                          <Users className="w-4 h-4 mr-2" /> Load Users List
                        </Button>
                      ) : (
                        <div className="max-h-40 overflow-y-auto border border-border rounded-lg divide-y divide-border">
                          {users
                            .filter(u => {
                              if (!notifUserSearch) return true;
                              const s = notifUserSearch.toLowerCase();
                              return (u.name || '').toLowerCase().includes(s) || (u.phone || '').includes(s);
                            })
                            .slice(0, 20)
                            .map(u => (
                              <div
                                key={u.user_id}
                                onClick={() => setNotifTargetUserId(u.user_id)}
                                className={`flex items-center gap-3 p-2.5 cursor-pointer transition-colors text-sm ${
                                  notifTargetUserId === u.user_id ? 'bg-primary/10' : 'hover:bg-muted/50'
                                }`}
                              >
                                <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center shrink-0 overflow-hidden">
                                  {u.avatar_url ? (
                                    <img src={u.avatar_url} className="w-full h-full object-cover" />
                                  ) : (
                                    <Users className="w-3.5 h-3.5 text-muted-foreground" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium truncate">{u.name || 'Unknown'}</p>
                                  <p className="text-xs text-muted-foreground">{u.phone || 'No phone'}</p>
                                </div>
                                {notifTargetUserId === u.user_id && (
                                  <CheckCircle className="w-4 h-4 text-primary shrink-0" />
                                )}
                              </div>
                            ))}
                        </div>
                      )}
                      {notifTargetUserId && (
                        <p className="text-xs text-primary font-medium">
                          ✓ Selected: {users.find(u => u.user_id === notifTargetUserId)?.name || 'User'}
                        </p>
                      )}
                    </div>
                  )}
                  <div>
                    <Label>Title *</Label>
                    <Input placeholder="e.g. New feature launched!" value={notifTitle} onChange={e => setNotifTitle(e.target.value)} />
                  </div>
                  <div>
                    <Label>Message *</Label>
                    <Textarea placeholder="Write your notification message..." value={notifBody} onChange={e => setNotifBody(e.target.value)} rows={4} />
                  </div>
                  <div>
                    <Label>Image (optional)</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleNotifImageUpload(f); }}
                        disabled={notifImageUploading}
                      />
                      {notifImageUploading && <Loader2 className="w-4 h-4 animate-spin" />}
                    </div>
                    {notifImageUrl && (
                      <div className="mt-2 relative inline-block">
                        <img src={notifImageUrl} alt="preview" className="w-32 h-32 object-cover rounded-lg border border-border" />
                        <Button size="icon" variant="destructive" className="absolute -top-2 -right-2 h-6 w-6" onClick={() => setNotifImageUrl('')}>
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                  <Button onClick={handleSendNotification} disabled={sendingNotif || notifImageUploading} className="w-full">
                    {sendingNotif ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
                    {notifTarget === 'all' ? 'Send to All Users' : 'Send to Selected User'}
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><MessageSquare className="w-5 h-5" /> Send Direct Message</CardTitle>
                  <CardDescription>
                    Send a private chat message to one user or start a separate admin conversation with every user.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label>Recipient</Label>
                    <Select
                      value={adminMessageTarget}
                      onValueChange={(value) => {
                        setAdminMessageTarget(value);
                        setAdminMessageTargetUserId('');
                        setAdminMessageUserSearch('');
                      }}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All users</SelectItem>
                        <SelectItem value="individual">Specific user</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {adminMessageTarget === 'individual' && (
                    <div className="space-y-2">
                      <Label>Search and select a user</Label>
                      <Input
                        placeholder="Search by name or phone..."
                        value={adminMessageUserSearch}
                        onChange={(event) => setAdminMessageUserSearch(event.target.value)}
                      />
                      {users.length === 0 ? (
                        <Button variant="outline" size="sm" className="w-full" onClick={fetchUsers} disabled={usersLoading}>
                          {usersLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Users className="mr-2 h-4 w-4" />}
                          Load users list
                        </Button>
                      ) : (
                        <div className="max-h-40 overflow-y-auto rounded-lg border border-border divide-y divide-border">
                          {users
                            .filter((candidate) => candidate.user_id !== user?.id)
                            .filter((candidate) => {
                              if (!adminMessageUserSearch.trim()) return true;
                              const search = adminMessageUserSearch.toLowerCase();
                              return (candidate.name || '').toLowerCase().includes(search)
                                || (candidate.phone || '').includes(search);
                            })
                            .slice(0, 20)
                            .map((candidate) => (
                              <button
                                type="button"
                                key={candidate.user_id}
                                onClick={() => setAdminMessageTargetUserId(candidate.user_id)}
                                className={`flex w-full items-center gap-3 p-2.5 text-left text-sm transition-colors ${
                                  adminMessageTargetUserId === candidate.user_id ? 'bg-primary/10' : 'hover:bg-muted/50'
                                }`}
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-medium">{candidate.name || 'Unknown user'}</span>
                                  <span className="block truncate text-xs text-muted-foreground">{candidate.phone || 'No phone'}</span>
                                </span>
                                {adminMessageTargetUserId === candidate.user_id && (
                                  <CheckCircle className="h-4 w-4 shrink-0 text-primary" />
                                )}
                              </button>
                            ))}
                        </div>
                      )}
                      {adminMessageTargetUserId && (
                        <p className="text-xs font-medium text-primary">
                          Selected: {users.find((candidate) => candidate.user_id === adminMessageTargetUserId)?.name || 'User'}
                        </p>
                      )}
                    </div>
                  )}
                  <div>
                    <Label>Message</Label>
                    <Textarea
                      placeholder="Write a message for the user's Homingo inbox..."
                      value={adminMessage}
                      onChange={(event) => setAdminMessage(event.target.value)}
                      maxLength={4000}
                      rows={4}
                    />
                    <p className="mt-1 text-right text-xs text-muted-foreground">{adminMessage.length}/4000</p>
                  </div>
                  <Button
                    onClick={() => void handleSendAdminMessage()}
                    disabled={sendingAdminMessage || !adminMessage.trim() || (adminMessageTarget === 'individual' && !adminMessageTargetUserId)}
                    className="w-full"
                  >
                    {sendingAdminMessage ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                    {adminMessageTarget === 'all' ? 'Message all users' : 'Send private message'}
                  </Button>
                </CardContent>
              </Card>
              </div>

              {/* Sent History */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2"><Bell className="w-5 h-5" /> Sent History</CardTitle>
                    <div className="flex gap-2">
                      <ExportDropdown data={sentNotifications} filename="notifications" columns={adminExportConfigs.notifications} title="Notifications" />
                      <Button variant="outline" size="sm" onClick={fetchSentNotifications} disabled={sentNotifsLoading}>
                        <RefreshCw className={`w-4 h-4 mr-1 ${sentNotifsLoading ? 'animate-spin' : ''}`} /> Refresh
                      </Button>
                    </div>
                  </div>
                  <CardDescription>Recent notifications sent from admin</CardDescription>
                </CardHeader>
                <CardContent>
                  {sentNotifsLoading ? (
                    <div className="flex items-center justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                  ) : sentNotifications.length === 0 ? (
                    <div className="text-center py-8">
                      <Bell className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">No sent notifications yet</p>
                      <Button variant="link" size="sm" onClick={fetchSentNotifications} className="mt-1">Load history</Button>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[500px] overflow-y-auto">
                      {sentNotifications.map(n => (
                        <div key={n.id} className={`p-3 rounded-lg border transition-colors ${
                          n.data?.type === 'user_reply' ? 'bg-accent/30 border-accent' : 'bg-card border-border'
                        }`}>
                          {editingNotifId === n.id ? (
                            <div className="space-y-2">
                              <Input value={editNotifTitle} onChange={e => setEditNotifTitle(e.target.value)} placeholder="Title" />
                              <Textarea value={editNotifBody} onChange={e => setEditNotifBody(e.target.value)} rows={2} placeholder="Body" />
                              <div className="flex gap-2">
                                <Button size="sm" onClick={() => handleEditNotification(n.id)}><CheckCircle className="w-3 h-3 mr-1" /> Save</Button>
                                <Button size="sm" variant="ghost" onClick={() => setEditingNotifId(null)}>Cancel</Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    {n.data?.type === 'user_reply' && (
                                      <Badge variant="outline" className="text-[10px] h-4 px-1 border-accent text-accent-foreground">User Reply</Badge>
                                    )}
                                    {n.data?.type === 'admin_reply' && (
                                      <Badge variant="secondary" className="text-[10px] h-4 px-1">Admin Reply</Badge>
                                    )}
                                    {n.data?.type === 'admin_broadcast' && (
                                      <Badge variant="default" className="text-[10px] h-4 px-1">Sent</Badge>
                                    )}
                                    <p className="text-sm font-medium truncate">{n.title}</p>
                                  </div>
                                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.body}</p>
                                  {n.data?.image_url && (
                                    <img src={n.data.image_url} alt="" className="mt-1 w-20 h-20 object-cover rounded border border-border" />
                                  )}
                                  <p className="text-[10px] text-muted-foreground mt-0.5">
                                    To: {users.find(u => u.user_id === n.user_id)?.name || n.user_id?.slice(0, 8) + '...'}
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <p className="text-[10px] text-muted-foreground">{formatDate(n.created_at)}</p>
                                  <Badge variant={n.is_read ? 'secondary' : 'default'} className="text-[10px] h-4 mt-0.5">
                                    {n.is_read ? 'Read' : 'Unread'}
                                  </Badge>
                                </div>
                              </div>
                              {/* Action buttons */}
                              <div className="flex gap-1 mt-2">
                                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setEditingNotifId(n.id); setEditNotifTitle(n.title); setEditNotifBody(n.body); }}>
                                  <Edit className="w-3 h-3 mr-1" /> Edit
                                </Button>
                                <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive hover:text-destructive" onClick={() => handleDeleteNotification(n.id)}>
                                  <Trash2 className="w-3 h-3 mr-1" /> Delete
                                </Button>
                                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setReplyingNotifId(replyingNotifId === n.id ? null : n.id); setAdminReplyText(''); }}>
                                  <Reply className="w-3 h-3 mr-1" /> Reply to User
                                </Button>
                              </div>
                              {/* Reply box */}
                              {replyingNotifId === n.id && (
                                <div className="mt-2 flex gap-2">
                                  <Textarea value={adminReplyText} onChange={e => setAdminReplyText(e.target.value)} rows={2} placeholder="Type your reply..." className="flex-1" />
                                  <div className="flex flex-col gap-1">
                                    <Button size="sm" onClick={() => handleAdminReply(n)} disabled={!adminReplyText.trim()}>
                                      <Send className="w-3 h-3" />
                                    </Button>
                                    <Button size="sm" variant="ghost" onClick={() => setReplyingNotifId(null)}>
                                      <XCircle className="w-3 h-3" />
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Platform Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><FileText className="w-5 h-5" /> Platform Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  {[
                    { label: 'Total Users', value: stats.totalUsers, key: 'totalUsers' as keyof DashboardStats },
                    { label: 'Active Listings', value: stats.activeProperties, key: 'activeProperties' as keyof DashboardStats },
                    { label: 'Hidden', value: stats.hiddenProperties, key: 'hiddenProperties' as keyof DashboardStats },
                    { label: 'Reported', value: stats.reportedProperties, key: 'reportedProperties' as keyof DashboardStats },
                    { label: 'Premium', value: stats.premiumUsers, key: 'premiumUsers' as keyof DashboardStats },
                    { label: 'Leads', value: stats.totalLeads, key: 'totalLeads' as keyof DashboardStats },
                  ].map(item => (
                    <div key={item.label} className="text-center p-3 rounded-lg border border-border cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => fetchStatDetail(item.label)}>
                      <p className="text-2xl font-bold">{item.value}</p>
                      <p className="text-xs text-muted-foreground">{item.label}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ==================== ANALYTICS ==================== */}
          <TabsContent value="analytics"><AdminAnalytics /></TabsContent>
        </Tabs>
      </main>

      {/* ========== Edit User Modal ========== */}
      <Dialog open={!!editingUser} onOpenChange={(open) => { if (!open) setEditingUser(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Edit className="w-5 h-5" /> Edit User Profile</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {editingUser?.avatar_url && (
              <div className="flex justify-center">
                <img src={editingUser.avatar_url} alt="" className="w-20 h-20 rounded-full object-cover border-2 border-border" />
              </div>
            )}
            <div>
              <Label>Name</Label>
              <Input value={editUserForm.name} onChange={e => setEditUserForm(prev => ({ ...prev, name: e.target.value }))} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input value={editUserForm.phone} onChange={e => setEditUserForm(prev => ({ ...prev, phone: e.target.value }))} />
            </div>
            <div>
              <Label>Bio</Label>
              <Textarea value={editUserForm.bio} onChange={e => setEditUserForm(prev => ({ ...prev, bio: e.target.value }))} rows={3} />
            </div>
            <div>
              <Label>Location</Label>
              <Input value={editUserForm.location} onChange={e => setEditUserForm(prev => ({ ...prev, location: e.target.value }))} />
            </div>
            <div className="flex gap-2 pt-2">
              <Button onClick={handleSaveUser} className="flex-1">Save Changes</Button>
              <Button variant="outline" onClick={() => setEditingUser(null)}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingUser} onOpenChange={open => !open && !userDeleteLoading && setDeletingUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this user account?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes {deletingUser?.name || 'this user'}'s account and profile, along with their associated data. This cannot be undone. They will need to create a new account to use Homingo again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={userDeleteLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={event => {
                event.preventDefault();
                void handleDeleteUser();
              }}
              disabled={userDeleteLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {userDeleteLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ========== Add/Edit Property Modal ========== */}
      <Dialog open={!!editingProperty || addingProperty} onOpenChange={(open) => { if (!open) { setEditingProperty(null); setAddingProperty(false); } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {editingProperty ? <><Edit className="w-5 h-5" /> Edit Property</> : <><Plus className="w-5 h-5" /> Add Property</>}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!editingProperty && (
              <div>
                <Label>Lister (User) *</Label>
                <Input
                  value={listerUserSearch}
                  onChange={event => setListerUserSearch(event.target.value)}
                  placeholder="Search by name or mobile number"
                  aria-label="Search lister by name or mobile number"
                  className="my-2"
                />
                <Select
                  value={propertyForm.user_id}
                  onValueChange={value => {
                    const selectedLister = listerUsers.find(candidate => candidate.user_id === value);
                    setPropertyForm(prev => ({
                      ...prev,
                      user_id: value,
                      owner_phone: value === PHONE_ONLY_LISTER
                        ? ''
                        : normalizeIndianMobileDigits(selectedLister?.phone || ''),
                    }));
                    setListerUserSearch('');
                  }}
                >
                  <SelectTrigger disabled={listerUsersLoading}>
                    <SelectValue placeholder={listerUsersLoading ? 'Loading users...' : 'Select user...'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={PHONE_ONLY_LISTER}>New member (phone only)</SelectItem>
                    {filteredListerUsers.map(candidate => (
                      <SelectItem key={candidate.user_id} value={candidate.user_id}>
                        {candidate.name || 'Unknown'} {candidate.phone ? `(${candidate.phone})` : ''}
                      </SelectItem>
                    ))}
                    {listerUsers.length > 0 && filteredListerUsers.length === 0 && (
                      <div className="px-2 py-1.5 text-sm text-muted-foreground">No matching users.</div>
                    )}
                  </SelectContent>
                </Select>
                {listerUsersError ? (
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="text-sm text-destructive">{listerUsersError}</p>
                    <Button variant="link" size="sm" className="p-0" onClick={() => void fetchListerUsers()}>
                      Retry
                    </Button>
                  </div>
                ) : !listerUsersLoading && listerUsers.length === 0 ? (
                  <p className="mt-1 text-sm text-muted-foreground">No users found.</p>
                ) : null}
                {isPhoneOnlyLister && (
                  <div className="mt-3 rounded-lg border border-border p-3">
                    <p className="mb-3 text-sm text-muted-foreground">
                      This contact will not have a login. The property will be managed from the admin account.
                    </p>
                    <IndianMobileField
                      id="new-member-phone"
                      label="New member mobile number"
                      value={propertyForm.owner_phone}
                      required
                      onChange={owner_phone => setPropertyForm(prev => ({ ...prev, owner_phone }))}
                    />
                  </div>
                )}
                {listerUsersLoading && (
                  <p role="status" className="mt-1 text-sm text-muted-foreground">Loading users...</p>
                )}
              </div>
            )}
            <div>
              <Label>Title *</Label>
              <Input value={propertyForm.title} onChange={e => setPropertyForm(prev => ({ ...prev, title: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>City *</Label>
                <Input
                  value={propertyForm.city}
                  onChange={event => {
                    setPropertyCoordinates(null);
                    setPropertyForm(prev => ({ ...prev, city: event.target.value }));
                  }}
                />
              </div>
              <div>
                <Label>Area *</Label>
                <LocationAutocompleteInput
                  value={propertyForm.area}
                  onChange={area => {
                    setPropertyCoordinates(null);
                    setPropertyForm(prev => ({ ...prev, area }));
                  }}
                  onSelect={suggestion => {
                    setPropertyForm(prev => ({
                      ...prev,
                      area: suggestion.main_text,
                      city: suggestion.city || prev.city,
                      address: suggestion.mapLink ? suggestion.description : prev.address,
                    }));
                    setPropertyCoordinates(
                      suggestion.lat !== undefined && suggestion.lng !== undefined
                        ? { lat: suggestion.lat, lng: suggestion.lng }
                        : null,
                    );
                  }}
                  city={propertyForm.city}
                  country="in"
                  placeholder="Search or type an area"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Rent (₹) *</Label>
                <Input type="number" value={propertyForm.rent} onChange={e => setPropertyForm(prev => ({ ...prev, rent: e.target.value }))} />
              </div>
              <div>
                <Label>Type</Label>
                <Select value={propertyForm.property_type} onValueChange={v => setPropertyForm(prev => {
                  const selectedPgType = PG_PROPERTY_TYPE_OPTIONS.find(option => option.value === v.toLowerCase());
                  return {
                    ...prev,
                    property_type: v,
                    tenant_type: selectedPgType?.tenantType || (isPgPropertyType(prev.property_type) ? 'anyone' : prev.tenant_type),
                  };
                })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1BHK">1BHK</SelectItem>
                    <SelectItem value="2BHK">2BHK</SelectItem>
                    <SelectItem value="3BHK">3BHK</SelectItem>
                    {PG_PROPERTY_TYPE_OPTIONS.map(option => (
                      <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                    ))}
                    <SelectItem value="Hotel">Hotel</SelectItem>
                    <SelectItem value="Commercial">Commercial</SelectItem>
                    <SelectItem value="Plot">Plot</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Bedrooms</Label>
                <Input type="number" value={propertyForm.bedrooms} onChange={e => setPropertyForm(prev => ({ ...prev, bedrooms: e.target.value }))} />
              </div>
              <div>
                <Label>Bathrooms</Label>
                <Input type="number" value={propertyForm.bathrooms} onChange={e => setPropertyForm(prev => ({ ...prev, bathrooms: e.target.value }))} />
              </div>
              <div>
                <Label>Sqft</Label>
                <Input type="number" value={propertyForm.sqft} onChange={e => setPropertyForm(prev => ({ ...prev, sqft: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Security Deposit (₹)</Label>
                <Input type="number" value={propertyForm.security_deposit} onChange={e => setPropertyForm(prev => ({ ...prev, security_deposit: e.target.value }))} />
              </div>
              <div>
                <Label>Furnishing</Label>
                <Select value={propertyForm.furnishing} onValueChange={v => setPropertyForm(prev => ({ ...prev, furnishing: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Furnished">Furnished</SelectItem>
                    <SelectItem value="Semi-Furnished">Semi-Furnished</SelectItem>
                    <SelectItem value="Unfurnished">Unfurnished</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {!isPgPropertyType(propertyForm.property_type) && (
                <div>
                  <Label>Tenant Type</Label>
                  <Select value={propertyForm.tenant_type} onValueChange={v => setPropertyForm(prev => ({ ...prev, tenant_type: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select tenant type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="anyone">Anyone</SelectItem>
                      <SelectItem value="family">Family</SelectItem>
                      <SelectItem value="bachelor">Bachelor</SelectItem>
                      <SelectItem value="student">Student</SelectItem>
                      <SelectItem value="working_professional">Working Professional</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className={isPgPropertyType(propertyForm.property_type) ? 'col-span-2' : ''}>
                <Label>Available From</Label>
                <Input type="date" value={propertyForm.available_date} onChange={e => setPropertyForm(prev => ({ ...prev, available_date: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Sharing Type</Label>
                <Select value={propertyForm.sharing_type} onValueChange={v => setPropertyForm(prev => ({ ...prev, sharing_type: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Single">Single</SelectItem>
                    <SelectItem value="Double">Double</SelectItem>
                    <SelectItem value="Triple">Triple</SelectItem>
                    <SelectItem value="Four+">Four+</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Room Type</Label>
                <Select value={propertyForm.room_type} onValueChange={v => setPropertyForm(prev => ({ ...prev, room_type: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AC">AC</SelectItem>
                    <SelectItem value="Non-AC">Non-AC</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Meal Included</Label>
                <Select value={propertyForm.meal_included} onValueChange={v => setPropertyForm(prev => ({ ...prev, meal_included: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Yes">Yes</SelectItem>
                    <SelectItem value="No">No</SelectItem>
                    <SelectItem value="Optional">Optional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Facing</Label>
                <Select value={propertyForm.facing} onValueChange={v => setPropertyForm(prev => ({ ...prev, facing: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="North">North</SelectItem>
                    <SelectItem value="South">South</SelectItem>
                    <SelectItem value="East">East</SelectItem>
                    <SelectItem value="West">West</SelectItem>
                    <SelectItem value="North-East">North-East</SelectItem>
                    <SelectItem value="North-West">North-West</SelectItem>
                    <SelectItem value="South-East">South-East</SelectItem>
                    <SelectItem value="South-West">South-West</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Plot Area</Label>
                <Input value={propertyForm.plot_area} onChange={e => setPropertyForm(prev => ({ ...prev, plot_area: e.target.value }))} placeholder="e.g. 1200 sqft" />
              </div>
              <div>
                <Label>Star Rating</Label>
                <Select value={propertyForm.star_rating} onValueChange={v => setPropertyForm(prev => ({ ...prev, star_rating: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 Star</SelectItem>
                    <SelectItem value="2">2 Stars</SelectItem>
                    <SelectItem value="3">3 Stars</SelectItem>
                    <SelectItem value="4">4 Stars</SelectItem>
                    <SelectItem value="5">5 Stars</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Address</Label>
              <LocationAutocompleteInput
                value={propertyForm.address}
                onChange={address => {
                  setPropertyCoordinates(null);
                  setPropertyForm(prev => ({ ...prev, address }));
                }}
                onSelect={suggestion => {
                  setPropertyForm(prev => ({
                    ...prev,
                    address: suggestion.description,
                    area: suggestion.mapLink ? suggestion.main_text : prev.area,
                    city: suggestion.city || prev.city,
                  }));
                  setPropertyCoordinates(
                    suggestion.lat !== undefined && suggestion.lng !== undefined
                      ? { lat: suggestion.lat, lng: suggestion.lng }
                      : null,
                  );
                }}
                city={propertyForm.city}
                country="in"
                placeholder="Search or type an address"
              />
            </div>
            {!isPhoneOnlyLister && (
              <IndianMobileField
                id="owner-phone"
                label="Owner Mobile Number"
                value={propertyForm.owner_phone}
                onChange={owner_phone => setPropertyForm(prev => ({ ...prev, owner_phone }))}
              />
            )}
            <div>
              <Label>Description</Label>
              <Textarea value={propertyForm.description} onChange={e => setPropertyForm(prev => ({ ...prev, description: e.target.value }))} rows={3} />
            </div>
            <div>
              <Label>Images ({propertyImages.length}/10)</Label>
              {propertyImages.length > 0 && (
                <div className="grid grid-cols-4 gap-2 mt-2 mb-2">
                  {propertyImages.map((img, i) => (
                    <div key={i} className="relative group rounded-lg overflow-hidden border border-border aspect-square">
                      <img src={img} alt={`Property ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removePropertyImage(i)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {propertyImages.length < 10 && (
                <div className="relative">
                  <Input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePropertyImageUpload}
                    disabled={uploadingImage}
                    className="cursor-pointer"
                  />
                  {uploadingImage && (
                    <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                      <Loader2 className="w-3 h-3 animate-spin" /> Uploading...
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <Button onClick={handleSaveProperty} className="flex-1" disabled={uploadingImage}>{editingProperty ? 'Update Property' : 'Add Property'}</Button>
              <Button variant="outline" onClick={() => { setEditingProperty(null); setAddingProperty(false); }}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========== Stat Detail Dialog ========== */}
      <Dialog open={!!statDetailOpen} onOpenChange={(open) => { if (!open) setStatDetailOpen(null); }}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" /> {statDetailOpen} — Details
            </DialogTitle>
          </DialogHeader>
          {statDetailData.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No data found</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {Object.keys(statDetailData[0]).map(key => (
                      <TableHead key={key} className="capitalize whitespace-nowrap">{key.replace(/_/g, ' ')}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {statDetailData.slice(0, 50).map((row, i) => (
                    <TableRow key={i}>
                      {Object.entries(row).map(([key, val], j) => (
                        <TableCell key={j} className="whitespace-nowrap text-sm">
                          {key.includes('created_at') || key.includes('paid_at') || key.includes('expires_at')
                            ? val ? formatDate(String(val)) : '—'
                            : key === 'rent' || key === 'amount'
                            ? `₹${Number(val).toLocaleString('en-IN')}`
                            : key === 'is_hidden'
                            ? val ? 'Yes' : 'No'
                            : String(val ?? '—')}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {statDetailData.length > 50 && (
                <p className="text-xs text-muted-foreground text-center mt-2">Showing first 50 of {statDetailData.length} records</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ==================== REFERRALS & WITHDRAWALS ==================== */}
      {activeTab === 'referrals' && (
        <div className="space-y-6 mt-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">Referrals & Withdrawals</h2>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={async () => {
                  try {
                    const { exportMultiSheetXLSX } = await import('@/lib/adminExport');
                    exportMultiSheetXLSX([
                      { name: 'Withdrawals', data: withdrawals, columns: adminExportConfigs.withdrawals },
                      { name: 'User Coins', data: userCoins, columns: adminExportConfigs.userCoins },
                      { name: 'Referral Codes', data: referralCodes, columns: adminExportConfigs.referralCodes },
                      { name: 'Referrals', data: referrals, columns: adminExportConfigs.referrals },
                      { name: 'Scratch Cards', data: scratchCards, columns: adminExportConfigs.scratchCards },
                    ], 'referrals_all');
                  } catch (error) {
                    console.error('Failed to prepare admin referral export:', error);
                    toast({
                      title: 'Export failed',
                      description: error instanceof Error ? error.message : 'Please try again.',
                      variant: 'destructive',
                    });
                  }
                }}
              >
                <Download className="w-4 h-4" /> Export All
              </Button>
              <Button variant="outline" size="sm" onClick={fetchReferralData} disabled={refWithdrawLoading}>
                <RefreshCw className={`w-4 h-4 mr-2 ${refWithdrawLoading ? 'animate-spin' : ''}`} /> Refresh
              </Button>
            </div>
          </div>

          {refWithdrawLoading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
          ) : (
            <>
              {/* Summary Stats */}
              <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold">{referralCodes.length}</p><p className="text-xs text-muted-foreground">Referral Codes</p></CardContent></Card>
                <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold">{referrals.length}</p><p className="text-xs text-muted-foreground">Total Referrals</p></CardContent></Card>
                <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold">₹{userCoins.reduce((s, c) => s + c.balance, 0).toLocaleString('en-IN')}</p><p className="text-xs text-muted-foreground">Total Coin Balance</p></CardContent></Card>
                <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold">{withdrawals.filter(w => w.status === 'pending').length}</p><p className="text-xs text-muted-foreground">Pending Withdrawals</p></CardContent></Card>
                <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold text-green-500">₹{withdrawals.filter(w => w.status === 'sent').reduce((s, w) => s + w.amount, 0).toLocaleString('en-IN')}</p><p className="text-xs text-muted-foreground">Total Sent</p></CardContent></Card>
                <Card><CardContent className="pt-4 text-center"><p className="text-2xl font-bold">{scratchCards.length}</p><p className="text-xs text-muted-foreground">Scratch Cards</p></CardContent></Card>
              </div>

              {/* Withdrawal Requests */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2"><Wallet className="w-5 h-5" /> Withdrawal Requests</CardTitle>
                    <ExportDropdown data={withdrawals} filename="withdrawals" columns={adminExportConfigs.withdrawals} title="Withdrawal Requests" />
                  </div>
                  <CardDescription>Approve or reject pending coin withdrawal requests</CardDescription>
                </CardHeader>
                <CardContent>
                  {withdrawals.length === 0 ? (
                    <p className="text-muted-foreground text-center py-4">No withdrawal requests</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>User ID</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>UPI ID</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {withdrawals.map(w => (
                          <TableRow key={w.id}>
                            <TableCell>{renderUserId(w.user_id)}</TableCell>
                            <TableCell className="font-medium">₹{w.amount}</TableCell>
                            <TableCell>{w.upi_id}</TableCell>
                            <TableCell>
                              <Badge variant={w.status === 'sent' ? 'default' : w.status === 'approved' ? 'secondary' : w.status === 'rejected' ? 'destructive' : 'outline'}>
                                {w.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs">{formatDate(w.created_at)}</TableCell>
                            <TableCell>
                              {w.status === 'pending' && (
                                <div className="flex gap-1">
                                  <Button size="sm" variant="default" onClick={() => handleWithdrawalAction(w.id, 'approved')} className="h-7 text-xs">
                                    <CheckCircle className="w-3 h-3 mr-1" /> Approve
                                  </Button>
                                  <Button size="sm" variant="destructive" onClick={() => handleWithdrawalAction(w.id, 'rejected')} className="h-7 text-xs">
                                    <XCircle className="w-3 h-3 mr-1" /> Reject
                                  </Button>
                                </div>
                              )}
                              {w.status === 'approved' && (
                                <Button size="sm" variant="default" onClick={() => handleMarkAsSent(w.id)} className="h-7 text-xs bg-green-600 hover:bg-green-700">
                                  <Send className="w-3 h-3 mr-1" /> Mark as Sent
                                </Button>
                              )}
                              {(w.status === 'sent' || w.status === 'rejected') && (
                                <span className="text-xs text-muted-foreground">{w.processed_at ? formatDate(w.processed_at) : '—'}</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              {/* User Coin Balances */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2"><Crown className="w-5 h-5" /> User Coin Balances</CardTitle>
                    <ExportDropdown data={userCoins} filename="user_coins" columns={adminExportConfigs.userCoins} title="User Coin Balances" />
                  </div>
                  <CardDescription>All users with coin balances</CardDescription>
                </CardHeader>
                <CardContent>
                  {userCoins.length === 0 ? (
                    <p className="text-muted-foreground text-center py-4">No coin data</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>User ID</TableHead>
                          <TableHead>Balance</TableHead>
                          <TableHead>Total Earned</TableHead>
                          <TableHead>Total Withdrawn</TableHead>
                          <TableHead>Updated</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {userCoins.slice(0, 50).map(c => (
                          <TableRow key={c.id}>
                            <TableCell>{renderUserId(c.user_id)}</TableCell>
                            <TableCell className="font-medium">₹{c.balance}</TableCell>
                            <TableCell>₹{c.total_earned}</TableCell>
                            <TableCell>₹{c.total_withdrawn}</TableCell>
                            <TableCell className="text-xs">{formatDate(c.updated_at)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                  {userCoins.length > 50 && <p className="text-xs text-muted-foreground text-center mt-2">Showing first 50 of {userCoins.length}</p>}
                </CardContent>
              </Card>

              {/* Referral Codes */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2"><Star className="w-5 h-5" /> Referral Codes</CardTitle>
                    <ExportDropdown data={referralCodes} filename="referral_codes" columns={adminExportConfigs.referralCodes} title="Referral Codes" />
                  </div>
                  <CardDescription>All generated referral codes and their stats</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Code</TableHead>
                        <TableHead>User ID</TableHead>
                        <TableHead>Total Referrals</TableHead>
                        <TableHead>Successful</TableHead>
                        <TableHead>Created</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {referralCodes.slice(0, 50).map(rc => (
                        <TableRow key={rc.id}>
                          <TableCell className="font-mono font-medium">{rc.code}</TableCell>
                          <TableCell>{renderUserId(rc.user_id)}</TableCell>
                          <TableCell>{rc.total_referrals}</TableCell>
                          <TableCell>{rc.successful_referrals}</TableCell>
                          <TableCell className="text-xs">{formatDate(rc.created_at)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {referralCodes.length > 50 && <p className="text-xs text-muted-foreground text-center mt-2">Showing first 50 of {referralCodes.length}</p>}
                </CardContent>
              </Card>

              {/* Recent Scratch Cards */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2"><Activity className="w-5 h-5" /> Recent Scratch Cards</CardTitle>
                    <ExportDropdown data={scratchCards} filename="scratch_cards" columns={adminExportConfigs.scratchCards} title="Scratch Cards" />
                  </div>
                  <CardDescription>Last 100 scratch card claims</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User ID</TableHead>
                        <TableHead>Reward</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Claimed</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {scratchCards.map(sc => (
                        <TableRow key={sc.id}>
                          <TableCell>{renderUserId(sc.user_id)}</TableCell>
                          <TableCell className="font-medium">₹{sc.reward_amount}</TableCell>
                          <TableCell className="text-xs">{sc.scratch_date}</TableCell>
                          <TableCell>{sc.is_claimed ? <CheckCircle className="w-4 h-4 text-green-500" /> : <XCircle className="w-4 h-4 text-muted-foreground" />}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {/* ==================== PREMIUM MANAGEMENT ==================== */}
      {activeTab === 'premium' && (
        <div className="mt-6">
          <AdminPremiumManager />
        </div>
      )}

      {/* ==================== FEATURED PROPERTIES ==================== */}
      {activeTab === 'featured' && (
        <div className="mt-6">
          <AdminFeaturedProperties />
        </div>
      )}
      {activeTab === 'ai-chats' && (
        <div className="mt-6">
          <AdminAIConversations />
        </div>
      )}
      {activeTab === 'promotions' && (
        <div className="mt-6">
          <AdminPromotions />
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
