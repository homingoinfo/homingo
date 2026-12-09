import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { 
  Heart, 
  Share2, 
  MapPin, 
  Bed, 
  Bath, 
  Square, 
  Phone, 
  MessageCircle,
  Navigation,
  Calendar,
  Play,
  ChevronLeft,
  ChevronRight,
  X,
  User,
  Clock,
  Eye,
  Home,
  Check,
  CheckCheck,
  Send,
  Crown,
  Lock,
  Users,
  ArrowLeft,
} from 'lucide-react';
import PropertyOwnerActions from '@/components/PropertyOwnerActions';
import PropertyReviewSection from '@/components/PropertyReviewSection';
import NearbyAmenities from '@/components/NearbyAmenities';
import OpenStreetMapCanvas from '@/components/OpenStreetMapCanvas';
import BargainRequest from '@/components/BargainRequest';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from '@/components/ui/carousel';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Property } from '@/types/property';
import { usePremiumGate } from '@/hooks/usePremiumGate';
import { usePremiumLimits } from '@/hooks/usePremiumLimits';
import { PREMIUM_COMING_SOON } from '@/data/premiumPlans';
import { getRoommateNeedLabel } from '@/lib/roommate';
import { formatCityName } from '@/lib/locations';
import logo from '@/assets/logo.png';

const SAVED_PROPERTIES_STORAGE_KEY = 'saved-properties';

const useSavedProperties = () => {
  const [savedIds, setSavedIds] = useState<Set<string>>(() => {
    try {
      const stored = window.localStorage.getItem(SAVED_PROPERTIES_STORAGE_KEY);
      const parsed: unknown = stored ? JSON.parse(stored) : [];
      return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
    } catch {
      return new Set();
    }
  });
  const [pendingIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_PROPERTIES_STORAGE_KEY, JSON.stringify([...savedIds]));
    } catch (error) {
      console.warn('Could not save properties in local storage:', error);
    }
  }, [savedIds]);

  const toggleSaved = async (id: string) => {
    setSavedIds((current) => {
      const updated = new Set(current);
      if (updated.has(id)) updated.delete(id);
      else updated.add(id);
      return updated;
    });
  };

  return { savedIds, pendingIds, isLoading: false, storageMode: 'local-only' as const, toggleSaved };
};

interface ChatMessage {
  id: string;
  content: string;
  sender: 'me' | 'other';
  time: string;
  status: 'sent' | 'delivered' | 'read';
}

const PropertyDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const { isPro, loading: premiumLoading } = usePremiumGate();
  const { limits: premiumLimits, loading: limitsLoading } = usePremiumLimits();
  const { savedIds, pendingIds, isLoading: isLoadingSaved, storageMode, toggleSaved } = useSavedProperties();
  
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [galleryApi, setGalleryApi] = useState<CarouselApi>();
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [isSendingVisitRequest, setIsSendingVisitRequest] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [isRequestingOwnerPhone, setIsRequestingOwnerPhone] = useState(false);
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [showChatModal, setShowChatModal] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [ownerProfile, setOwnerProfile] = useState<{ name: string | null; avatar_url: string | null; phone: string | null; verified: boolean | null } | null>(null);
  const [propertyOwnerId, setPropertyOwnerId] = useState<string | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const recordedViewForIdRef = useRef<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dbProperty, setDbProperty] = useState<any>(null);
  const [contactAccessBlocked, setContactAccessBlocked] = useState(false);
  const [freeLimitChecked, setFreeLimitChecked] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [propertyLoadError, setPropertyLoadError] = useState<string | null>(null);
  const [propertyRetryCount, setPropertyRetryCount] = useState(0);

  useEffect(() => {
    if (!galleryApi) return;

    const updateCurrentImage = () => setCurrentImageIndex(galleryApi.selectedScrollSnap());
    updateCurrentImage();
    galleryApi.on('select', updateCurrentImage);
    galleryApi.on('reInit', updateCurrentImage);

    return () => {
      galleryApi.off('select', updateCurrentImage);
      galleryApi.off('reInit', updateCurrentImage);
    };
  }, [galleryApi]);
  
  const [scheduleData, setScheduleData] = useState({
    name: '',
    phone: '',
    date: '',
    time: '',
    message: '',
  });

  const cachedProperty = (location.state as { property?: Property } | null)?.property;

  // Fetch property from database
  useEffect(() => {
    let active = true;
    const recordView = (propertyId: string) => {
      if (recordedViewForIdRef.current === propertyId) return;
      recordedViewForIdRef.current = propertyId;

      void supabase.rpc('increment_property_view', { _property_id: propertyId })
        .then(({ data, error }) => {
          if (error) throw error;
          if (active && typeof data === 'number') {
            setDbProperty((current: typeof dbProperty) =>
              current?.id === propertyId ? { ...current, viewsCount: data } : current
            );
          }
        })
        .catch((error) => {
          if (recordedViewForIdRef.current === propertyId) {
            recordedViewForIdRef.current = null;
          }
          console.error('Could not record property view:', error);
        });
    };

    const fetchProperty = async () => {
      setIsLoading(true);
      setPropertyLoadError(null);
      setDbProperty(null);
      setPropertyOwnerId(null);

      try {
        if (!id) return;

        if (cachedProperty?.id === id) {
          if (active) {
            setDbProperty(cachedProperty);
            setPropertyOwnerId(cachedProperty.userId || null);
          }
          recordView(id);
          return;
        }

        const { data, error } = await supabase
          .from('properties')
          .select('*')
          .eq('id', id)
          .maybeSingle();

        if (error) throw error;
        if (!data || !active) return;

        const propertyType = typeof data.property_type === 'string' ? data.property_type : '';
        const normalizedPropertyType = propertyType.toLowerCase();
        setDbProperty({
          id: data.id,
          title: data.title,
          location: data.area,
          city: data.city,
          price: Number(data.rent),
          priceUnit: 'mo' as const,
          type: normalizedPropertyType.includes('bhk') ? 'BHK' :
                normalizedPropertyType === 'pg' ? 'PG' :
                normalizedPropertyType === 'hotel' ? 'Hotel' :
                normalizedPropertyType === 'commercial' ? 'Commercial' :
                normalizedPropertyType === 'plot' ? 'Plot' : 'BHK',
          bhk: propertyType.match(/(\d+)bhk/i)?.[1] ? parseInt(propertyType.match(/(\d+)bhk/i)![1]) : undefined,
          bedrooms: data.bedrooms || 0,
          bathrooms: data.bathrooms || 0,
          sqft: data.sqft || 0,
          viewsCount: typeof data.views_count === 'number' ? data.views_count : undefined,
          contactPhone: data.contact_phone || undefined,
          image: data.images?.[0] || '',
          images: data.images || [],
          isFeatured: false,
          tenantType: data.tenant_type as Property['tenantType'],
          propertyType,
          roommateLookingFor: data.sharing_type,
          userId: data.user_id,
          postedDate: data.created_at,
          availableDate: data.available_date || undefined,
          coordinates:
            typeof data.latitude === 'number' && typeof data.longitude === 'number'
              ? { lat: data.latitude, lng: data.longitude }
              : undefined,
          description: data.description,
          furnishing: data.furnishing,
          address: data.address,
          securityDeposit: data.security_deposit,
          videos: data.videos || [],
        });
        setPropertyOwnerId(data.user_id);
        recordView(data.id);
      } catch (error) {
        if (active) {
          console.error('Could not load property details:', error);
          setPropertyLoadError(error instanceof Error ? error.message : 'Please try again.');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    
    void fetchProperty();
    return () => {
      active = false;
    };
  }, [id, cachedProperty, propertyRetryCount]);

  // Fetch current user's role
  useEffect(() => {
    const fetchUserRole = async () => {
      if (!user) return;
      const { data } = await supabase.rpc('get_user_role', { _user_id: user.id });
      if (data) setUserRole(data);
    };
    fetchUserRole();
  }, [user]);

  // Fetch owner profile when we have the owner ID
  useEffect(() => {
    const fetchOwnerProfile = async () => {
      if (!propertyOwnerId) return;
      
      const { data: profile } = await supabase
        .from('profiles')
        .select('name, avatar_url, phone, phone_verified')
        .eq('user_id', propertyOwnerId)
        .maybeSingle();
      
      if (profile) {
        setOwnerProfile({
          name: profile.name,
          avatar_url: profile.avatar_url,
          phone: profile.phone,
          verified: profile.phone_verified,
        });
      }
    };
    
    fetchOwnerProfile();
  }, [propertyOwnerId]);

  // Fetch messages when chat opens
  useEffect(() => {
    const fetchMessages = async () => {
      if (!showChatModal || !user || !propertyOwnerId) return;
      
      setIsLoadingMessages(true);
      
      const { data: messages, error } = await supabase
        .from('messages')
        .select('*')
        .eq('property_id', id)
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order('created_at', { ascending: true });
      
      if (!error && messages) {
        const formattedMessages: ChatMessage[] = messages.map((msg) => ({
          id: msg.id,
          content: msg.content,
          sender: msg.sender_id === user.id ? 'me' : 'other',
          time: new Date(msg.created_at).toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit' 
          }),
          status: msg.is_read ? 'read' : 'delivered',
        }));
        setChatMessages(formattedMessages);
      }
      
      setIsLoadingMessages(false);
    };
    
    fetchMessages();
  }, [showChatModal, user, propertyOwnerId, id]);

  // Set up real-time subscription for messages
  useEffect(() => {
    if (!showChatModal || !user || !propertyOwnerId) return;
    
    const channel = supabase
      .channel(`messages-${id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `property_id=eq.${id}`,
        },
        (payload) => {
          const newMsg = payload.new as any;
          if (newMsg.sender_id !== user.id) {
            setChatMessages((prev) => [
              ...prev,
              {
                id: newMsg.id,
                content: newMsg.content,
                sender: 'other',
                time: new Date(newMsg.created_at).toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
                status: 'delivered',
              },
            ]);
          }
        }
      )
      .subscribe();
    
    return () => {
      supabase.removeChannel(channel);
    };
  }, [showChatModal, user, propertyOwnerId, id]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [chatMessages]);

  const property = dbProperty;
  const isSaved = savedIds.has(property?.id ?? '');
  const description = property?.description || '';

  const images = property?.images?.length ? property.images : property?.image ? [property.image] : [];

  // Owner data from real profile
  const ownerPhone = property?.contactPhone || ownerProfile?.phone || null;
  const owner = {
    name: ownerProfile?.name || 'Property Owner',
    phone: ownerPhone ? (ownerPhone.startsWith('+') ? ownerPhone : `+91 ${ownerPhone}`) : null,
    verified: ownerProfile?.verified === true,
  };

  const isDatabaseProperty = !!dbProperty && !!propertyOwnerId;
  const isOwner = !!user && propertyOwnerId === user?.id;

  // Check the all-time free owner-contact limit for non-Pro visitors.
  useEffect(() => {
    let cancelled = false;
    const checkFreeLimit = async () => {
      if (PREMIUM_COMING_SOON || !user || isOwner || isPro) {
        setContactAccessBlocked(false);
        setFreeLimitChecked(true);
        return;
      }
      if (premiumLoading || limitsLoading) {
        setFreeLimitChecked(false);
        return;
      }

      setFreeLimitChecked(false);
      try {
        const { data, error } = await supabase.rpc('get_total_contact_count', {
          _user_id: user.id,
        });
        if (error) throw error;
        if (typeof data !== 'number') throw new Error('Invalid contact usage response.');
        if (!cancelled) setContactAccessBlocked(data >= premiumLimits.freeContactLimit);
      } catch (error) {
        console.error('Free contact limit check failed:', error);
        if (!cancelled) {
          setContactAccessBlocked(true);
          toast({
            title: 'Could not verify contact access',
            description: 'Please try again before viewing owner contact details.',
            variant: 'destructive',
          });
        }
      } finally {
        if (!cancelled) setFreeLimitChecked(true);
      }
    };
    checkFreeLimit();
    return () => { cancelled = true; };
  }, [user, id, isOwner, isPro, premiumLoading, limitsLoading, premiumLimits.freeContactLimit, toast]);

  // Gate: non-owner, non-pro user who has ALREADY hit the free contact limit
  const isGated = !PREMIUM_COMING_SOON && !isOwner && !isPro && contactAccessBlocked && freeLimitChecked;

  // Loading state
  if (isLoading) {
    return (
      <div role="status" aria-label="Loading property details" className="min-h-screen bg-background">
        <div className="h-14 border-b border-border bg-card">
          <div className="container mx-auto flex h-full items-center gap-3 px-4">
            <div className="h-8 w-8 animate-pulse rounded-full bg-muted" />
            <div className="ml-auto h-8 w-20 animate-pulse rounded-full bg-muted" />
          </div>
        </div>
        <main className="container mx-auto grid gap-8 px-4 py-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className="aspect-[16/10] animate-pulse rounded-xl bg-muted" />
            <div className="space-y-3">
              <div className="h-4 w-24 animate-pulse rounded bg-muted" />
              <div className="h-7 w-2/3 animate-pulse rounded bg-muted" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
            </div>
            <div className="space-y-3">
              <div className="h-5 w-32 animate-pulse rounded bg-muted" />
              <div className="h-3 w-full animate-pulse rounded bg-muted" />
              <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
            </div>
          </div>
          <div className="hidden space-y-4 lg:block">
            <div className="h-52 animate-pulse rounded-xl border border-border bg-card" />
            <div className="h-12 animate-pulse rounded-lg bg-muted" />
          </div>
        </main>
      </div>
    );
  }

  if (propertyLoadError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div role="alert" className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">Could not load this property</h1>
          <p className="mb-4 text-sm text-muted-foreground">{propertyLoadError}</p>
          <div className="flex justify-center gap-3">
            <Button variant="outline" onClick={() => navigate('/')}>Go Back Home</Button>
            <Button onClick={() => setPropertyRetryCount((count) => count + 1)}>Try Again</Button>
          </div>
        </div>
      </div>
    );
  }

  // Property not found
  if (!property) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-4">Property Not Found</h1>
          <Button onClick={() => navigate('/')}>Go Back Home</Button>
        </div>
      </div>
    );
  }

  const formatPrice = (price: number) => {
    if (price >= 10000000) {
      return `₹${(price / 10000000).toFixed(1)} Cr`;
    } else if (price >= 100000) {
      return `₹${(price / 100000).toFixed(1)} L`;
    }
    return `₹${price.toLocaleString('en-IN')}`;
  };

  const handlePrevImage = () => {
    galleryApi?.scrollPrev();
  };

  const handleNextImage = () => {
    galleryApi?.scrollNext();
  };

  const requestPremiumContactAccess = async (actionLabel: 'contact' | 'message' | 'directions' = 'contact') => {
    if (!user) {
      toast({
        title: 'Please login',
        description: 'You need to login to continue.',
        variant: 'destructive',
      });
      navigate('/auth');
      return false;
    }

    if ((userRole === 'agent' || userRole === 'broker') && actionLabel !== 'message') {
      toast({
        title: 'This action is unavailable',
        description: 'Broker and agent accounts can message property owners but cannot access contact details or directions.',
        variant: 'destructive',
      });
      return false;
    }

    if (PREMIUM_COMING_SOON || !isDatabaseProperty || !id) {
      return true;
    }

    try {
      const { data, error } = await (supabase as any).rpc('record_premium_contact', {
        _user_id: user.id,
        _property_id: id,
      });

      if (error) throw error;

      if (!data?.allowed) {
        setContactAccessBlocked(true);
        toast({
          title: 'Upgrade to Homingo Pro',
          description:
            `You've used your ${premiumLimits.freeContactLimit} free owner contacts. Upgrade to Pro for unlimited access.`,
          variant: 'destructive',
        });
        navigate('/homingo-premium');
        return false;
      }

      if (
        data.plan_id === 'free' &&
        typeof data.used === 'number' &&
        typeof data.limit === 'number' &&
        data.used >= data.limit
      ) {
        setContactAccessBlocked(true);
        toast({
          title: 'Free owner contacts used',
          description: 'Upgrade to Pro to unlock all owner numbers and premium features.',
        });
      }

      return true;
    } catch (error: any) {
      toast({
        title: 'Access check failed',
        description: error.message || 'Please try again.',
        variant: 'destructive',
      });
      return false;
    }
  };

  const handleViewContact = async () => {
    const allowed = await requestPremiumContactAccess('contact');
    if (!allowed) return;
    setShowContactModal(true);
  };

  const handleMessage = async () => {
    const allowed = await requestPremiumContactAccess('message');
    if (!allowed) return;

    setShowChatModal(true);
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !user || !propertyOwnerId) return;

    const messageContent = newMessage.trim();
    setNewMessage('');

    const tempId = `temp-${Date.now()}`;
    const tempMessage: ChatMessage = {
      id: tempId,
      content: messageContent,
      sender: 'me',
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      status: 'sent',
    };
    setChatMessages((prev) => [...prev, tempMessage]);

    const { data, error } = await supabase
      .from('messages')
      .insert({
        content: messageContent,
        sender_id: user.id,
        receiver_id: propertyOwnerId,
        property_id: id,
      })
      .select()
      .single();

    if (error) {
      console.error('Failed to send property message:', error);
      setNewMessage((current) => current || messageContent);
      toast({
        title: 'Failed to send message',
        description: error.message || 'Please try again.',
        variant: 'destructive',
      });
      setChatMessages((prev) => prev.filter((m) => m.id !== tempId));
    } else if (data) {
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === tempId
            ? { ...m, id: data.id, status: 'delivered' }
            : m
        )
      );
    }
  };

  const renderMessageStatus = (status: ChatMessage['status']) => {
    if (status === 'sent') return <Check className="w-3 h-3 text-primary-foreground/70" />;
    if (status === 'delivered') return <CheckCheck className="w-3 h-3 text-primary-foreground/70" />;
    if (status === 'read') return <CheckCheck className="w-3 h-3 text-primary-foreground" />;
    return null;
  };

  const getInitials = (name: string | null) => {
    if (!name) return 'O';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const handleCall = async () => {
    if (property?.contactPhone && owner.phone) {
      window.open(`tel:${owner.phone}`, '_self');
      return;
    }

    const allowed = await requestPremiumContactAccess('contact');
    if (!allowed) return;

    if (owner.phone) {
      window.open(`tel:${owner.phone}`, '_self');
    } else {
      setShowContactModal(true);
    }
  };

  const handleRequestOwnerPhone = async () => {
    if (!user || !propertyOwnerId || !id || propertyOwnerId === user.id) return;

    setIsRequestingOwnerPhone(true);
    try {
      const requestMessage = `Could you please share your phone number for "${property.title}"?`;
      const recentRequestCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: existingRequest, error: lookupError } = await supabase
        .from('messages')
        .select('id')
        .eq('sender_id', user.id)
        .eq('receiver_id', propertyOwnerId)
        .eq('property_id', id)
        .eq('content', requestMessage)
        .gte('created_at', recentRequestCutoff)
        .limit(1)
        .maybeSingle();
      if (lookupError) throw lookupError;

      if (existingRequest) {
        toast({
          title: 'Request already sent',
          description: 'You can follow up with the owner in messages.',
        });
      } else {
        const { error } = await supabase.from('messages').insert({
          sender_id: user.id,
          receiver_id: propertyOwnerId,
          property_id: id,
          content: requestMessage,
        });
        if (error) throw error;

        toast({
          title: 'Phone number requested',
          description: 'The owner was notified. You can continue the conversation in messages.',
        });
      }

      setShowContactModal(false);
      setShowChatModal(true);
    } catch (error) {
      console.error('Failed to request the property owner phone number:', error);
      toast({
        title: 'Could not send request',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsRequestingOwnerPhone(false);
    }
  };

  const handleNavigation = async () => {
    const allowed = await requestPremiumContactAccess('directions');
    if (!allowed) return;

    if (property.coordinates) {
      window.open(
        `https://www.google.com/maps/dir/?api=1&destination=${property.coordinates.lat},${property.coordinates.lng}`,
        '_blank'
      );
    } else {
      window.open(
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(property.location + ', ' + property.city)}`,
        '_blank'
      );
    }
  };

  const handleShare = async () => {
    try {
      await navigator.share({
        title: property.title,
        text: `Check out this property: ${property.title} at ${formatPrice(property.price)}`,
        url: window.location.href,
      });
    } catch {
      navigator.clipboard.writeText(window.location.href);
      toast({
        title: 'Link copied!',
        description: 'Property link has been copied to clipboard',
      });
    }
  };

  const handleScheduleVisit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast({
        title: 'Please log in',
        description: 'Sign in to send a visit request and receive updates.',
        variant: 'destructive',
      });
      navigate('/auth');
      return;
    }

    if (propertyOwnerId === user.id) {
      toast({
        title: 'You own this listing',
        description: 'Visit requests are only available to other users.',
        variant: 'destructive',
      });
      setShowScheduleModal(false);
      return;
    }

    if (!id || !propertyOwnerId) {
      toast({
        title: 'Visit request unavailable',
        description: 'This listing cannot receive visit requests right now.',
        variant: 'destructive',
      });
      return;
    }

    setIsSendingVisitRequest(true);
    try {
      const { data, error } = await supabase.rpc('create_property_visit_request', {
        _property_id: id,
        _requester_name: scheduleData.name,
        _requester_phone: scheduleData.phone,
        _visit_date: scheduleData.date,
        _visit_time: scheduleData.time,
        _message: scheduleData.message || null,
      });

      if (error) throw new Error(error.message);
      if (!data) throw new Error('The visit request could not be saved.');

      toast({
        title: property.type.toLowerCase().includes('roommate') ? 'Roommate request sent' : 'Visit request sent',
        description: 'The owner was notified. We will notify you when they respond.',
      });
      setShowScheduleModal(false);
      setScheduleData({ name: '', phone: '', date: '', time: '', message: '' });
    } catch (error) {
      console.error('Failed to send property visit request:', error);
      toast({
        title: 'Could not send request',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSendingVisitRequest(false);
    }
  };

  const handleToggleSaved = async () => {
    if (!user) {
      navigate('/auth');
      return;
    }

    try {
      await toggleSaved(property.id);
      toast({
        title: isSaved ? 'Removed from saved properties' : 'Property saved',
        description: !isSaved && storageMode === 'local-only'
          ? 'Saved on this device only until cloud sync is available.'
          : undefined,
      });
    } catch (error) {
      toast({
        title: 'Could not update saved properties',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card border-b border-border">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-14">
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Homingo home"
              className="flex items-center gap-2 text-foreground hover:text-primary transition-colors"
            >
              <img src={logo} alt="" className="h-9 w-9 rounded-lg object-cover" />
              <span className="text-lg font-bold">Homingo</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleSaved}
                disabled={isLoadingSaved || pendingIds.has(property?.id ?? '')}
                aria-label={isSaved ? 'Remove property from saved' : 'Save property'}
                className="w-10 h-10 rounded-full bg-muted flex items-center justify-center hover:bg-muted/80 transition-colors"
              >
                <Heart className={`w-5 h-5 ${isSaved ? 'fill-destructive text-destructive' : 'text-foreground'}`} />
              </button>
              <button
                onClick={handleShare}
                aria-label="Share property"
                className="w-10 h-10 rounded-full bg-muted flex items-center justify-center hover:bg-muted/80 transition-colors"
              >
                <Share2 className="w-5 h-5 text-foreground" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Images & Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Image Gallery */}
            <div className="relative rounded-xl overflow-hidden bg-muted aspect-[16/10]">
              {images.length > 0 ? (
                <Carousel opts={{ loop: images.length > 1 }} setApi={setGalleryApi} className="h-full w-full [&>div]:h-full">
                  <CarouselContent className="ml-0 h-full">
                    {images.map((image, index) => (
                      <CarouselItem key={`${image}-${index}`} className="h-full pl-0">
                        <img
                          src={image}
                          alt={property.title}
                          loading={index === 0 ? 'eager' : 'lazy'}
                          fetchPriority={index === 0 ? 'high' : 'auto'}
                          decoding="async"
                          draggable={false}
                          className={`h-full w-full select-none object-contain ${isGated && index > 0 ? 'blur-lg' : ''}`}
                        />
                      </CarouselItem>
                    ))}
                  </CarouselContent>
                </Carousel>
              ) : (
                <div role="img" aria-label="No property photos have been added" className="flex h-full flex-col items-center justify-center gap-3 bg-secondary text-primary/55">
                  <Home className="h-10 w-10" aria-hidden="true" />
                  <p className="text-sm font-medium text-muted-foreground">No photos have been added</p>
                </div>
              )}
              
              {/* Gated overlay on blurred images */}
              {isGated && currentImageIndex > 0 && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background/40 backdrop-blur-sm">
                  <Lock className="w-8 h-8 text-primary mb-2" />
                  <p className="font-semibold text-foreground text-sm">Upgrade to view all images</p>
                  <Button size="sm" onClick={() => navigate('/homingo-premium')} className="gap-1.5 mt-2">
                    <Crown className="w-4 h-4" /> Upgrade to Pro
                  </Button>
                </div>
              )}
              
              {/* Image Navigation */}
              {images.length > 1 && (
                <>
                  <button
                    onClick={handlePrevImage}
                    aria-label="Previous property photo"
                    className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-card/90 flex items-center justify-center hover:bg-card transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    onClick={handleNextImage}
                    aria-label="Next property photo"
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-card/90 flex items-center justify-center hover:bg-card transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              {/* Image Counter */}
              {images.length > 0 && (
                <div className="absolute bottom-4 left-4 px-3 py-1.5 rounded-md bg-foreground/80 text-background text-sm font-medium">
                  {currentImageIndex + 1} / {images.length}
                </div>
              )}

              {/* Video Button */}
              {property.videos?.length > 0 && (
                <button
                  onClick={() => setShowVideoModal(true)}
                  className="absolute bottom-4 right-4 flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors"
                >
                  <Play className="w-4 h-4" />
                  Watch Video
                </button>
              )}
            </div>

            {/* Thumbnail Strip */}
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-2">
                {images.map((img, index) => (
                  <button
                    key={img + index}
                    onClick={() => galleryApi?.scrollTo(index)}
                    aria-label={`View property photo ${index + 1}`}
                    aria-current={index === currentImageIndex}
                    className={`h-16 w-20 flex-shrink-0 overflow-hidden rounded-md border-2 bg-muted transition-colors ${
                      index === currentImageIndex ? 'border-primary' : 'border-transparent'
                    }`}
                  >
                    <img
                      src={img}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full object-contain ${isGated && index > 0 ? 'blur-md' : ''}`}
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Property Info */}
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-primary text-primary-foreground text-sm font-medium mb-2">
                    {property.propertyType?.toLowerCase() === 'roommate'
                      ? 'Need roommate'
                      : property.bhk ? `${property.bhk}BHK` : property.type}
                  </span>
                  <h1 className="text-2xl font-bold text-foreground">{property.title}</h1>
                  {property.propertyType?.toLowerCase() === 'roommate' && (
                    property.roommateLookingFor?.toLowerCase() === 'male' ? (
                      <span className="mt-2 inline-flex items-center gap-2 rounded-full bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground">
                        <Users className="h-4 w-4" />
                        Male roommate needed
                      </span>
                    ) : (
                      <p className="mt-2 flex items-center gap-2 text-sm font-medium text-primary">
                        <Users className="h-4 w-4" />
                        {getRoommateNeedLabel(property.roommateLookingFor)}
                      </p>
                    )
                  )}
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-primary">
                    {formatPrice(property.price)}
                    <span className="text-base font-normal text-muted-foreground">
                      {property.priceUnit === 'mo' ? '/month' : ''}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="w-5 h-5 text-primary" />
                {isGated ? (
                  <span className="relative">
                    <span>{property.location?.slice(0, 4)}</span>
                    <span className="blur-sm select-none">{property.location?.slice(4)}, {property.city}</span>
                    <Lock className="inline w-3.5 h-3.5 ml-1 text-primary" />
                  </span>
                ) : (
                  <span>{property.location}, {formatCityName(property.city)}</span>
                )}
              </div>

              {/* Features */}
              <div className="flex flex-wrap items-center gap-3 border-y border-border py-3 sm:gap-6 sm:py-4">
                {property.bedrooms > 0 && (
                  <div className="flex items-center gap-2">
                    <Bed className="h-4 w-4 text-muted-foreground sm:h-5 sm:w-5" />
                    <span className="text-sm font-medium">{property.bedrooms} Bedrooms</span>
                  </div>
                )}
                {property.bathrooms > 0 && (
                  <div className="flex items-center gap-2">
                    <Bath className="h-4 w-4 text-muted-foreground sm:h-5 sm:w-5" />
                    <span className="text-sm font-medium">{property.bathrooms} Bathrooms</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Square className="h-4 w-4 text-muted-foreground sm:h-5 sm:w-5" />
                  <span className="text-sm font-medium">{property.sqft} sqft</span>
                </div>
                {property.viewsCount !== undefined && (
                  <div className="flex items-center gap-2">
                    <Eye className="h-4 w-4 text-muted-foreground sm:h-5 sm:w-5" />
                    <span className="text-sm font-medium">{property.viewsCount.toLocaleString()} views</span>
                  </div>
                )}
              </div>
            </div>

            {/* Description */}
            <div className="space-y-3 relative">
              <h2 className="text-lg font-semibold text-foreground">Description</h2>
              {description ? (() => {
                const desc = description;
                if (isGated) {
                  const halfLen = Math.floor(desc.length / 2);
                  return (
                    <div className="relative">
                      <p className="text-muted-foreground leading-relaxed">
                        {desc.slice(0, halfLen)}
                        <span className="blur-sm select-none">{desc.slice(halfLen)}</span>
                      </p>
                      <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-background to-transparent flex items-end justify-center pb-2">
                        <Button size="sm" variant="outline" onClick={() => navigate('/homingo-premium')} className="gap-1.5">
                          <Crown className="w-4 h-4" /> Upgrade to read full description
                        </Button>
                      </div>
                    </div>
                  );
                }
                return (
                  <>
                    <p className={`text-sm leading-relaxed text-muted-foreground sm:text-base ${isDescriptionExpanded ? '' : 'max-h-[4.5rem] overflow-hidden sm:max-h-none sm:overflow-visible'}`}>
                      {desc}
                    </p>
                    {desc.length > 180 && (
                      <button
                        type="button"
                        className="text-sm font-medium text-primary sm:hidden"
                        onClick={() => setIsDescriptionExpanded((expanded) => !expanded)}
                      >
                        {isDescriptionExpanded ? 'Show less' : 'Read more'}
                      </button>
                    )}
                  </>
                );
              })() : (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  No description has been added for this property.
                </p>
              )}
            </div>

            {/* Property Amenities */}
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-foreground">Amenities</h2>
              <p className="text-sm text-muted-foreground">
                Amenities have not been provided for this property.
              </p>
            </div>

            {/* AI-Powered Nearby Amenities */}
            <div className="space-y-3 relative">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Explore Neighborhood</h2>
                <p className="mt-1 text-sm text-muted-foreground">Local places and essentials near this property.</p>
              </div>
              <NearbyAmenities />
            </div>

          </div>

          {/* Right Column - Contact & Actions */}
          <div className="space-y-6">
            {/* Owner Actions - Show if user is the property owner */}
            {user && propertyOwnerId === user.id && (
              <div className="bg-gradient-to-r from-amber-500/10 to-yellow-500/10 border border-amber-500/30 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Crown className="w-5 h-5 text-amber-600" />
                    <span className="font-medium text-amber-700 dark:text-amber-400">Your Property</span>
                  </div>
                  <PropertyOwnerActions
                    propertyId={id || ''}
                    currentImages={images}
                    onImagesUpdated={(newImages) => {
                      if (dbProperty) {
                        setDbProperty({ ...dbProperty, images: newImages });
                      }
                    }}
                  />
                </div>
              </div>
            )}

            {/* Owner Card */}
            <div className="bg-card rounded-xl border border-border p-6 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="w-7 h-7 text-primary" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-foreground">{owner.name}</h3>
                    {owner.verified && (
                      <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
                        Verified
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">Property Owner</p>
                </div>
              </div>

              {property?.contactPhone && (
                <div className="rounded-lg border border-border bg-muted/50 p-3">
                  <p className="text-xs text-muted-foreground">Public contact number</p>
                  <a href={`tel:${owner.phone}`} className="mt-1 inline-flex items-center gap-2 font-semibold text-primary hover:underline">
                    <Phone className="h-4 w-4" />
                    {owner.phone}
                  </a>
                </div>
              )}

              {!PREMIUM_COMING_SOON && (!user || propertyOwnerId !== user.id) && !isPro && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
                  Free plan includes {premiumLimits.freeContactLimit} owner contacts. Upgrade to Pro for unlimited access.
                </div>
              )}

              {/* All contact & action buttons — blurred when free limit reached */}
              {(!user || propertyOwnerId !== user.id) && (
                <div className="relative space-y-3">
                  {!PREMIUM_COMING_SOON && contactAccessBlocked && !isPro && (
                    <div className="absolute inset-0 z-10 backdrop-blur-md bg-background/60 rounded-xl flex flex-col items-center justify-center p-6 gap-3">
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                        <Lock className="w-6 h-6 text-primary" />
                      </div>
                      <p className="font-semibold text-foreground text-base">Free Limit Reached</p>
                      <p className="text-xs text-muted-foreground text-center">Upgrade to Homingo Pro for unlimited contacts, messages, directions & more</p>
                      <Button size="sm" onClick={() => navigate('/homingo-premium')} className="gap-1.5 mt-1">
                        <Crown className="w-4 h-4" />
                        Upgrade to Pro
                      </Button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <Button onClick={handleCall} variant="outline" className="gap-2">
                      <Phone className="w-4 h-4" />
                      Call
                    </Button>
                    <Button onClick={handleMessage} className="gap-2">
                      <MessageCircle className="w-4 h-4" />
                      Message
                    </Button>
                  </div>

                  {/* Bargain Request */}
                  {propertyOwnerId && (
                    <BargainRequest
                      propertyId={id || ''}
                      ownerId={propertyOwnerId}
                      originalPrice={property.price}
                      propertyTitle={property.title}
                    />
                  )}

                  {!property?.contactPhone && (
                    <button
                      onClick={handleViewContact}
                      className="w-full py-3 rounded-lg border border-border text-center font-medium hover:bg-muted transition-colors"
                    >
                      View Contact Number
                    </button>
                  )}

                  <Button
                    onClick={() => setShowScheduleModal(true)}
                    className="w-full gap-2 h-12"
                  >
                    <Calendar className="w-5 h-5" />
                    Schedule Visit
                  </Button>

                  <Button
                    onClick={handleNavigation}
                    variant="outline"
                    className="w-full gap-2 h-12"
                  >
                    <Navigation className="w-5 h-5" />
                    Get Directions
                  </Button>
                </div>
              )}
            </div>

            <section className="space-y-3" aria-labelledby="property-map-heading">
              <div>
                <h2 id="property-map-heading" className="text-lg font-semibold text-foreground">Property location</h2>
                <p className="mt-1 text-sm text-muted-foreground">View this listing's location and map pin.</p>
              </div>
              {property.coordinates ? (
                <div className="h-72 overflow-hidden rounded-xl border border-border">
                  <OpenStreetMapCanvas
                    properties={[property]}
                    selectedPropertyId={property.id}
                    initialCenter={property.coordinates}
                    initialZoom={15}
                    fitProperties={false}
                    className="h-full min-h-0"
                  />
                </div>
              ) : (
                <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                  This listing has no map coordinates, so a precise property pin is unavailable.
                </p>
              )}
            </section>

            {/* Action Buttons for owner viewing own property */}
            {user && propertyOwnerId === user.id && (
            <div className="space-y-3">
              <p className="rounded-lg border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
                You own this listing. Visit requests are available to other users.
              </p>

              <Button
                onClick={handleNavigation}
                variant="outline"
                className="w-full gap-2 h-12"
              >
                <Navigation className="w-5 h-5" />
                Get Directions
              </Button>
            </div>
            )}

            {/* Quick Info */}
            <div className={`bg-muted rounded-xl p-4 space-y-3 relative ${isGated ? 'overflow-hidden' : ''}`}>
              <h3 className="font-semibold text-foreground">Quick Info</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Property Type</span>
                  <span className="font-medium">{property.type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Furnishing</span>
                  <span className={`font-medium ${isGated ? 'blur-sm select-none' : ''}`}>Semi-Furnished</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Available From</span>
                  <span className={`font-medium ${isGated ? 'blur-sm select-none' : ''}`}>Immediate</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Posted On</span>
                  <span className="font-medium">Dec 20, 2025</span>
                </div>
              </div>
              {isGated && (
                <div className="absolute bottom-0 left-0 right-0 h-10 bg-gradient-to-t from-muted to-transparent flex items-end justify-center pb-1">
                  <span className="text-xs text-primary flex items-center gap-1"><Lock className="w-3 h-3" /> Upgrade for full details</span>
                </div>
              )}
            </div>
          </div>
        </div>
        {/* Owner Profile & Reviews/Comments/Report Section */}
        <div className="mt-8">
          <PropertyReviewSection
            propertyId={id || ''}
            ownerName={ownerProfile?.name || 'Property Owner'}
            ownerAvatar={ownerProfile?.avatar_url}
            ownerVerified={owner.verified}
            postedDate={property.postedDate}
          />
        </div>
      </main>

      {/* Schedule Visit Modal */}
      <Dialog open={showScheduleModal} onOpenChange={setShowScheduleModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule a Visit</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleScheduleVisit} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="name">Your Name</Label>
              <Input
                id="name"
                placeholder="Enter your name"
                value={scheduleData.name}
                onChange={(e) => setScheduleData({ ...scheduleData, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                type="tel"
                placeholder="+91 98765 43210"
                value={scheduleData.phone}
                onChange={(e) => setScheduleData({ ...scheduleData, phone: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date">Preferred Date</Label>
                <Input
                  id="date"
                  type="date"
                  min={new Date().toISOString().split('T')[0]}
                  value={scheduleData.date}
                  onChange={(e) => setScheduleData({ ...scheduleData, date: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="time">Preferred Time</Label>
                <Input
                  id="time"
                  type="time"
                  value={scheduleData.time}
                  onChange={(e) => setScheduleData({ ...scheduleData, time: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="message">Message (Optional)</Label>
              <Textarea
                id="message"
                placeholder="Any specific requirements..."
                value={scheduleData.message}
                onChange={(e) => setScheduleData({ ...scheduleData, message: e.target.value })}
                className="resize-none"
              />
            </div>
            <Button type="submit" className="w-full" disabled={isSendingVisitRequest}>
              {isSendingVisitRequest ? 'Sending request...' : 'Request Visit'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Contact Number Modal */}
      <Dialog open={showContactModal} onOpenChange={setShowContactModal}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Contact Details</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {owner.phone ? (
              <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
                <Phone className="w-6 h-6 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">Phone Number</p>
                  <p className="font-semibold text-lg">{owner.phone}</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
                <MessageCircle className="w-6 h-6 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">Contact</p>
                  <p className="font-semibold text-sm">No phone number is listed. You can request it from the owner.</p>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              {owner.phone && (
                <Button onClick={handleCall} variant="outline" className="gap-2">
                  <Phone className="w-4 h-4" />
                  Call Now
                </Button>
              )}
              {!owner.phone && (
                <Button
                  onClick={handleRequestOwnerPhone}
                  disabled={isRequestingOwnerPhone}
                  className="gap-2 col-span-2"
                >
                  <Phone className="w-4 h-4" />
                  {isRequestingOwnerPhone ? 'Sending request...' : 'Request phone number'}
                </Button>
              )}
              <Button onClick={handleMessage} className={`gap-2 ${!owner.phone ? 'col-span-2' : ''}`}>
                <MessageCircle className="w-4 h-4" />
                Message
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Video Modal */}
      <Dialog open={showVideoModal} onOpenChange={setShowVideoModal}>
        <DialogContent className="max-w-xl p-4 sm:p-5">
          <DialogHeader>
            <DialogTitle>Property video</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-[55vh] overflow-y-auto">
            {property?.videos?.map((videoUrl: string, index: number) => (
              <video
                key={`${videoUrl}-${index}`}
                src={videoUrl}
                controls
                playsInline
                preload="metadata"
                className="w-full max-h-[50vh] rounded-lg bg-black object-contain"
              />
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Property conversation */}
      <Dialog open={showChatModal} onOpenChange={setShowChatModal}>
        <DialogContent className="max-w-md h-[600px] flex flex-col p-0 overflow-hidden">
          <div className="flex items-center gap-3 p-4 bg-card text-foreground border-b border-border">
            <button
              onClick={() => setShowChatModal(false)}
              className="p-1 hover:bg-muted rounded-full transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <Avatar className="w-10 h-10 border border-border">
              <AvatarImage src={ownerProfile?.avatar_url || ''} />
              <AvatarFallback className="bg-primary/10 text-primary">
                {getInitials(owner.name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold truncate">{owner.name}</h3>
              <p className="text-xs text-muted-foreground">
                {property.title}
              </p>
            </div>
          </div>

          <ScrollArea className="flex-1 p-4 bg-muted/30" ref={scrollAreaRef}>
            {isLoadingMessages ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-muted-foreground">Loading messages...</p>
              </div>
            ) : chatMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <MessageCircle className="w-8 h-8 text-primary" />
                </div>
                <p className="font-medium text-foreground">No messages yet</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Start the conversation about this property
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {chatMessages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.sender === 'me' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2 shadow-sm ${
                        message.sender === 'me'
                          ? 'bg-primary text-primary-foreground rounded-br-sm'
                          : 'bg-card text-foreground border border-border rounded-bl-sm'
                      }`}
                    >
                      <p className="text-sm break-words">{message.content}</p>
                      <div className="flex items-center justify-end gap-1 mt-1">
                        <span className={`text-[10px] ${message.sender === 'me' ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                          {message.time}
                        </span>
                        {message.sender === 'me' && renderMessageStatus(message.status)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>

          <div className="p-3 bg-card border-t border-border">
            <div className="flex items-center gap-2">
              <Input
                placeholder="Write a message..."
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                aria-label="Message the property owner"
                className="flex-1"
              />
              <Button
                onClick={handleSendMessage}
                size="icon"
                aria-label="Send message"
                className="rounded-lg"
                disabled={!newMessage.trim()}
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PropertyDetails;
