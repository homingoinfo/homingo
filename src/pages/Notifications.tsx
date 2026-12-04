import { useState, useEffect, useRef, useCallback } from 'react';
import {
  BadgeDollarSign,
  Bell,
  Check,
  CheckCheck,
  House,
  Loader2,
  MessageSquare,
  Reply,
  RefreshCw,
  Send,
  Shield,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MobileNav from '@/components/MobileNav';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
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
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { useToast } from '@/hooks/use-toast';

type NotificationData = { [key: string]: Json | undefined };

type Notification = {
  id: string;
  title: string;
  body: string;
  is_read: boolean | null;
  created_at: string;
  data: NotificationData | null;
};

type NotificationCategory = 'all' | 'messages' | 'offers' | 'property_updates' | 'account_activity';
type NotificationStatusFilter = 'all' | 'unread';

type PropertyPreview = {
  title: string;
  area: string;
  city: string;
  rent: number;
  image: string | null;
};

const notificationCategories: { id: NotificationCategory; label: string }[] = [
  { id: 'all', label: 'All categories' },
  { id: 'messages', label: 'Messages' },
  { id: 'offers', label: 'Offers' },
  { id: 'property_updates', label: 'Property updates' },
  { id: 'account_activity', label: 'Account activity' },
];

const normalizeNotificationData = (data: Json | null): NotificationData | null => {
  if (!data || Array.isArray(data) || typeof data !== 'object') return null;
  return data;
};

const getNotificationCategory = (notification: Notification): Exclude<NotificationCategory, 'all' | 'unread'> => {
  const type = String(notification.data?.type || '');
  if (type === 'message' || type === 'user_reply' || type === 'admin_reply') return 'messages';
  if (type === 'bargain_request') return 'offers';
  if (type.startsWith('property_')) return 'property_updates';
  return 'account_activity';
};

const getNotificationIcon = (notification: Notification) => {
  switch (getNotificationCategory(notification)) {
    case 'messages':
      return MessageSquare;
    case 'offers':
      return BadgeDollarSign;
    case 'property_updates':
      return House;
    default:
      return notification.data?.type === 'admin_access_invitation'
        || notification.data?.type === 'admin_access_invitation_response'
        ? Shield
        : notification.data?.type === 'user_reply' || notification.data?.type === 'admin_reply'
        ? MessageSquare
        : notification.title.toLowerCase().includes('account')
          ? Shield
          : UserRound;
  }
};

const Notifications = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [selectedNotificationIds, setSelectedNotificationIds] = useState<Set<string>>(new Set());
  const [propertyPreviews, setPropertyPreviews] = useState<Record<string, PropertyPreview>>({});
  const [activeCategory, setActiveCategory] = useState<NotificationCategory>('all');
  const [statusFilter, setStatusFilter] = useState<NotificationStatusFilter>('all');
  const [pendingBulkAction, setPendingBulkAction] = useState<'selected' | 'all' | null>(null);
  const [loading, setLoading] = useState(true);
  const [notificationsLoadError, setNotificationsLoadError] = useState<string | null>(null);
  const [notificationsReloadToken, setNotificationsReloadToken] = useState(0);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [isDeletingSelected, setIsDeletingSelected] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [respondingToRequestId, setRespondingToRequestId] = useState<string | null>(null);
  const [respondingToInvitationId, setRespondingToInvitationId] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);

  const fetchPropertyPreviews = useCallback(async (propertyIds: string[]) => {
    const uniqueIds = [...new Set(propertyIds)];
    if (uniqueIds.length === 0) return;

    const { data, error } = await supabase
      .from('properties')
      .select('id, title, area, city, rent, images')
      .in('id', uniqueIds);
    if (error) throw error;

    setPropertyPreviews(previous => ({
      ...previous,
      ...(data || []).reduce<Record<string, PropertyPreview>>((previews, property) => {
        previews[property.id] = {
          title: property.title,
          area: property.area,
          city: property.city,
          rent: Number(property.rent),
          image: property.images?.[0] || null,
        };
        return previews;
      }, {}),
    }));
  }, []);

  const handleTabChange = (tab: string) => {
    if (tab === 'home') navigate('/');
    else if (tab === 'messaging') navigate('/messages');
    else if (tab === 'notifications') navigate('/notifications');
    else if (tab === 'saved') navigate('/saved');
  };

  const fetchNotifications = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotificationsLoadError(null);
    try {
      const { data, error } = await supabase
        .from('user_notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;

      const loadedNotifications = (data || []).map(notification => ({
        ...notification,
        data: normalizeNotificationData(notification.data),
      }));
      setNotifications(loadedNotifications);
      const propertyIds = loadedNotifications
        .map(notification => notification.data?.property_id)
        .filter((propertyId): propertyId is string => typeof propertyId === 'string');
      try {
        await fetchPropertyPreviews(propertyIds);
      } catch (previewError) {
        console.error('Failed to load notification property previews:', previewError);
        toast({
          title: 'Some property details are unavailable',
          description: previewError instanceof Error ? previewError.message : 'Please try again later.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('Failed to load notifications:', error);
      const message = error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
          ? error.message
          : 'Please try again.';
      setNotifications([]);
      setNotificationsLoadError(message);
      toast({
        title: 'Could not load notifications',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [user, toast, fetchPropertyPreviews]);

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications, notificationsReloadToken]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel('user-notifications')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'user_notifications',
        filter: `user_id=eq.${user.id}`,
      }, (payload) => {
        const notification = {
          ...(payload.new as Notification),
          data: normalizeNotificationData((payload.new as Notification).data as Json | null),
        };
        setNotifications(prev => [notification, ...prev.filter(existing => existing.id !== notification.id)]);
        const propertyId = notification.data?.property_id;
        if (typeof propertyId === 'string') {
          void fetchPropertyPreviews([propertyId]).catch(error => {
            console.error('Failed to load notification property preview:', error);
          });
        }
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'user_notifications',
        filter: `user_id=eq.${user.id}`,
      }, (payload) => {
        const updatedNotification = {
          ...(payload.new as Notification),
          data: normalizeNotificationData((payload.new as Notification).data as Json | null),
        };
        setNotifications(previous => previous.map(notification =>
          notification.id === updatedNotification.id ? updatedNotification : notification
        ));
      })
      .on('postgres_changes', {
        event: 'DELETE',
        schema: 'public',
        table: 'user_notifications',
      }, (payload) => {
        const deletedId = (payload.old as Partial<Notification>).id;
        if (typeof deletedId === 'string') {
          setNotifications(previous => previous.filter(notification => notification.id !== deletedId));
          setSelectedNotificationIds(previous => {
            const next = new Set(previous);
            next.delete(deletedId);
            return next;
          });
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, fetchPropertyPreviews]);

  const markAsRead = async (id: string) => {
    if (!user) return;
    const { error } = await supabase
      .from('user_notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('user_id', user.id);
    if (error) {
      toast({ title: 'Could not update notification', description: error.message, variant: 'destructive' });
      return;
    }
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const markAllRead = async () => {
    if (!user) return;
    const unreadIds = notifications.filter(n => !n.is_read).map(n => n.id);
    if (unreadIds.length === 0) return;
    const { error } = await supabase
      .from('user_notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .in('id', unreadIds);
    if (error) {
      toast({ title: 'Could not mark notifications as read', description: error.message, variant: 'destructive' });
      return;
    }
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  const deleteNotification = async (id: string) => {
    if (!user) return;
    const { error } = await supabase
      .from('user_notifications')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);
    if (error) {
      toast({ title: 'Could not delete notification', description: error.message, variant: 'destructive' });
      return;
    }
    setNotifications(prev => prev.filter(n => n.id !== id));
    setSelectedNotificationIds(prev => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    toast({ title: 'Notification deleted' });
  };

  const toggleNotificationSelection = (id: string) => {
    setSelectedNotificationIds(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const deleteSelectedNotifications = async () => {
    if (!user || selectedNotificationIds.size === 0) return;
    setIsDeletingSelected(true);
    const ids = [...selectedNotificationIds];
    const { error } = await supabase
      .from('user_notifications')
      .delete()
      .eq('user_id', user.id)
      .in('id', ids);
    if (error) {
      toast({ title: 'Could not delete selected notifications', description: error.message, variant: 'destructive' });
      setIsDeletingSelected(false);
      return;
    }
    setNotifications(previous => previous.filter(notification => !selectedNotificationIds.has(notification.id)));
    setSelectedNotificationIds(new Set());
    setIsDeletingSelected(false);
    toast({ title: 'Selected notifications deleted' });
  };

  const clearAllNotifications = async () => {
    if (!user || notifications.length === 0) return;
    setIsClearingAll(true);
    const { error } = await supabase
      .from('user_notifications')
      .delete()
      .eq('user_id', user.id);
    if (error) {
      toast({ title: 'Could not clear notifications', description: error.message, variant: 'destructive' });
      setIsClearingAll(false);
      return;
    }

    setNotifications([]);
    setSelectedNotificationIds(new Set());
    setPropertyPreviews({});
    setIsClearingAll(false);
    toast({ title: 'Notifications cleared' });
  };

  const respondToVisitRequest = async (
    notification: Notification,
    decision: 'approved' | 'declined'
  ) => {
    const requestId = notification.data?.request_id;
    if (!user || typeof requestId !== 'string') return;

    setRespondingToRequestId(requestId);
    try {
      const { error } = await supabase.rpc('respond_to_property_visit_request', {
        _request_id: requestId,
        _decision: decision,
      });
      if (error) throw new Error(error.message);

      const updatedData = { ...notification.data, status: decision };
      const { error: notificationError } = await supabase
        .from('user_notifications')
        .update({ data: updatedData, is_read: true })
        .eq('id', notification.id)
        .eq('user_id', user.id);
      if (notificationError) throw new Error(notificationError.message);

      setNotifications(previous => previous.map(item => item.id === notification.id
        ? { ...item, data: updatedData, is_read: true }
        : item));
      toast({
        title: decision === 'approved' ? 'Request approved' : 'Request declined',
        description: 'The requester has been notified.',
      });
    } catch (error) {
      console.error('Failed to respond to property request:', error);
      toast({
        title: 'Could not update request',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setRespondingToRequestId(null);
    }
  };

  const respondToAdminInvitation = async (
    notification: Notification,
    decision: 'accepted' | 'declined'
  ) => {
    const invitationId = notification.data?.invitation_id;
    if (!user || typeof invitationId !== 'string') return;

    setRespondingToInvitationId(invitationId);
    try {
      const { error } = await supabase.rpc('respond_to_admin_access_invitation', {
        _invitation_id: invitationId,
        _decision: decision,
      });
      if (error) throw new Error(error.message);

      const updatedData = { ...notification.data, status: decision };
      setNotifications(previous => previous.map(item => item.id === notification.id
        ? { ...item, data: updatedData, is_read: true }
        : item));
      toast({
        title: decision === 'accepted' ? 'Admin invitation accepted' : 'Admin invitation declined',
        description: decision === 'accepted'
          ? 'Admin access is now enabled for your account.'
          : 'The primary admin has been notified.',
      });
    } catch (error) {
      console.error('Failed to respond to admin invitation:', error);
      toast({
        title: 'Could not update invitation',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setRespondingToInvitationId(null);
    }
  };

  const handleReply = async (notifId: string, notifTitle: string) => {
    if (!replyText.trim() || !user) return;
    setSendingReply(true);
    try {
      // Find admin users to send reply to
      const { data: adminRoles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'admin');
      if (rolesError) throw rolesError;
      const adminIds = (adminRoles || []).map(r => r.user_id);

      if (adminIds.length === 0) {
        toast({ title: 'No admin found', variant: 'destructive' });
        setSendingReply(false);
        return;
      }

      // Send reply as notification to all admins
      const replyNotifs = adminIds.map(adminId => ({
        user_id: adminId,
        title: `Reply from ${user.email?.split('@')[0] || 'User'}`,
        body: `Re: "${notifTitle}" — ${replyText}`,
        data: { type: 'user_reply', original_notification_id: notifId, sender_id: user.id },
      }));

      const { error } = await supabase.from('user_notifications').insert(replyNotifs);
      if (error) throw error;
      toast({ title: 'Reply sent to admin!' });
      setReplyingTo(null);
      setReplyText('');
    } catch (error) {
      toast({
        title: 'Failed to send reply',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
    setSendingReply(false);
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;
  const visibleNotifications = notifications.filter(notification => {
    if (statusFilter === 'unread' && notification.is_read) return false;
    return activeCategory === 'all' || getNotificationCategory(notification) === activeCategory;
  });
  const allNotificationsSelected = visibleNotifications.length > 0 &&
    visibleNotifications.every(notification => selectedNotificationIds.has(notification.id));
  const selectedIdsOnPage = selectedNotificationIds.size;
  const emptyNotificationTitle = notifications.length === 0
    ? 'You’re all caught up'
    : statusFilter === 'unread'
      ? 'No unread notifications'
      : activeCategory === 'all'
        ? 'No notifications'
        : `No ${notificationCategories.find(category => category.id === activeCategory)?.label.toLowerCase()} notifications`;

  const openNotification = async (notification: Notification) => {
    if (!notification.is_read) await markAsRead(notification.id);

    const type = String(notification.data?.type || '');
    const propertyId = notification.data?.property_id;
    const conversationId = type === 'message'
      ? notification.data?.sender_id
      : type === 'bargain_request'
        ? notification.data?.requester_id
        : undefined;

    if (typeof conversationId === 'string') {
      navigate(`/messages?conversation=${encodeURIComponent(conversationId)}`);
    } else if (typeof propertyId === 'string') {
      navigate(`/property/${propertyId}`);
    }
  };

  const formatTime = (d: string) => {
    const diff = Date.now() - new Date(d).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-background pb-16 lg:pb-0">
        <Header activeTab="notifications" onTabChange={handleTabChange} />
        <main className="container mx-auto px-4 py-12">
          <div className="flex flex-col items-center justify-center text-center">
            <Bell className="w-16 h-16 text-muted-foreground mb-4" />
            <h1 className="text-2xl font-bold text-foreground mb-2">Notifications</h1>
            <p className="text-muted-foreground mb-6">Please login to view your notifications</p>
            <Button onClick={() => navigate('/auth')}>Login</Button>
          </div>
        </main>
        <div className="hidden md:block"><Footer /></div>
        <MobileNav activeTab="notifications" onTabChange={handleTabChange} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header activeTab="notifications" onTabChange={handleTabChange} />
      <main className="container mx-auto max-w-4xl px-4 py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-foreground">Notifications</h1>
              {unreadCount > 0 && (
                <span className="min-w-6 rounded-full bg-primary/10 px-2 py-0.5 text-center text-xs font-semibold text-primary">
                  {unreadCount}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1">
            {notifications.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs"
                onClick={() => setSelectedNotificationIds(
                  allNotificationsSelected
                    ? new Set([...selectedNotificationIds].filter(id =>
                      !visibleNotifications.some(notification => notification.id === id)))
                    : new Set([...selectedNotificationIds, ...visibleNotifications.map(notification => notification.id)])
                )}
              >
                {allNotificationsSelected ? 'Clear selection' : 'Select all'}
              </Button>
            )}
            {selectedIdsOnPage > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPendingBulkAction('selected')}
                disabled={isDeletingSelected}
                className="gap-1.5 text-xs text-destructive hover:text-destructive"
              >
                {isDeletingSelected ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Delete selected ({selectedIdsOnPage})
              </Button>
            )}
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" onClick={markAllRead} className="gap-1.5 text-xs">
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </Button>
            )}
            {notifications.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPendingBulkAction('all')}
                disabled={isClearingAll}
                className="gap-1.5 text-xs text-destructive hover:text-destructive"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear all
              </Button>
            )}
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border">
          <div className="flex gap-5" role="group" aria-label="Notification status filter">
            {([
              { id: 'all', label: 'All' },
              { id: 'unread', label: 'Unread' },
            ] as const).map(filter => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setStatusFilter(filter.id)}
                aria-pressed={statusFilter === filter.id}
                className={`border-b-2 px-1 pb-3 text-sm transition-colors ${
                  statusFilter === filter.id
                    ? 'border-primary font-medium text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {filter.label}
                {filter.id === 'unread' && unreadCount > 0 && (
                  <span className="ml-1.5 text-xs">{unreadCount}</span>
                )}
              </button>
            ))}
          </div>
          <select
            aria-label="Filter by notification category"
            value={activeCategory}
            onChange={event => setActiveCategory(event.target.value as NotificationCategory)}
            className="mb-2 h-9 min-w-40 border border-border bg-card px-3 text-sm text-foreground"
          >
            {notificationCategories.map(category => (
              <option key={category.id} value={category.id}>{category.label}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : notificationsLoadError ? (
          <div role="alert" className="flex flex-col items-center gap-3 border border-border bg-card px-6 py-14 text-center">
            <p className="text-sm text-destructive">{notificationsLoadError}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNotificationsReloadToken(token => token + 1)}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Try again
            </Button>
          </div>
        ) : visibleNotifications.length === 0 ? (
          <div className="border border-border bg-card px-6 py-14 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Bell className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="font-medium text-foreground">
              {emptyNotificationTitle}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Updates about your properties and conversations will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border border-y border-border">
            {visibleNotifications.map(n => {
              const NotificationIcon = getNotificationIcon(n);
              const categoryLabel = notificationCategories.find(category => category.id === getNotificationCategory(n))?.label;
              const propertyId = typeof n.data?.property_id === 'string' ? n.data.property_id : null;
              const imageUrl = typeof n.data?.image_url === 'string' ? n.data.image_url : null;
              const propertyPreview = propertyId ? propertyPreviews[propertyId] : null;
              return (
              <div
                key={n.id}
                className={`relative p-4 transition-colors cursor-pointer ${
                  n.is_read
                    ? 'bg-card hover:bg-muted/30'
                    : 'bg-primary/[0.04] hover:bg-primary/[0.07]'
                }`}
                onClick={() => void openNotification(n)}
                onTouchStart={(event) => {
                  touchStartX.current = event.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(event) => {
                  if (touchStartX.current === null) return;
                  const swipeDistance = touchStartX.current - event.changedTouches[0].clientX;
                  touchStartX.current = null;
                  if (swipeDistance > 80) {
                    event.preventDefault();
                    event.stopPropagation();
                    void deleteNotification(n.id);
                  }
                }}
              >
                {!n.is_read && (
                  <span className="absolute right-4 top-4 h-2 w-2 rounded-full bg-primary" />
                )}
                <div className="flex items-start gap-3 pr-4">
                  <Checkbox
                    checked={selectedNotificationIds.has(n.id)}
                    aria-label={`Select notification: ${n.title}`}
                    onClick={(event) => event.stopPropagation()}
                    onCheckedChange={() => toggleNotificationSelection(n.id)}
                    className="mt-1"
                  />
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                    n.is_read ? 'bg-muted' : 'bg-primary/10'
                  }`}>
                    <NotificationIcon className={`h-4 w-4 ${n.is_read ? 'text-muted-foreground' : 'text-primary'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className={`text-sm ${n.is_read ? 'font-medium' : 'font-semibold'} text-foreground`}>{n.title}</p>
                      {categoryLabel && (
                        <span className="text-xs text-muted-foreground">{categoryLabel}</span>
                      )}
                      <span className="ml-auto shrink-0 text-xs text-muted-foreground">{formatTime(n.created_at)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{n.body}</p>
                    {propertyPreview && (
                      <div className="mt-3 flex max-w-md items-center gap-3 border border-border bg-background p-2">
                        {propertyPreview.image ? (
                          <img
                            src={propertyPreview.image}
                            alt=""
                            className="h-14 w-16 shrink-0 object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-14 w-16 shrink-0 items-center justify-center bg-muted">
                            <House className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{propertyPreview.title}</p>
                          <p className="truncate text-xs text-muted-foreground">{propertyPreview.area}, {propertyPreview.city}</p>
                          <p className="mt-0.5 text-xs font-medium text-foreground">₹{propertyPreview.rent.toLocaleString('en-IN')}/mo</p>
                        </div>
                      </div>
                    )}
                    {imageUrl && (
                      <img
                        src={imageUrl}
                        alt=""
                        className="mt-2 max-h-64 w-auto border border-border object-cover cursor-pointer"
                        onClick={event => {
                          event.stopPropagation();
                          window.open(imageUrl, '_blank', 'noopener,noreferrer');
                        }}
                      />
                    )}

                    {/* Action buttons */}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {(n.data?.type === 'bargain_request' || n.data?.type === 'message') && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={(event) => {
                            event.stopPropagation();
                            void openNotification(n);
                          }}
                        >
                          Open chat
                        </Button>
                      )}
                      {n.data?.type === 'property_alert_match' &&
                        typeof n.data?.property_id === 'string' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={(event) => {
                            event.stopPropagation();
                            void openNotification(n);
                          }}
                        >
                          View property
                        </Button>
                      )}
                      {n.data?.type === 'property_visit_request' &&
                        n.data?.status === 'pending' &&
                        typeof n.data?.request_id === 'string' && (
                        <>
                          <Button
                            variant="default"
                            size="sm"
                            className="h-7 text-xs"
                            disabled={respondingToRequestId === n.data.request_id}
                            onClick={(event) => {
                              event.stopPropagation();
                              void respondToVisitRequest(n, 'approved');
                            }}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            disabled={respondingToRequestId === n.data.request_id}
                            onClick={(event) => {
                              event.stopPropagation();
                              void respondToVisitRequest(n, 'declined');
                            }}
                          >
                            Decline
                          </Button>
                        </>
                      )}
                      {n.data?.type === 'admin_access_invitation' &&
                        n.data?.status === 'pending' &&
                        typeof n.data?.invitation_id === 'string' && (
                        <>
                          <Button
                            variant="default"
                            size="sm"
                            className="h-7 text-xs"
                            disabled={respondingToInvitationId === n.data.invitation_id}
                            onClick={(event) => {
                              event.stopPropagation();
                              void respondToAdminInvitation(n, 'accepted');
                            }}
                          >
                            Accept
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            disabled={respondingToInvitationId === n.data.invitation_id}
                            onClick={(event) => {
                              event.stopPropagation();
                              void respondToAdminInvitation(n, 'declined');
                            }}
                          >
                            Decline
                          </Button>
                        </>
                      )}
                      {!n.is_read && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs gap-1"
                          onClick={(event) => {
                            event.stopPropagation();
                            void markAsRead(n.id);
                          }}
                        >
                          <Check className="w-3 h-3" /> Read
                        </Button>
                      )}
                      {!String(n.data?.type || '').startsWith('property_visit_request')
                        && n.data?.type !== 'admin_access_invitation'
                        && n.data?.type !== 'admin_access_invitation_response'
                        && n.data?.type !== 'property_alert_match'
                        && n.data?.type !== 'bargain_request'
                        && n.data?.type !== 'message' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs gap-1"
                          onClick={(event) => {
                            event.stopPropagation();
                            setReplyingTo(replyingTo === n.id ? null : n.id);
                            setReplyText('');
                          }}
                        >
                          <Reply className="w-3 h-3" /> Reply
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs gap-1 text-destructive hover:text-destructive"
                        onClick={(event) => {
                          event.stopPropagation();
                          void deleteNotification(n.id);
                        }}
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </Button>
                    </div>

                    {/* Reply box */}
                    {replyingTo === n.id && (
                      <div className="mt-3 space-y-2 p-3 rounded-lg bg-muted/50 border border-border">
                        <div onClick={event => event.stopPropagation()}>
                        <Textarea
                          placeholder="Type your reply to admin..."
                          value={replyText}
                          onChange={e => setReplyText(e.target.value)}
                          rows={2}
                          className="text-sm"
                          autoFocus
                        />
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={() => handleReply(n.id, n.title)}
                            disabled={sendingReply || !replyText.trim()}
                          >
                            {sendingReply ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                            Send Reply
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setReplyingTo(null)}>
                            <X className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );})}
          </div>
        )}
      </main>
      <div className="hidden md:block"><Footer /></div>
      <MobileNav activeTab="notifications" onTabChange={handleTabChange} />
      <AlertDialog open={pendingBulkAction !== null} onOpenChange={open => {
        if (!open && !isDeletingSelected && !isClearingAll) setPendingBulkAction(null);
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingBulkAction === 'all' ? 'Clear all notifications?' : 'Delete selected notifications?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingBulkAction === 'all'
                ? 'This permanently removes all notifications from your inbox.'
                : `This permanently removes ${selectedNotificationIds.size} selected notification${selectedNotificationIds.size === 1 ? '' : 's'}.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingSelected || isClearingAll}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeletingSelected || isClearingAll}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={event => {
                event.preventDefault();
                if (pendingBulkAction === 'all') void clearAllNotifications().then(() => setPendingBulkAction(null));
                else void deleteSelectedNotifications().then(() => setPendingBulkAction(null));
              }}
            >
              {(isDeletingSelected || isClearingAll) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Notifications;