import { lazy, Suspense, useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Home, MessageSquare, Bell, Heart, Users, Plus, LogIn, Search, Info, CircleHelp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import logo from '@/assets/logo.png';

const PostPropertyForm = lazy(() => import('./PostPropertyForm'));
const ProfileDropdown = lazy(() => import('./ProfileDropdown'));
const PropertyAlerts = lazy(() => import('./PropertyAlerts'));

interface HeaderProps {
  activeTab?: string;
  onTabChange?: (tab: string) => void;
  onPropertyAdded?: () => void;
  marketingNav?: boolean;
}

const Header = ({ activeTab = 'home', onTabChange, onPropertyAdded, marketingNav = false }: HeaderProps) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, loading } = useAuth();
  const [isPostFormOpen, setIsPostFormOpen] = useState(false);
  const [postFormDraftId, setPostFormDraftId] = useState<string | null>(null);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [showPropertyAlerts, setShowPropertyAlerts] = useState(false);

  const updatePostFormUrl = useCallback((draftId: string | null) => {
    const nextParams = new URLSearchParams(searchParams);
    if (draftId) {
      nextParams.delete('postAd');
      nextParams.set('draft', draftId);
    } else {
      nextParams.delete('draft');
      nextParams.set('postAd', '1');
    }
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  const closePostForm = useCallback(() => {
    setIsPostFormOpen(false);
    setPostFormDraftId(null);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('draft');
    nextParams.delete('postAd');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleDraftSaved = useCallback((draftId: string) => {
    setPostFormDraftId(draftId);
    updatePostFormUrl(draftId);
  }, [updatePostFormUrl]);

  const handlePropertyAdded = useCallback(() => {
    onPropertyAdded?.();
    setPostFormDraftId(null);
    updatePostFormUrl(null);
  }, [onPropertyAdded, updatePostFormUrl]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const updateViewport = () => setShowPropertyAlerts(mediaQuery.matches);
    updateViewport();
    mediaQuery.addEventListener('change', updateViewport);
    return () => mediaQuery.removeEventListener('change', updateViewport);
  }, []);

  useEffect(() => {
    const requestedDraftId = searchParams.get('draft');
    if (requestedDraftId) {
      setPostFormDraftId(requestedDraftId);
      setIsPostFormOpen(true);
      return;
    }
    if (searchParams.get('postAd') === '1') {
      setPostFormDraftId(null);
      setIsPostFormOpen(true);
      return;
    }
    setIsPostFormOpen(false);
    setPostFormDraftId(null);
  }, [searchParams]);

  // Fetch unread notification count
  useEffect(() => {
    if (!user) { setUnreadNotifCount(0); return; }
    const fetchCount = async () => {
      const { count } = await supabase
        .from('user_notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
      setUnreadNotifCount(count || 0);
    };
    fetchCount();

    // Real-time for new notifications
    const channel = supabase
      .channel('header-notif-count')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'user_notifications',
        filter: `user_id=eq.${user.id}`,
      }, () => {
        setUnreadNotifCount(prev => prev + 1);
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'user_notifications',
        filter: `user_id=eq.${user.id}`,
      }, () => {
        fetchCount();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const navItems = marketingNav
    ? [
        { id: 'explore', label: 'Explore', icon: Search },
        { id: 'about', label: 'About', icon: Info },
        { id: 'help', label: 'Help', icon: CircleHelp },
      ]
    : [
        { id: 'home', label: 'Home', icon: Home },
        { id: 'roommate', label: 'Roommate', icon: Users },
        { id: 'messaging', label: 'Messages', icon: MessageSquare },
        { id: 'saved', label: 'Saved', icon: Heart },
        { id: 'notifications', label: 'Alerts', icon: Bell },
      ];

  const navigateToItem = (id: string) => {
    onTabChange?.(id);
    if (id === 'explore') navigate('/#all-properties');
    else if (id === 'home') navigate('/');
    else if (id === 'about') navigate('/about');
    else if (id === 'help') navigate('/help');
    else if (id === 'messaging') navigate('/messages');
    else if (id === 'notifications') navigate('/notifications');
    else if (id === 'saved') navigate('/saved');
    else if (id === 'roommate') navigate('/need-roommate');
  };

  return (
    <>
      <header className="sticky top-0 z-50 bg-card border-b border-border">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-2">
            {/* Logo */}
            <button
              type="button"
              className="flex shrink-0 items-center gap-1.5 text-left sm:gap-2"
              onClick={() => navigate('/')}
              aria-label="Homingo home"
            >
              <img src={logo} alt="" className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover" />
              <span className="text-base sm:text-xl font-bold text-foreground">Homingo</span>
            </button>

            {/* Navigation */}
            <nav className="hidden lg:flex items-center gap-0.5">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => navigateToItem(item.id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                    activeTab === item.id
                      ? 'bg-secondary font-semibold text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                  aria-label={item.id === 'notifications' && unreadNotifCount > 0
                    ? `${item.label}, ${unreadNotifCount} unread`
                    : item.label}
                  aria-current={activeTab === item.id ? 'page' : undefined}
                >
                  <span className="relative inline-flex">
                    <item.icon className="hidden h-4 w-4 shrink-0 xl:block" />
                    {item.id === 'notifications' && unreadNotifCount > 0 && (
                      <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground">
                        {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                      </span>
                    )}
                  </span>
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              ))}
            </nav>

            {/* Actions */}
            <div className="flex items-center gap-1.5 sm:gap-3">
              {/* Property Alerts - desktop only */}
              {!marketingNav && showPropertyAlerts && (
                <div className="hidden md:block">
                  <Suspense fallback={null}><PropertyAlerts /></Suspense>
                </div>
              )}
              
              {/* Notification bell - visible on mobile/tablet only */}
              {!marketingNav && (
                <Button
                  variant="outline"
                  size="icon"
                  className="lg:hidden h-9 w-9 relative shrink-0"
                  onClick={() => navigate('/notifications')}
                  aria-label={unreadNotifCount > 0
                    ? `Notifications, ${unreadNotifCount} unread`
                    : 'Notifications'}
                >
                  <span className="relative inline-flex">
                    <Bell className="w-4 h-4" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground">
                        {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                      </span>
                    )}
                  </span>
                </Button>
              )}
              
              {/* Post Ad - hidden on mobile/tablet, shown on desktop */}
              {!marketingNav && <Button 
                className="hidden md:flex gap-2 rounded-lg font-semibold"
                onClick={() => {
                  setPostFormDraftId(null);
                  const nextParams = new URLSearchParams(searchParams);
                  nextParams.delete('draft');
                  nextParams.set('postAd', '1');
                  setSearchParams(nextParams);
                }}
              >
                <Plus className="w-4 h-4" />
                Post Ad
              </Button>}
              
              {!loading && (
                user ? (
                  <Suspense fallback={<span className="h-9 w-9" aria-hidden="true" />}>
                    <ProfileDropdown />
                  </Suspense>
                ) : (
                  <Button
                    variant="outline"
                    className="gap-2 rounded-lg"
                    onClick={() => navigate('/auth')}
                    aria-label={marketingNav ? 'Login or sign up' : 'Login'}
                  >
                    <LogIn className="w-4 h-4" />
                    <span className="hidden sm:inline">{marketingNav ? 'Login / Sign Up' : 'Login'}</span>
                  </Button>
                )
              )}
            </div>
          </div>
          {marketingNav && (
            <nav aria-label="Main navigation" className="flex gap-1 overflow-x-auto pb-2 lg:hidden">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToItem(item.id)}
                  aria-current={activeTab === item.id ? 'page' : undefined}
                  className={`shrink-0 rounded-md px-3 py-2 text-xs font-medium ${
                    activeTab === item.id
                      ? 'bg-secondary text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}
        </div>
      </header>

      {isPostFormOpen && (
        <Suspense fallback={<div role="status" className="fixed inset-x-0 bottom-20 z-[100] text-center text-sm text-muted-foreground">Loading property form...</div>}>
          <PostPropertyForm
            isOpen={isPostFormOpen}
            onClose={closePostForm}
            draftId={postFormDraftId}
            onDraftSaved={handleDraftSaved}
            onPropertyAdded={handlePropertyAdded}
          />
        </Suspense>
      )}
    </>
  );
};

export default Header;
