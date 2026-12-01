import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  Crown,
  Home,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Reply,
  RefreshCw,
  Search,
  Send,
  Smile,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MobileNav from '@/components/MobileNav';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { usePremiumAccess } from '@/hooks/usePremiumAccess';
import { usePremiumLimits } from '@/hooks/usePremiumLimits';
import { PREMIUM_COMING_SOON } from '@/data/premiumPlans';

type Message = {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  property_id: string | null;
  visit_request_id: string | null;
  bargain_request_id: string | null;
  reply_to_id: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_mime_type: string | null;
  edited_at: string | null;
  deleted_at: string | null;
  is_read: boolean;
  created_at: string;
};

type MessageReaction = {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
};

type ChatPresence = {
  user_id: string;
  is_typing: boolean;
};

type PropertyVisitRequest = {
  id: string;
  property_id: string;
  owner_id: string;
  requester_id: string;
  request_kind: 'visit' | 'roommate';
  requester_name: string;
  requester_phone: string;
  visit_date: string;
  visit_time: string;
  message: string | null;
  status: 'pending' | 'approved' | 'declined';
};

type Profile = {
  user_id: string;
  name: string | null;
  avatar_url: string | null;
};

type Conversation = {
  partnerId: string;
  partnerName: string;
  partnerAvatar: string | null;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  propertyId: string | null;
};

type PropertyContext = {
  id: string;
  title: string;
  area: string;
  city: string;
  rent: number;
  image: string | null;
};

const LOCAL_HIDDEN_KEY_PREFIX = 'homingo:hidden-conversations:';
const MESSAGE_EMOJIS = ['😀', '😂', '🥰', '👍', '❤️', '🙏', '🏠', '✨'];
const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
const isChatEnhancementSchemaMissing = (error: { code?: string; message?: string }) => {
  const message = error.message || '';
  if (['PGRST204', '42P01', '42703'].includes(error.code || '')) return true;
  return ['PGRST205', 'PGRST202'].includes(error.code || '')
    && /message_reactions|edit_own_message|delete_own_message/i.test(message);
};
const ALLOWED_ATTACHMENT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
]);

const readLocalHiddenConversations = (userId: string) => {
  const savedValue = window.localStorage.getItem(`${LOCAL_HIDDEN_KEY_PREFIX}${userId}`);
  if (!savedValue) return new Map<string, string>();

  const parsedValue: unknown = JSON.parse(savedValue);
  if (typeof parsedValue !== 'object' || parsedValue === null || Array.isArray(parsedValue)) {
    throw new Error('Locally hidden conversations could not be read.');
  }

  const hiddenAtByPartner = new Map<string, string>();
  for (const [partnerId, hiddenAt] of Object.entries(parsedValue)) {
    if (typeof hiddenAt !== 'string') throw new Error('Locally hidden conversations could not be read.');
    hiddenAtByPartner.set(partnerId, hiddenAt);
  }
  return hiddenAtByPartner;
};

const writeLocalHiddenConversations = (userId: string, hiddenAtByPartner: Map<string, string>) => {
  window.localStorage.setItem(
    `${LOCAL_HIDDEN_KEY_PREFIX}${userId}`,
    JSON.stringify(Object.fromEntries(hiddenAtByPartner))
  );
};

const isHiddenConversationsSchemaMissing = (error: { code?: string; message?: string }) => {
  const message = error.message || '';
  return error.code === 'PGRST205'
    || (error.code === 'PGRST202' && message.includes('hide_conversations'))
    || (
      message.includes("Could not find the table 'public.hidden_conversations'")
      && message.includes('schema cache')
    )
    || (
      message.includes('Could not find the function public.hide_conversations')
      && message.includes('schema cache')
    );
};

const getErrorMessage = (error: unknown) =>
  typeof error === 'object' && error !== null && 'message' in error &&
  typeof error.message === 'string'
    ? error.message
    : 'Please try again.';

const Messages = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const { hasPremium } = usePremiumAccess();
  const { limits } = usePremiumLimits();
  const [sentCount, setSentCount] = useState(0);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(() =>
    searchParams.get('conversation')
  );
  const [propertiesById, setPropertiesById] = useState<Map<string, PropertyContext>>(new Map());
  const propertiesByIdRef = useRef(propertiesById);
  const [conversationQuery, setConversationQuery] = useState('');
  const [conversationFilter, setConversationFilter] = useState<'all' | 'unread'>('all');
  const [messages, setMessages] = useState<Message[]>([]);
  const [visitRequests, setVisitRequests] = useState<Record<string, PropertyVisitRequest>>({});
  const [respondingToVisitRequest, setRespondingToVisitRequest] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [messageSearch, setMessageSearch] = useState('');
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentUrls, setAttachmentUrls] = useState<Map<string, string>>(new Map());
  const [messageReactions, setMessageReactions] = useState<Map<string, MessageReaction[]>>(new Map());
  const [enhancedMessagingAvailable, setEnhancedMessagingAvailable] = useState(true);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [openMessageActions, setOpenMessageActions] = useState<string | null>(null);
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [conversationLoadError, setConversationLoadError] = useState<string | null>(null);
  const [conversationReloadToken, setConversationReloadToken] = useState(0);
  const [isMessagesLoading, setIsMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [messagesReloadToken, setMessagesReloadToken] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [profiles, setProfiles] = useState<Map<string, Profile>>(new Map());
  const [hiddenAtByPartner, setHiddenAtByPartner] = useState<Map<string, string>>(new Map());
  const [localOnlyConversationHides, setLocalOnlyConversationHides] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedConversationIds, setSelectedConversationIds] = useState<Set<string>>(new Set());
  const [isDeletingConversations, setIsDeletingConversations] = useState(false);
  const [swipedConversationId, setSwipedConversationId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const touchStartX = useRef<number | null>(null);
  const presenceChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    propertiesByIdRef.current = propertiesById;
  }, [propertiesById]);

  useEffect(() => {
    if (!enhancedMessagingAvailable) {
      setReplyTo(null);
      setAttachmentFile(null);
      setMessageReactions(new Map());
    }
  }, [enhancedMessagingAvailable]);

  const loadMessageAttachments = useCallback(async (rows: Message[]) => {
    const attachments = rows.filter((message) => message.attachment_path);
    if (attachments.length === 0) return;

    const signedUrls = await Promise.all(attachments.map(async (message) => {
      const { data, error } = await supabase.storage
        .from('message-attachments')
        .createSignedUrl(message.attachment_path!, 60 * 60);
      if (error) {
        console.error('Could not create a signed message attachment URL:', error);
        return null;
      }
      return [message.id, data.signedUrl] as const;
    }));

    const validUrls = signedUrls.filter(
      (entry): entry is readonly [string, string] => entry !== null
    );
    if (validUrls.length !== attachments.length) {
      toast({
        title: 'Some attachments could not be loaded',
        description: 'Try reopening this conversation to refresh its files.',
        variant: 'destructive',
      });
    }
    setAttachmentUrls((previous) => new Map([...previous, ...validUrls]));
  }, [toast]);

  const loadMessageReactions = useCallback(async (messageIds: string[]) => {
    if (messageIds.length === 0) {
      setMessageReactions(new Map());
      return;
    }

    const { data, error } = await supabase
      .from('message_reactions')
      .select('*')
      .in('message_id', messageIds);
    if (error) throw error;

    const grouped = new Map<string, MessageReaction[]>();
    (data || []).forEach((reaction) => {
      grouped.set(reaction.message_id, [
        ...(grouped.get(reaction.message_id) || []),
        reaction,
      ]);
    });
    setMessageReactions(grouped);
  }, []);

  const loadVisitRequests = useCallback(async (requestIds: string[]) => {
    if (requestIds.length === 0) return;
    const { data, error } = await supabase
      .from('property_visit_requests')
      .select('*')
      .in('id', requestIds);
    if (error) throw error;
    setVisitRequests((previous) => ({
      ...previous,
      ...(data || []).reduce<Record<string, PropertyVisitRequest>>((requests, request) => {
        requests[request.id] = request;
        return requests;
      }, {}),
    }));
  }, []);

  const handleTabChange = (tab: string) => {
    if (tab === 'home') navigate('/');
    else if (tab === 'messaging') navigate('/messages');
    else if (tab === 'notifications') navigate('/notifications');
    else if (tab === 'saved') navigate('/saved');
  };

  useEffect(() => {
    setSelectedConversation(searchParams.get('conversation'));
  }, [searchParams]);

  const openConversation = (partnerId: string) => {
    setSelectedConversation(partnerId);
    setSearchParams({ conversation: partnerId }, { replace: true });
  };

  const closeConversation = () => {
    setSelectedConversation(null);
    setSearchParams({}, { replace: true });
  };

  useEffect(() => {
    setReplyTo(null);
    setAttachmentFile(null);
    setMessageSearch('');
    setMessageSearchOpen(false);
    setEmojiPickerOpen(false);
    setAttachmentUrls(new Map());
    setMessageReactions(new Map());
    setPartnerOnline(false);
    setPartnerTyping(false);
  }, [selectedConversation]);

  useEffect(() => {
    if (!user || !selectedConversation) return;

    const [firstUserId, secondUserId] = [user.id, selectedConversation].sort();
    const channel = supabase.channel(`chat:${firstUserId}:${secondUserId}`, {
      config: {
        private: true,
        presence: { key: user.id },
      },
    });
    presenceChannelRef.current = channel;

    channel
      .on('presence', { event: 'sync' }, () => {
        const states = Object.values(channel.presenceState<ChatPresence>()).flat();
        const otherParticipants = states.filter((state) => state.user_id !== user.id);
        setPartnerOnline(otherParticipants.length > 0);
        setPartnerTyping(otherParticipants.some((state) => state.is_typing));
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void channel.track({ user_id: user.id, is_typing: false });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Could not subscribe to private chat presence:', status);
          setPartnerOnline(false);
          setPartnerTyping(false);
        }
      });

    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
      presenceChannelRef.current = null;
      setPartnerOnline(false);
      setPartnerTyping(false);
      void supabase.removeChannel(channel);
    };
  }, [user, selectedConversation]);

  const handleTypingChange = (value: string) => {
    setNewMessage(value);
    const channel = presenceChannelRef.current;
    if (!user || !channel) return;

    void channel.track({ user_id: user.id, is_typing: value.trim().length > 0 });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (value.trim()) {
      typingTimeoutRef.current = setTimeout(() => {
        void channel.track({ user_id: user.id, is_typing: false });
      }, 1800);
    }
  };

  const getInitials = (name: string | null) => {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  // Fetch conversations
  useEffect(() => {
    if (!user) return;

    const fetchConversations = async () => {
      setIsLoading(true);
      setConversationLoadError(null);
      try {
        const { data, error } = await supabase
          .from('messages')
          .select('*')
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .order('created_at', { ascending: false });

        if (error) throw error;

        const localHiddenAt = readLocalHiddenConversations(user.id);
        const { data: hiddenData, error: hiddenError } = await supabase
          .from('hidden_conversations')
          .select('partner_id, hidden_at')
          .eq('user_id', user.id);
        if (hiddenError && !isHiddenConversationsSchemaMissing(hiddenError)) {
          throw hiddenError;
        }

        const hiddenAt = new Map(localHiddenAt);
        (hiddenData || []).forEach((hiddenConversation) => {
          const localTimestamp = hiddenAt.get(hiddenConversation.partner_id);
          if (!localTimestamp || Date.parse(hiddenConversation.hidden_at) > Date.parse(localTimestamp)) {
            hiddenAt.set(hiddenConversation.partner_id, hiddenConversation.hidden_at);
          }
        });
        setHiddenAtByPartner(hiddenAt);
        setLocalOnlyConversationHides(localHiddenAt.size > 0);

        const visibleMessages = (data || []).filter((message) => {
          const partnerId = message.sender_id === user.id ? message.receiver_id : message.sender_id;
          const hiddenAtTime = hiddenAt.get(partnerId);
          return !hiddenAtTime || Date.parse(message.created_at) > Date.parse(hiddenAtTime);
        });

        // Get unique partner IDs
        const partnerIds = new Set<string>();
        visibleMessages.forEach((msg) => {
          const partnerId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id;
          partnerIds.add(partnerId);
        });

        // Fetch profiles for all partners
        const profileMap = new Map<string, Profile>();
        if (partnerIds.size > 0) {
          const { data: profilesData, error: profilesError } = await supabase
            .from('profiles')
            .select('user_id, name, avatar_url')
            .in('user_id', Array.from(partnerIds));
          if (profilesError) {
            console.error('Error fetching conversation profiles:', profilesError);
            toast({
              title: 'Some contact details are unavailable',
              description: profilesError.message,
              variant: 'destructive',
            });
          }

          profilesData?.forEach((p) => {
            profileMap.set(p.user_id, p);
          });
          setProfiles(profileMap);
        }

        const propertyIds = [...new Set(visibleMessages
          .map((message) => message.property_id)
          .filter((propertyId): propertyId is string => Boolean(propertyId)))];
        const propertyMap = new Map<string, PropertyContext>();
        if (propertyIds.length > 0) {
          const { data: propertyData, error: propertyError } = await supabase
            .from('properties')
            .select('id, title, area, city, rent, images')
            .in('id', propertyIds);
          if (propertyError) {
            console.error('Error fetching conversation property details:', propertyError);
            toast({
              title: 'Property details could not be loaded',
              description: propertyError.message,
              variant: 'destructive',
            });
          }

          (propertyData || []).forEach((property) => {
            propertyMap.set(property.id, {
              id: property.id,
              title: property.title,
              area: property.area,
              city: property.city,
              rent: Number(property.rent),
              image: property.images?.[0] || null,
            });
          });
        }
        setPropertiesById(propertyMap);

        // Group messages by conversation partner
        const convMap = new Map<string, Conversation>();
        visibleMessages.forEach((msg) => {
          const partnerId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id;
          if (!convMap.has(partnerId)) {
            const profile = profileMap.get(partnerId);
            convMap.set(partnerId, {
              partnerId,
              partnerName: profile?.name || `User ${partnerId.slice(0, 8)}`,
              partnerAvatar: profile?.avatar_url || null,
              lastMessage: msg.content,
              lastMessageTime: msg.created_at,
              unreadCount: msg.receiver_id === user.id && !msg.is_read ? 1 : 0,
              propertyId: msg.property_id,
            });
          } else if (msg.receiver_id === user.id && !msg.is_read) {
            const conv = convMap.get(partnerId)!;
            conv.unreadCount++;
          }
          const conversation = convMap.get(partnerId);
          if (conversation && !conversation.propertyId && msg.property_id) {
            conversation.propertyId = msg.property_id;
          }
        });

        setConversations(Array.from(convMap.values()));
      } catch (error) {
        console.error('Error fetching conversations:', error);
        const message = getErrorMessage(error);
        setConversations([]);
        setConversationLoadError(message);
        toast({
          title: 'Could not load conversations',
          description: message,
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchConversations();
  }, [user, toast, conversationReloadToken]);

  // Fetch messages for selected conversation
  useEffect(() => {
    if (!user || !selectedConversation) return;

    let active = true;
    setIsMessagesLoading(true);
    setMessagesError(null);
    setMessages([]);
    const fetchMessages = async () => {
      try {
        const { data, error } = await supabase
          .from('messages')
          .select('*')
          .or(`and(sender_id.eq.${user.id},receiver_id.eq.${selectedConversation}),and(sender_id.eq.${selectedConversation},receiver_id.eq.${user.id})`)
          .order('created_at', { ascending: true });
        if (error) throw error;

        const hiddenAtTime = hiddenAtByPartner.get(selectedConversation);
        const visibleMessages = (data || []).filter((message) =>
          !hiddenAtTime || Date.parse(message.created_at) > Date.parse(hiddenAtTime)
        );
        if (!active) return;
        setMessages(visibleMessages);
        void loadMessageAttachments(visibleMessages);
        try {
          await loadMessageReactions(visibleMessages.map((message) => message.id));
        } catch (reactionError) {
          if (reactionError && typeof reactionError === 'object' && 'code' in reactionError
            && isChatEnhancementSchemaMissing(reactionError as { code?: string; message?: string })) {
            setEnhancedMessagingAvailable(false);
          } else {
            console.error('Could not load message reactions:', reactionError);
            toast({
              title: 'Reactions could not be loaded',
              description: 'Messages are still available; try reopening the conversation.',
              variant: 'destructive',
            });
          }
        }
        const requestIds = [...new Set(visibleMessages
          .map((message) => message.visit_request_id)
          .filter((requestId): requestId is string => Boolean(requestId)))];
        try {
          await loadVisitRequests(requestIds);
        } catch (requestError) {
          console.error('Error fetching visit requests:', requestError);
        }

        const { error: readError } = await supabase
          .from('messages')
          .update({ is_read: true })
          .eq('sender_id', selectedConversation)
          .eq('receiver_id', user.id)
          .eq('is_read', false);
        if (readError) {
          console.error('Could not mark incoming messages as read:', readError);
          toast({
            title: 'Could not update read status',
            description: readError.message,
            variant: 'destructive',
          });
        } else if (active) {
          setConversations(previous => previous.map(conversation =>
            conversation.partnerId === selectedConversation
              ? { ...conversation, unreadCount: 0 }
              : conversation
          ));
        }
      } catch (error) {
        console.error('Error fetching messages:', error);
        if (active) {
          setMessagesError(error instanceof Error ? error.message : 'Please try again.');
          toast({
            title: 'Could not load messages',
            description: error instanceof Error ? error.message : 'Please try again.',
            variant: 'destructive',
          });
        }
      } finally {
        if (active) setIsMessagesLoading(false);
      }
    };

    void fetchMessages();
    return () => { active = false; };
  }, [
    user,
    selectedConversation,
    hiddenAtByPartner,
    loadVisitRequests,
    loadMessageAttachments,
    loadMessageReactions,
    toast,
    messagesReloadToken,
  ]);

  // Real-time subscription
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('messages-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const newMsg = payload.new as Message;
          const partnerId = newMsg.sender_id === user.id ? newMsg.receiver_id : newMsg.sender_id;
          const hiddenAtTime = hiddenAtByPartner.get(partnerId);
          if (hiddenAtTime && Date.parse(newMsg.created_at) <= Date.parse(hiddenAtTime)) return;

          setConversations((previous) => {
            const existing = previous.find((conversation) => conversation.partnerId === partnerId);
            const unreadCount = newMsg.receiver_id === user.id && selectedConversation !== partnerId
              ? (existing?.unreadCount || 0) + 1
              : existing?.unreadCount || 0;
            const updatedConversation: Conversation = {
              partnerId,
              partnerName: existing?.partnerName || profiles.get(partnerId)?.name || `User ${partnerId.slice(0, 8)}`,
              partnerAvatar: existing?.partnerAvatar || profiles.get(partnerId)?.avatar_url || null,
              lastMessage: newMsg.content
                || (newMsg.attachment_mime_type?.startsWith('image/')
                  ? 'Photo'
                  : newMsg.attachment_name
                    ? `File: ${newMsg.attachment_name}`
                    : ''),
              lastMessageTime: newMsg.created_at,
              unreadCount: selectedConversation === partnerId ? 0 : unreadCount,
              propertyId: newMsg.property_id || existing?.propertyId || null,
            };
            return [updatedConversation, ...previous.filter((conversation) => conversation.partnerId !== partnerId)];
          });
          
          // Only add if it's part of current conversation
          if (
            selectedConversation &&
            ((newMsg.sender_id === user.id && newMsg.receiver_id === selectedConversation) ||
             (newMsg.sender_id === selectedConversation && newMsg.receiver_id === user.id))
          ) {
            setMessages((prev) => prev.some(message => message.id === newMsg.id) ? prev : [...prev, newMsg]);
            if (newMsg.attachment_path) void loadMessageAttachments([newMsg]);
            if (newMsg.receiver_id === user.id && newMsg.sender_id === selectedConversation) {
              void supabase
                .from('messages')
                .update({ is_read: true })
                .eq('id', newMsg.id)
                .eq('receiver_id', user.id)
                .then(({ error }) => {
                  if (error) {
                    console.error('Could not mark incoming message as read:', error);
                    toast({
                      title: 'Could not update read status',
                      description: error.message,
                      variant: 'destructive',
                    });
                    return;
                  }
                  setMessages(previous => previous.map(message =>
                    message.id === newMsg.id ? { ...message, is_read: true } : message
                  ));
                });
            }
          }

          if (newMsg.property_id && !propertiesByIdRef.current.has(newMsg.property_id)) {
            void supabase
              .from('properties')
              .select('id, title, area, city, rent, images')
              .eq('id', newMsg.property_id)
              .maybeSingle()
              .then(({ data: property, error }) => {
                if (error) {
                  console.error('Could not load message property context:', error);
                  return;
                }
                if (property) {
                  setPropertiesById(previous => new Map(previous).set(property.id, {
                    id: property.id,
                    title: property.title,
                    area: property.area,
                    city: property.city,
                    rent: Number(property.rent),
                    image: property.images?.[0] || null,
                  }));
                }
              });
          }

          if (newMsg.visit_request_id) {
            void loadVisitRequests([newMsg.visit_request_id]).catch((error) => {
              console.error('Error fetching visit request:', error);
            });
          }

          // Show toast for new messages from others
          if (newMsg.receiver_id === user.id && newMsg.sender_id !== selectedConversation) {
            toast({
              title: 'New message',
              description: newMsg.content.slice(0, 50) + (newMsg.content.length > 50 ? '...' : ''),
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const updatedMessage = payload.new as Message;
          if (
            !selectedConversation ||
            !(
              (updatedMessage.sender_id === user.id && updatedMessage.receiver_id === selectedConversation) ||
              (updatedMessage.sender_id === selectedConversation && updatedMessage.receiver_id === user.id)
            )
          ) return;
          setMessages(previous => previous.map(message =>
            message.id === updatedMessage.id ? updatedMessage : message
          ));
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'message_reactions',
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const reaction = payload.new as MessageReaction;
            setMessageReactions((previous) => {
              const reactions = previous.get(reaction.message_id) || [];
              if (reactions.some((item) => item.id === reaction.id)) return previous;
              return new Map(previous).set(reaction.message_id, [...reactions, reaction]);
            });
          } else if (payload.eventType === 'DELETE') {
            const reaction = payload.old as MessageReaction;
            setMessageReactions((previous) => new Map(previous).set(
              reaction.message_id,
              (previous.get(reaction.message_id) || []).filter((item) => item.id !== reaction.id)
            ));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [
    user,
    selectedConversation,
    toast,
    loadVisitRequests,
    loadMessageAttachments,
    profiles,
    hiddenAtByPartner,
  ]);

  // Auto-scroll to bottom
  useEffect(() => {
    const viewport = scrollRef.current?.querySelector('[data-radix-scroll-area-viewport]');
    if (viewport instanceof HTMLElement) {
      viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' });
    }
  }, [messages]);

  // Fetch how many messages this user has sent (for free-tier gate)
  useEffect(() => {
    if (!user) return;
    const fetchSent = async () => {
      const { count } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('sender_id', user.id);
      setSentCount(count || 0);
    };
    fetchSent();
  }, [user, messages.length]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!newMessage.trim() && !attachmentFile) || !user || !selectedConversation || isSending) return;

    if (!PREMIUM_COMING_SOON && !hasPremium && sentCount >= limits.freeMessageLimit) {
      toast({
        title: 'Free message limit reached',
        description: `You've used your ${limits.freeMessageLimit} free messages. Upgrade to Homingo Pro for unlimited messaging.`,
        variant: 'destructive',
      });
      navigate('/homingo-premium');
      return;
    }

    let uploadedPath: string | null = null;
    setIsSending(true);
    try {
      if (attachmentFile) {
        const safeFileName = attachmentFile.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);
        uploadedPath = `${user.id}/${crypto.randomUUID()}-${safeFileName}`;
        setIsUploadingAttachment(true);
        const { error: uploadError } = await supabase.storage
          .from('message-attachments')
          .upload(uploadedPath, attachmentFile, {
            contentType: attachmentFile.type,
            upsert: false,
          });
        if (uploadError) throw uploadError;
      }

      const baseMessage = {
        sender_id: user.id,
        receiver_id: selectedConversation,
        content: newMessage.trim(),
        property_id: conversations.find(conversation =>
          conversation.partnerId === selectedConversation
        )?.propertyId || null,
      };
      let insertResult = await supabase.from('messages').insert({
        ...baseMessage,
        reply_to_id: replyTo?.id || null,
        attachment_path: uploadedPath,
        attachment_name: attachmentFile?.name || null,
        attachment_mime_type: attachmentFile?.type || null,
      }).select('*').single();

      if (insertResult.error && isChatEnhancementSchemaMissing(insertResult.error)) {
        setEnhancedMessagingAvailable(false);
        if (attachmentFile || replyTo) {
          throw new Error('This feature needs the Homingo chat update enabled in Supabase. Plain text messages are still available.');
        }
        insertResult = await supabase.from('messages').insert(baseMessage).select('*').single();
      }
      if (insertResult.error) throw insertResult.error;
      const sentMessage = insertResult.data;
      setMessages((previous) => previous.some((message) => message.id === sentMessage.id)
        ? previous
        : [...previous, sentMessage]);
      if (sentMessage.attachment_path) void loadMessageAttachments([sentMessage]);
      setConversations((previous) => previous.map((conversation) =>
        conversation.partnerId === selectedConversation
          ? {
            ...conversation,
            lastMessage: sentMessage.content
              || (sentMessage.attachment_mime_type?.startsWith('image/')
                ? 'Photo'
                : sentMessage.attachment_name
                  ? `File: ${sentMessage.attachment_name}`
                  : ''),
            lastMessageTime: sentMessage.created_at,
          }
          : conversation
      ));
      setNewMessage('');
      setAttachmentFile(null);
      setReplyTo(null);
      setEmojiPickerOpen(false);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (presenceChannelRef.current) {
        void presenceChannelRef.current.track({ user_id: user.id, is_typing: false });
      }
    } catch (error) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage
          .from('message-attachments')
          .remove([uploadedPath]);
        if (cleanupError) console.error('Could not clean up an unsent message attachment:', cleanupError);
      }
      console.error('Error sending message:', error);
      toast({
        title: 'Could not send message',
        description: error instanceof Error
          ? error.message
          : error && typeof error === 'object' && 'message' in error
            ? String(error.message)
            : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSending(false);
      setIsUploadingAttachment(false);
    }
  };

  const handleAttachmentSelection = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_ATTACHMENT_SIZE) {
      toast({
        title: 'File is too large',
        description: 'Choose a file smaller than 10 MB.',
        variant: 'destructive',
      });
      return;
    }
    if (!ALLOWED_ATTACHMENT_TYPES.has(file.type)) {
      toast({
        title: 'Unsupported file type',
        description: 'Attach a JPG, PNG, GIF, WebP, PDF, or plain-text file.',
        variant: 'destructive',
      });
      return;
    }
    setAttachmentFile(file);
  };

  const handleToggleReaction = async (message: Message, emoji: string) => {
    if (!user || !enhancedMessagingAvailable) return;
    const currentReactions = messageReactions.get(message.id) || [];
    const existing = currentReactions.find(
      (reaction) => reaction.user_id === user.id && reaction.emoji === emoji
    );

    try {
      if (existing) {
        const { error } = await supabase
          .from('message_reactions')
          .delete()
          .eq('id', existing.id);
        if (error) throw error;
        setMessageReactions((previous) => new Map(previous).set(
          message.id,
          (previous.get(message.id) || []).filter((reaction) => reaction.id !== existing.id)
        ));
      } else {
        const { data, error } = await supabase
          .from('message_reactions')
          .insert({ message_id: message.id, user_id: user.id, emoji })
          .select('*')
          .single();
        if (error) throw error;
        setMessageReactions((previous) => {
          const reactions = previous.get(message.id) || [];
          if (reactions.some((reaction) => reaction.id === data.id)) return previous;
          return new Map(previous).set(message.id, [...reactions, data]);
        });
      }
    } catch (error) {
      console.error('Could not update message reaction:', error);
      toast({
        title: 'Could not update reaction',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleEditMessage = async (messageId: string) => {
    if (!editDraft.trim()) return;
    try {
      const { data, error } = await supabase.rpc('edit_own_message', {
        _message_id: messageId,
        _content: editDraft.trim(),
      });
      if (error) throw error;
      setMessages((previous) => previous.map((message) =>
        message.id === messageId ? data : message
      ));
      setEditingMessageId(null);
      setEditDraft('');
    } catch (error) {
      console.error('Could not edit message:', error);
      toast({
        title: 'Could not edit message',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteMessage = async (message: Message) => {
    if (!window.confirm('Delete this message for everyone in this conversation?')) return;
    try {
      const { data, error } = await supabase.rpc('delete_own_message', {
        _message_id: message.id,
      });
      if (error) throw error;
      setMessages((previous) => previous.map((item) => item.id === message.id ? data : item));
      setAttachmentUrls((previous) => {
        const updated = new Map(previous);
        updated.delete(message.id);
        return updated;
      });
      if (message.attachment_path) {
        const { error: storageError } = await supabase.storage
          .from('message-attachments')
          .remove([message.attachment_path]);
        if (storageError) {
          console.error('Could not remove deleted message attachment:', storageError);
          toast({
            title: 'Message deleted; file cleanup is pending',
            description: storageError.message,
            variant: 'destructive',
          });
        }
      }
      setOpenMessageActions(null);
    } catch (error) {
      console.error('Could not delete message:', error);
      toast({
        title: 'Could not delete message',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleCopyMessage = async (message: Message) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setOpenMessageActions(null);
      toast({ title: 'Message copied' });
    } catch (error) {
      console.error('Could not copy message:', error);
      toast({
        title: 'Could not copy message',
        description: 'Clipboard access is unavailable in this browser.',
        variant: 'destructive',
      });
    }
  };

  const handleRespondToVisitRequest = async (
    requestId: string,
    decision: 'approved' | 'declined'
  ) => {
    setRespondingToVisitRequest(requestId);
    try {
      const { error } = await supabase.rpc('respond_to_property_visit_request', {
        _request_id: requestId,
        _decision: decision,
      });
      if (error) throw new Error(error.message);

      setVisitRequests((previous) => ({
        ...previous,
        ...(previous[requestId] ? {
          [requestId]: { ...previous[requestId], status: decision },
        } : {}),
      }));
      toast({
        title: decision === 'approved' ? 'Request approved' : 'Request declined',
        description: 'The requester has been notified.',
      });
    } catch (error) {
      console.error('Error responding to visit request:', error);
      toast({
        title: 'Could not update request',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setRespondingToVisitRequest(null);
    }
  };

  const hideConversations = async (partnerIds: string[]) => {
    if (!user || partnerIds.length === 0 || isDeletingConversations) return;

    const uniquePartnerIds = [...new Set(partnerIds)].filter((partnerId) => partnerId !== user.id);
    if (uniquePartnerIds.length === 0) return;

    setIsDeletingConversations(true);
    try {
      const { data, error } = await supabase.rpc('hide_conversations', {
        _partner_ids: uniquePartnerIds,
      });

      let hiddenUpdates: Map<string, string>;
      const usingLocalStorage = Boolean(error && isHiddenConversationsSchemaMissing(error));
      if (usingLocalStorage) {
        hiddenUpdates = readLocalHiddenConversations(user.id);
        const hiddenAt = new Date().toISOString();
        uniquePartnerIds.forEach((partnerId) => hiddenUpdates.set(partnerId, hiddenAt));
        writeLocalHiddenConversations(user.id, hiddenUpdates);
        setLocalOnlyConversationHides(true);
      } else {
        if (error) throw new Error(error.message);
        hiddenUpdates = new Map((data || []).map((hidden) => [hidden.partner_id, hidden.hidden_at]));
        if (hiddenUpdates.size !== uniquePartnerIds.length) {
          throw new Error('Some selected conversations could not be hidden. Please retry.');
        }
      }

      setHiddenAtByPartner((current) => new Map([...current, ...hiddenUpdates]));
      setConversations((current) =>
        current.filter((conversation) => !uniquePartnerIds.includes(conversation.partnerId))
      );
      if (selectedConversation && uniquePartnerIds.includes(selectedConversation)) {
        setSelectedConversation(null);
        setSearchParams({}, { replace: true });
        setMessages([]);
      }
      setSelectedConversationIds(new Set());
      setIsSelectionMode(false);
      setSwipedConversationId(null);
      toast({
        title: uniquePartnerIds.length === 1 ? 'Conversation deleted' : 'Conversations deleted',
        description: usingLocalStorage
          ? 'Removed from your inbox on this device only until cloud sync is enabled.'
          : 'Removed from your inbox. The other participant can still see their messages.',
      });
    } catch (error) {
      console.error('Error deleting conversations:', error);
      toast({
        title: 'Could not delete conversations',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsDeletingConversations(false);
    }
  };

  const toggleConversationSelection = (partnerId: string) => {
    setSelectedConversationIds((current) => {
      const updated = new Set(current);
      if (updated.has(partnerId)) updated.delete(partnerId);
      else updated.add(partnerId);
      return updated;
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
      return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    }
  };

  const unreadConversationCount = conversations.reduce(
    (total, conversation) => total + conversation.unreadCount,
    0
  );
  const visibleConversations = conversations.filter(conversation => {
    if (conversationFilter === 'unread' && conversation.unreadCount === 0) return false;
    const property = conversation.propertyId ? propertiesById.get(conversation.propertyId) : undefined;
    const query = conversationQuery.trim().toLowerCase();
    return !query || [
      conversation.partnerName,
      conversation.lastMessage,
      property?.title,
      property?.area,
      property?.city,
    ].some(value => value?.toLowerCase().includes(query));
  });
  const visibleMessages = messages.filter((message) => {
    const query = messageSearch.trim().toLowerCase();
    return !query || message.content.toLowerCase().includes(query)
      || message.attachment_name?.toLowerCase().includes(query);
  });
  const allConversationsSelected =
    visibleConversations.length > 0 &&
    visibleConversations.every(conversation => selectedConversationIds.has(conversation.partnerId));

  if (!user) {
    return (
      <div className="min-h-screen bg-background pb-16 lg:pb-0">
        <Header activeTab="messaging" onTabChange={handleTabChange} />
        <main className="container mx-auto px-4 py-12">
          <div className="flex flex-col items-center justify-center text-center">
            <MessageSquare className="w-16 h-16 text-muted-foreground mb-4" />
            <h1 className="text-2xl font-bold text-foreground mb-2">Messages</h1>
            <p className="text-muted-foreground mb-6">Please login to view your messages</p>
            <Button onClick={() => navigate('/auth')}>Login</Button>
          </div>
        </main>
        <div className="hidden md:block"><Footer /></div>
        <MobileNav activeTab="messaging" onTabChange={handleTabChange} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header activeTab="messaging" onTabChange={handleTabChange} />
      <main className="container mx-auto max-w-7xl px-4 py-6">
        {/* Premium gate banner for free users */}
        {!PREMIUM_COMING_SOON && !hasPremium && (
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
            <Lock className="w-5 h-5 text-primary flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">
                {sentCount >= limits.freeMessageLimit
                  ? `Free message limit reached (${sentCount}/${limits.freeMessageLimit})`
                  : `${Math.max(limits.freeMessageLimit - sentCount, 0)} of ${limits.freeMessageLimit} free messages left`}
              </p>
              <p className="text-xs text-muted-foreground">Upgrade to Homingo Pro for unlimited messaging.</p>
            </div>
            <Button size="sm" onClick={() => navigate('/homingo-premium')} className="gap-1">
              <Crown className="w-3 h-3" />
              Upgrade
            </Button>
          </div>
        )}
        
        <div className="grid h-[calc(100dvh-9rem)] min-h-[440px] max-h-[820px] grid-cols-1 overflow-hidden border border-border bg-card md:h-[min(760px,calc(100dvh-11rem))] md:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
          {/* Conversations List */}
          <div className={`flex min-h-0 flex-col border-r border-border ${selectedConversation ? 'hidden md:flex' : ''}`}>
            <div className="space-y-3 border-b border-border p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">
                  {isSelectionMode ? `${selectedConversationIds.size} selected` : 'Inbox'}
                </h2>
                <div className="flex items-center gap-1">
                  {conversations.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      onClick={() => {
                        setIsSelectionMode((enabled) => !enabled);
                        setSelectedConversationIds(new Set());
                        setSwipedConversationId(null);
                      }}
                    >
                      {isSelectionMode ? 'Cancel' : 'Select chats'}
                    </Button>
                  )}
                  {isSelectionMode && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      onClick={() => setSelectedConversationIds(
                        allConversationsSelected
                          ? new Set([...selectedConversationIds].filter(id =>
                            !visibleConversations.some(conversation => conversation.partnerId === id)))
                          : new Set([...selectedConversationIds, ...visibleConversations.map(conversation => conversation.partnerId)])
                      )}
                    >
                      {allConversationsSelected ? 'Clear' : 'All'}
                    </Button>
                  )}
                  {selectedConversationIds.size > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1 px-2 text-xs text-destructive hover:text-destructive"
                      disabled={isDeletingConversations}
                      onClick={() => void hideConversations([...selectedConversationIds])}
                    >
                      {isDeletingConversations
                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        : <Trash2 className="h-3.5 w-3.5" />}
                      Delete
                    </Button>
                  )}
                </div>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={conversationQuery}
                  onChange={event => setConversationQuery(event.target.value)}
                  placeholder="Search conversations"
                  aria-label="Search conversations"
                  className="h-10 pl-9"
                />
              </div>
              <div className="flex gap-2" role="group" aria-label="Filter conversations">
                {([
                  { id: 'all', label: 'All' },
                  { id: 'unread', label: 'Unread' },
                ] as const).map(filter => (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={conversationFilter === filter.id}
                    onClick={() => setConversationFilter(filter.id)}
                    className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                      conversationFilter === filter.id
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {filter.label}
                    {filter.id === 'unread' && unreadConversationCount > 0 && ` (${unreadConversationCount})`}
                  </button>
                ))}
              </div>
              {isSelectionMode && (
                <p className="text-xs text-muted-foreground">Swipe left to hide one conversation.</p>
              )}
            </div>
            {localOnlyConversationHides && (
              <div role="status" className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                Deleted chats are hidden on this device only until cloud sync is enabled.
              </div>
            )}
            <ScrollArea className="min-h-0 flex-1">
              {isLoading ? (
                <div className="space-y-1 p-3" role="status" aria-label="Loading conversations">
                  {Array.from({ length: 5 }, (_, index) => (
                    <div key={index} className="flex items-center gap-3 border-b border-border p-3">
                      <div className="h-10 w-10 animate-pulse rounded-full bg-muted" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
                        <div className="h-3 w-full animate-pulse rounded bg-muted" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : conversationLoadError ? (
                <div role="alert" className="flex flex-col items-center gap-3 px-5 py-12 text-center">
                  <p className="text-sm text-destructive">{conversationLoadError}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConversationReloadToken(token => token + 1)}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Try again
                  </Button>
                </div>
              ) : conversations.length === 0 ? (
                <div className="flex flex-col items-center px-5 py-12 text-center">
                  <MessageSquare className="mb-3 h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium text-foreground">No conversations yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">Contact a property owner to start a conversation.</p>
                </div>
              ) : visibleConversations.length === 0 ? (
                <div className="p-5 text-center text-sm text-muted-foreground">
                  {conversationFilter === 'unread' ? 'No unread conversations' : 'No conversations match your search'}
                </div>
              ) : (
                visibleConversations.map((conv) => (
                  <div
                    key={conv.partnerId}
                    className="relative overflow-hidden border-b border-border"
                    onTouchStart={(event) => {
                      touchStartX.current = isSelectionMode ? null : event.touches[0]?.clientX ?? null;
                    }}
                    onTouchEnd={(event) => {
                      if (touchStartX.current === null) return;
                      const swipeDistance = touchStartX.current - event.changedTouches[0].clientX;
                      touchStartX.current = null;
                      if (swipeDistance > 90) {
                        event.preventDefault();
                        setSwipedConversationId(conv.partnerId);
                      } else if (swipeDistance < -90 && swipedConversationId === conv.partnerId) {
                        setSwipedConversationId(null);
                      }
                    }}
                  >
                    <div className={`absolute inset-y-0 right-0 flex w-24 items-center justify-center bg-destructive transition-opacity ${
                      swipedConversationId === conv.partnerId && !isSelectionMode
                        ? 'opacity-100'
                        : 'pointer-events-none opacity-0'
                    }`}>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={isDeletingConversations}
                        onClick={() => void hideConversations([conv.partnerId])}
                        className="h-full w-full flex-col gap-1 rounded-none text-destructive-foreground hover:bg-destructive/90 hover:text-destructive-foreground"
                        aria-label={`Delete conversation with ${conv.partnerName}`}
                      >
                        <Trash2 className="h-4 w-4" />
                        <span className="text-xs">Delete</span>
                      </Button>
                    </div>
                    <div className={`relative flex items-center gap-2 p-3 transition-transform duration-200 ${
                      swipedConversationId === conv.partnerId && !isSelectionMode ? '-translate-x-24' : 'translate-x-0'
                    } ${
                      selectedConversation === conv.partnerId || selectedConversationIds.has(conv.partnerId)
                        ? 'bg-muted'
                        : 'bg-card hover:bg-muted/50'
                    }`}>
                      {isSelectionMode && (
                        <Checkbox
                          checked={selectedConversationIds.has(conv.partnerId)}
                          aria-label={`Select conversation with ${conv.partnerName}`}
                          onClick={(event) => event.stopPropagation()}
                          onCheckedChange={() => toggleConversationSelection(conv.partnerId)}
                        />
                      )}
                      <button
                        type="button"
                        aria-label={isSelectionMode ? `Select ${conv.partnerName}` : `Open conversation with ${conv.partnerName}`}
                        aria-pressed={selectedConversationIds.has(conv.partnerId)}
                        onClick={() => {
                          if (isSelectionMode) toggleConversationSelection(conv.partnerId);
                          else {
                            setSwipedConversationId(null);
                            openConversation(conv.partnerId);
                          }
                        }}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <Avatar className="h-10 w-10 flex-shrink-0">
                          <AvatarImage src={conv.partnerAvatar || undefined} alt={conv.partnerName} />
                          <AvatarFallback className="bg-primary/10 text-primary">
                            {getInitials(conv.partnerName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate font-medium">{conv.partnerName}</p>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {formatTime(conv.lastMessageTime)}
                            </span>
                          </div>
                          <p className="truncate text-sm text-muted-foreground">{conv.lastMessage}</p>
                          {conv.propertyId && propertiesById.get(conv.propertyId) && (
                            <p className="mt-1 truncate text-xs text-primary">
                              {propertiesById.get(conv.propertyId)?.title}
                            </p>
                          )}
                        </div>
                        {conv.propertyId && propertiesById.get(conv.propertyId)?.image && (
                          <img
                            src={propertiesById.get(conv.propertyId)?.image || undefined}
                            alt=""
                            className="h-9 w-11 shrink-0 object-cover"
                            loading="lazy"
                          />
                        )}
                        {conv.unreadCount > 0 && (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
                            {conv.unreadCount}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </ScrollArea>
          </div>

          {/* Chat Area */}
          <div className={`min-w-0 md:col-span-1 flex flex-col ${selectedConversation ? '' : 'hidden md:flex'}`}>
            {selectedConversation ? (
              (() => {
                const selectedProfile = conversations.find(c => c.partnerId === selectedConversation);
                const selectedProperty = selectedProfile?.propertyId
                  ? propertiesById.get(selectedProfile.propertyId)
                  : undefined;
                return (
                  <>
                    <div className="flex items-center gap-3 border-b border-border bg-card p-3 sm:p-4">
                      <button
                        type="button"
                        onClick={closeConversation}
                        aria-label="Back to conversations"
                        className="rounded-full p-1 transition-colors hover:bg-muted md:hidden"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>
                      <Avatar className="w-10 h-10">
                        <AvatarImage src={selectedProfile?.partnerAvatar || undefined} alt={selectedProfile?.partnerName} />
                        <AvatarFallback className="bg-primary/10 text-primary">
                          {getInitials(selectedProfile?.partnerName || null)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="font-semibold">{selectedProfile?.partnerName || `User ${selectedConversation.slice(0, 8)}`}</p>
                        <p className="text-xs text-muted-foreground" aria-live="polite">
                          {partnerTyping ? 'typing…' : partnerOnline ? 'online' : 'Homingo conversation'}
                        </p>
                      </div>
                      <div className="ml-auto flex items-center gap-1">
                        {messageSearchOpen ? (
                          <Input
                            type="search"
                            value={messageSearch}
                            onChange={(event) => setMessageSearch(event.target.value)}
                            placeholder="Search in chat"
                            aria-label="Search messages in this conversation"
                            className="h-9 w-36 sm:w-52"
                            autoFocus
                          />
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={messageSearchOpen ? 'Close message search' : 'Search messages'}
                          onClick={() => {
                            setMessageSearchOpen((open) => !open);
                            setMessageSearch('');
                          }}
                        >
                          {messageSearchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>

                    {selectedProperty && (
                      <div className="flex items-center gap-3 border-b border-border bg-muted/20 p-3">
                        {selectedProperty.image ? (
                          <img
                            src={selectedProperty.image}
                            alt=""
                            className="h-14 w-16 shrink-0 object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-16 shrink-0 items-center justify-center bg-muted">
                            <Home className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{selectedProperty.title}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {selectedProperty.area}, {selectedProperty.city} · ₹{selectedProperty.rent.toLocaleString('en-IN')}/mo
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/property/${selectedProperty.id}`)}
                          className="shrink-0"
                        >
                          View listing
                        </Button>
                      </div>
                    )}

                    <ScrollArea className="min-h-0 flex-1 bg-[#f6f8f6] p-3 sm:p-4" ref={scrollRef}>
                      {isMessagesLoading ? (
                        <div className="flex h-full items-center justify-center" role="status" aria-label="Loading messages">
                          <Loader2 className="h-6 w-6 animate-spin text-primary" />
                        </div>
                      ) : messagesError ? (
                        <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                          <p className="text-sm text-muted-foreground">{messagesError}</p>
                          <Button type="button" variant="outline" size="sm" onClick={() => setMessagesReloadToken(value => value + 1)}>
                            Try again
                          </Button>
                        </div>
                      ) : messages.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center text-center">
                          <MessageSquare className="mb-3 h-8 w-8 text-muted-foreground" />
                          <p className="text-sm font-medium">Start the conversation</p>
                          <p className="mt-1 text-xs text-muted-foreground">Ask a question or arrange a property visit.</p>
                        </div>
                      ) : visibleMessages.length === 0 ? (
                        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                          No messages match “{messageSearch}”.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {visibleMessages.map((msg) => {
                            const isMine = msg.sender_id === user.id;
                            const repliedMessage = messages.find((message) => message.id === msg.reply_to_id);
                            const reactions = messageReactions.get(msg.id) || [];
                            const groupedReactions = [...new Set(reactions.map((reaction) => reaction.emoji))]
                              .map((emoji) => ({
                                emoji,
                                count: reactions.filter((reaction) => reaction.emoji === emoji).length,
                                selected: reactions.some((reaction) =>
                                  reaction.emoji === emoji && reaction.user_id === user.id
                                ),
                              }));
                            const canEdit = isMine
                              && !msg.deleted_at
                              && Boolean(msg.content)
                              && !msg.visit_request_id
                              && !msg.bargain_request_id
                              && Date.now() - Date.parse(msg.created_at) <= 15 * 60 * 1000;
                            const canDelete = isMine && !msg.deleted_at
                              && !msg.visit_request_id && !msg.bargain_request_id;
                            const attachmentUrl = attachmentUrls.get(msg.id);

                            return (
                              <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                                <div className="group relative max-w-[88%] sm:max-w-[76%]">
                                  <div className={`rounded-2xl border px-3 py-2 shadow-sm ${
                                    msg.deleted_at
                                      ? 'border-border bg-muted/70 text-muted-foreground'
                                      : isMine
                                        ? 'rounded-br-sm border-primary/10 bg-[#dff4e5] text-foreground'
                                        : 'rounded-bl-sm border-border bg-white text-foreground'
                                  }`}>
                                    {editingMessageId === msg.id ? (
                                      <div className="space-y-2">
                                        <Input
                                          value={editDraft}
                                          onChange={(event) => setEditDraft(event.target.value)}
                                          maxLength={4000}
                                          aria-label="Edit message"
                                          autoFocus
                                        />
                                        <div className="flex justify-end gap-2">
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => {
                                              setEditingMessageId(null);
                                              setEditDraft('');
                                            }}
                                          >
                                            Cancel
                                          </Button>
                                          <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => void handleEditMessage(msg.id)}
                                            disabled={!editDraft.trim()}
                                          >
                                            Save
                                          </Button>
                                        </div>
                                      </div>
                                    ) : msg.deleted_at ? (
                                      <p className="text-sm italic">This message was deleted</p>
                                    ) : (
                                      <>
                                        {repliedMessage && (
                                          <div className="mb-2 border-l-2 border-primary/60 bg-black/5 px-2 py-1 text-xs">
                                            <p className="font-medium">
                                              {repliedMessage.sender_id === user.id ? 'You' : selectedProfile?.partnerName || 'Contact'}
                                            </p>
                                            <p className="truncate">
                                              {repliedMessage.deleted_at
                                                ? 'This message was deleted'
                                                : repliedMessage.content
                                                  || repliedMessage.attachment_name
                                                  || 'Attachment'}
                                            </p>
                                          </div>
                                        )}
                                        {msg.attachment_path && (
                                          attachmentUrl ? (
                                            msg.attachment_mime_type?.startsWith('image/') ? (
                                              <a href={attachmentUrl} target="_blank" rel="noreferrer">
                                                <img
                                                  src={attachmentUrl}
                                                  alt={msg.attachment_name || 'Shared image'}
                                                  className="mb-2 max-h-72 max-w-full object-contain"
                                                  loading="lazy"
                                                />
                                              </a>
                                            ) : (
                                              <a
                                                href={attachmentUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="mb-2 flex items-center gap-2 rounded-md border border-border/70 bg-background/60 p-2 text-sm underline-offset-2 hover:underline"
                                              >
                                                <Paperclip className="h-4 w-4 shrink-0" />
                                                <span className="break-all">{msg.attachment_name || 'Download attachment'}</span>
                                              </a>
                                            )
                                          ) : (
                                            <p className="mb-2 text-xs text-muted-foreground">Loading attachment…</p>
                                          )
                                        )}
                                        {msg.content && (
                                          <p className="whitespace-pre-wrap break-words text-sm">{msg.content}</p>
                                        )}
                                        {msg.visit_request_id && visitRequests[msg.visit_request_id] && (() => {
                                          const request = visitRequests[msg.visit_request_id!];
                                          const isPending = request.status === 'pending';
                                          const requestLabel = request.request_kind === 'roommate' ? 'Roommate request' : 'Visit request';
                                          return (
                                            <div className="mt-3 rounded-lg border border-border/50 bg-background/70 p-3 text-foreground">
                                              <p className="text-sm font-semibold">{requestLabel}</p>
                                              <p className="mt-1 text-xs">
                                                {request.requester_name} · {request.requester_phone}
                                              </p>
                                              <p className="text-xs">
                                                {request.visit_date} at {request.visit_time}
                                              </p>
                                              {request.message && (
                                                <p className="mt-1 whitespace-pre-wrap text-xs">{request.message}</p>
                                              )}
                                              <p className="mt-2 text-xs font-medium capitalize">
                                                Status: {request.status}
                                              </p>
                                              {isPending && request.owner_id === user.id && (
                                                <div className="mt-3 flex gap-2">
                                                  <Button
                                                    size="sm"
                                                    onClick={() => handleRespondToVisitRequest(request.id, 'approved')}
                                                    disabled={respondingToVisitRequest === request.id}
                                                  >
                                                    Approve
                                                  </Button>
                                                  <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => handleRespondToVisitRequest(request.id, 'declined')}
                                                    disabled={respondingToVisitRequest === request.id}
                                                  >
                                                    Decline
                                                  </Button>
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })()}
                                      </>
                                    )}
                                    <div className={`mt-1 flex items-center justify-end gap-1 text-[11px] ${
                                      isMine ? 'text-foreground/55' : 'text-muted-foreground'
                                    }`}>
                                      {msg.edited_at && !msg.deleted_at && <span>Edited</span>}
                                      <span>{formatTime(msg.created_at)}</span>
                                      {isMine && !msg.deleted_at && (
                                        <span className={msg.is_read ? 'text-sky-600' : ''} aria-label={msg.is_read ? 'Read' : 'Sent'}>
                                          <CheckCheck className="h-3.5 w-3.5" />
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {enhancedMessagingAvailable && !msg.deleted_at && editingMessageId !== msg.id && (
                                    <div className={`absolute top-0 z-10 flex -translate-y-1/2 gap-1 rounded-full border border-border bg-background p-1 shadow-sm ${
                                      isMine ? 'left-0 -translate-x-2' : 'right-0 translate-x-2'
                                    } opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100`}>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7"
                                        aria-label="Reply to message"
                                        onClick={() => setReplyTo(msg)}
                                      >
                                        <Reply className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7"
                                        aria-label="React with a heart"
                                        onClick={() => void handleToggleReaction(msg, '❤️')}
                                      >
                                        <span aria-hidden="true">❤️</span>
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7"
                                        aria-label="More message actions"
                                        aria-expanded={openMessageActions === msg.id}
                                        onClick={() => setOpenMessageActions(
                                          openMessageActions === msg.id ? null : msg.id
                                        )}
                                      >
                                        <MoreHorizontal className="h-4 w-4" />
                                      </Button>
                                      {openMessageActions === msg.id && (
                                        <div className={`absolute top-9 z-20 min-w-36 border border-border bg-background p-1 shadow-lg ${
                                          isMine ? 'right-0' : 'left-0'
                                        }`}>
                                          <button
                                            type="button"
                                            className="w-full px-3 py-2 text-left text-xs hover:bg-muted"
                                            onClick={() => void handleCopyMessage(msg)}
                                          >
                                            Copy
                                          </button>
                                          {canEdit && (
                                            <button
                                              type="button"
                                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-muted"
                                              onClick={() => {
                                                setEditingMessageId(msg.id);
                                                setEditDraft(msg.content);
                                                setOpenMessageActions(null);
                                              }}
                                            >
                                              <Pencil className="h-3.5 w-3.5" /> Edit
                                            </button>
                                          )}
                                          {canDelete && (
                                            <button
                                              type="button"
                                              className="w-full px-3 py-2 text-left text-xs text-destructive hover:bg-muted"
                                              onClick={() => void handleDeleteMessage(msg)}
                                            >
                                              Delete for everyone
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {groupedReactions.length > 0 && (
                                    <div className={`mt-1 flex flex-wrap gap-1 ${isMine ? 'justify-end' : 'justify-start'}`}>
                                      {groupedReactions.map((reaction) => (
                                        <button
                                          key={reaction.emoji}
                                          type="button"
                                          aria-label={`${reaction.emoji}, ${reaction.count} reactions`}
                                          aria-pressed={reaction.selected}
                                          onClick={() => void handleToggleReaction(msg, reaction.emoji)}
                                          className={`rounded-full border px-2 py-0.5 text-xs ${
                                            reaction.selected ? 'border-primary bg-primary/10' : 'border-border bg-background'
                                          }`}
                                        >
                                          {reaction.emoji} {reaction.count}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </ScrollArea>

                    <form onSubmit={handleSendMessage} className="relative border-t border-border bg-card p-3 sm:p-4">
                      {enhancedMessagingAvailable && replyTo && (
                        <div className="mb-2 flex items-start gap-2 border-l-2 border-primary bg-muted/60 px-3 py-2">
                          <div className="min-w-0 flex-1 text-xs">
                            <p className="font-medium text-primary">
                              Replying to {replyTo.sender_id === user.id ? 'yourself' : selectedProfile?.partnerName || 'contact'}
                            </p>
                            <p className="truncate text-muted-foreground">
                              {replyTo.content || replyTo.attachment_name || 'Attachment'}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            aria-label="Cancel reply"
                            onClick={() => setReplyTo(null)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                      {enhancedMessagingAvailable && attachmentFile && (
                        <div className="mb-2 flex items-center gap-2 border border-border bg-muted/40 px-3 py-2 text-xs">
                          <Paperclip className="h-4 w-4 shrink-0" />
                          <span className="min-w-0 flex-1 truncate">{attachmentFile.name}</span>
                          <span className="text-muted-foreground">
                            {(attachmentFile.size / (1024 * 1024)).toFixed(1)} MB
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            aria-label="Remove attachment"
                            onClick={() => setAttachmentFile(null)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                      {emojiPickerOpen && (
                        <div className="absolute bottom-20 left-4 z-20 flex gap-1 border border-border bg-background p-2 shadow-lg">
                          {MESSAGE_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              aria-label={`Add ${emoji}`}
                              className="rounded px-1.5 py-1 text-lg hover:bg-muted"
                              onClick={() => setNewMessage((value) => `${value}${emoji}`)}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        {enhancedMessagingAvailable && (
                          <>
                            <input
                              ref={attachmentInputRef}
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain"
                              className="sr-only"
                              aria-label="Choose a message attachment"
                              onChange={(event) => {
                                handleAttachmentSelection(event.target.files?.[0]);
                                event.target.value = '';
                              }}
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Attach a file"
                              disabled={isSending}
                              onClick={() => attachmentInputRef.current?.click()}
                            >
                              <Paperclip className="h-5 w-5" />
                            </Button>
                          </>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={emojiPickerOpen ? 'Close emoji picker' : 'Open emoji picker'}
                          aria-expanded={emojiPickerOpen}
                          onClick={() => setEmojiPickerOpen((open) => !open)}
                        >
                          <Smile className="h-5 w-5" />
                        </Button>
                        <Input
                          value={newMessage}
                          onChange={(e) => handleTypingChange(e.target.value)}
                          placeholder={selectedProperty ? `Message about ${selectedProperty.title}` : 'Write a message'}
                          className="min-w-0 flex-1"
                          maxLength={4000}
                          aria-label="Message"
                          disabled={isSending || isUploadingAttachment}
                        />
                        <Button
                          type="submit"
                          size="icon"
                          aria-label="Send message"
                          disabled={isSending || (!newMessage.trim() && !attachmentFile)}
                        >
                          {isSending || isUploadingAttachment ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </form>
                  </>
                );
              })()
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
                <MessageSquare className="w-12 h-12 mb-4 opacity-50" />
                <p>Select a conversation to start messaging</p>
              </div>
            )}
          </div>
        </div>
      </main>
      <div className="hidden md:block"><Footer /></div>
      <MobileNav activeTab="messaging" onTabChange={handleTabChange} />
    </div>
  );
};

export default Messages;
