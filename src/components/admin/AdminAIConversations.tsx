import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Loader2, RefreshCw, Trash2, Eye, Edit, Send, MessageSquare,
  Clock, User, Bot, Search, CheckCircle, X
} from 'lucide-react';
import ExportDropdown from './ExportDropdown';
import { ExportColumn } from '@/lib/adminExport';

type AIConversation = {
  id: string;
  session_id: string;
  user_id: string | null;
  messages: Array<{ role: string; content: string }>;
  requirement: string | null;
  budget: string | null;
  location: string | null;
  created_at: string;
  updated_at: string;
};

const exportColumns: ExportColumn[] = [
  { key: 'id', label: 'ID' },
  { key: 'requirement', label: 'Requirement' },
  { key: 'budget', label: 'Budget' },
  { key: 'location', label: 'Location' },
  { key: 'created_at', label: 'Date' },
];

const AdminAIConversations = () => {
  const { toast } = useToast();
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  // View conversation
  const [viewConvo, setViewConvo] = useState<AIConversation | null>(null);

  // Edit
  const [editConvo, setEditConvo] = useState<AIConversation | null>(null);
  const [editReq, setEditReq] = useState('');
  const [editBudget, setEditBudget] = useState('');
  const [editLocation, setEditLocation] = useState('');

  // Reply
  const [replyConvo, setReplyConvo] = useState<AIConversation | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);

  const fetchConversations = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('ai_chat_conversations')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(200);

      if (error) throw error;
      setConversations(
        (data || []).map((c: any) => ({
          ...c,
          messages: Array.isArray(c.messages) ? c.messages : [],
        }))
      );
    } catch (err) {
      console.error('Fetch AI conversations error:', err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this conversation permanently?')) return;
    const { error } = await supabase.from('ai_chat_conversations').delete().eq('id', id);
    if (error) {
      toast({ title: 'Error', description: 'Failed to delete conversation', variant: 'destructive' });
    } else {
      setConversations(prev => prev.filter(c => c.id !== id));
      toast({ title: 'Deleted', description: 'Conversation removed' });
    }
  };

  const handleEditSave = async () => {
    if (!editConvo) return;
    const { error } = await supabase
      .from('ai_chat_conversations')
      .update({ requirement: editReq, budget: editBudget, location: editLocation })
      .eq('id', editConvo.id);

    if (error) {
      toast({ title: 'Error', description: 'Failed to update', variant: 'destructive' });
    } else {
      setConversations(prev =>
        prev.map(c => c.id === editConvo.id ? { ...c, requirement: editReq, budget: editBudget, location: editLocation } : c)
      );
      setEditConvo(null);
      toast({ title: 'Updated', description: 'Conversation details updated' });
    }
  };

  const handleReply = async () => {
    if (!replyConvo || !replyText.trim()) return;
    setReplying(true);
    const updatedMessages = [...replyConvo.messages, { role: 'assistant', content: `[Admin Reply] ${replyText.trim()}` }];
    const { error } = await supabase
      .from('ai_chat_conversations')
      .update({ messages: updatedMessages as any })
      .eq('id', replyConvo.id);

    if (error) {
      toast({ title: 'Error', description: 'Failed to send reply', variant: 'destructive' });
    } else {
      setConversations(prev =>
        prev.map(c => c.id === replyConvo.id ? { ...c, messages: updatedMessages } : c)
      );
      setReplyConvo(null);
      setReplyText('');
      toast({ title: 'Reply sent', description: 'Admin reply added to conversation' });
    }
    setReplying(false);
  };

  const filtered = conversations.filter(c => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      c.requirement?.toLowerCase().includes(s) ||
      c.budget?.toLowerCase().includes(s) ||
      c.location?.toLowerCase().includes(s) ||
      c.session_id.toLowerCase().includes(s) ||
      c.messages.some(m => m.content.toLowerCase().includes(s))
    );
  });

  const formatDate = (d: string) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

  const totalToday = conversations.filter(c => new Date(c.created_at).toDateString() === new Date().toDateString()).length;
  const withRequirement = conversations.filter(c => c.requirement).length;

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{conversations.length}</p>
              <p className="text-xs text-muted-foreground">Total Conversations</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p className="text-2xl font-bold">{totalToday}</p>
              <p className="text-xs text-muted-foreground">Today</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <p className="text-2xl font-bold">{withRequirement}</p>
              <p className="text-xs text-muted-foreground">With Requirements</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-500/10 flex items-center justify-center">
              <User className="w-5 h-5 text-orange-500" />
            </div>
            <div>
              <p className="text-2xl font-bold">{conversations.filter(c => c.user_id).length}</p>
              <p className="text-xs text-muted-foreground">Logged-in Users</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row gap-3 items-start md:items-center justify-between">
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search conversations..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <ExportDropdown data={filtered} filename="ai-conversations" columns={exportColumns} title="AI Conversations" />
          <Button variant="outline" size="sm" onClick={fetchConversations} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      {/* Conversations List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Bot className="w-5 h-5" /> AI Chat Conversations</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No AI conversations found</p>
          ) : (
            <div className="space-y-3">
              {filtered.map(convo => (
                <div key={convo.id} className="border border-border rounded-lg p-4 hover:bg-muted/30 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <Badge variant="outline" className="text-xs">
                          {convo.messages.length} messages
                        </Badge>
                        {convo.user_id && <Badge className="text-xs bg-green-500/10 text-green-600 border-green-500/20">Logged in</Badge>}
                        {convo.requirement && <Badge className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/20">Has Requirement</Badge>}
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatDate(convo.created_at)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
                        {convo.requirement && (
                          <div>
                            <p className="text-xs text-muted-foreground uppercase">Requirement</p>
                            <p className="font-medium truncate">{convo.requirement}</p>
                          </div>
                        )}
                        {convo.budget && (
                          <div>
                            <p className="text-xs text-muted-foreground uppercase">Budget</p>
                            <p className="font-medium">{convo.budget}</p>
                          </div>
                        )}
                        {convo.location && (
                          <div>
                            <p className="text-xs text-muted-foreground uppercase">Location</p>
                            <p className="font-medium">{convo.location}</p>
                          </div>
                        )}
                      </div>

                      {/* Last message preview */}
                      {convo.messages.length > 0 && (
                        <p className="text-xs text-muted-foreground mt-2 truncate">
                          Last: {convo.messages[convo.messages.length - 1]?.content?.slice(0, 100)}...
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="View" onClick={() => setViewConvo(convo)}>
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="Edit" onClick={() => {
                        setEditConvo(convo);
                        setEditReq(convo.requirement || '');
                        setEditBudget(convo.budget || '');
                        setEditLocation(convo.location || '');
                      }}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="Reply" onClick={() => { setReplyConvo(convo); setReplyText(''); }}>
                        <Send className="w-4 h-4 text-blue-500" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive" title="Delete" onClick={() => handleDelete(convo.id)}>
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

      {/* View Conversation Dialog */}
      <Dialog open={!!viewConvo} onOpenChange={() => setViewConvo(null)}>
        <DialogContent className="max-w-lg max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Bot className="w-5 h-5" /> Conversation</DialogTitle>
          </DialogHeader>
          {viewConvo && (
            <div className="space-y-3">
              {(viewConvo.requirement || viewConvo.budget || viewConvo.location) && (
                <div className="bg-muted/50 rounded-lg p-3 space-y-1 text-sm">
                  {viewConvo.requirement && <p><span className="font-semibold">Requirement:</span> {viewConvo.requirement}</p>}
                  {viewConvo.budget && <p><span className="font-semibold">Budget:</span> {viewConvo.budget}</p>}
                  {viewConvo.location && <p><span className="font-semibold">Location:</span> {viewConvo.location}</p>}
                </div>
              )}
              <ScrollArea className="h-[400px] pr-2">
                <div className="space-y-3">
                  {viewConvo.messages.map((msg, i) => (
                    <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      {msg.role !== 'user' && (
                        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <Bot className="w-4 h-4 text-primary" />
                        </div>
                      )}
                      <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm ${
                        msg.role === 'user'
                          ? 'bg-primary text-primary-foreground rounded-br-md'
                          : msg.content.startsWith('[Admin Reply]')
                            ? 'bg-orange-500/10 text-foreground rounded-bl-md border border-orange-500/20'
                            : 'bg-muted text-foreground rounded-bl-md'
                      }`}>
                        {msg.content.startsWith('[Admin Reply]') && (
                          <p className="text-[10px] font-bold text-orange-500 mb-0.5">ADMIN REPLY</p>
                        )}
                        {msg.content.replace('[Admin Reply] ', '')}
                      </div>
                      {msg.role === 'user' && (
                        <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                          <User className="w-4 h-4 text-primary-foreground" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
              <p className="text-xs text-muted-foreground">{formatDate(viewConvo.created_at)}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editConvo} onOpenChange={() => setEditConvo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Conversation Details</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Requirement</label>
              <Input value={editReq} onChange={e => setEditReq(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium">Budget</label>
              <Input value={editBudget} onChange={e => setEditBudget(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium">Location</label>
              <Input value={editLocation} onChange={e => setEditLocation(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditConvo(null)}>Cancel</Button>
              <Button onClick={handleEditSave}>Save Changes</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reply Dialog */}
      <Dialog open={!!replyConvo} onOpenChange={() => setReplyConvo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reply to Conversation</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {replyConvo && (
              <div className="bg-muted/50 rounded-lg p-3 text-sm">
                <p className="text-xs text-muted-foreground mb-1">Last message:</p>
                <p className="italic">{replyConvo.messages[replyConvo.messages.length - 1]?.content?.slice(0, 200)}</p>
              </div>
            )}
            <Textarea
              placeholder="Type your admin reply..."
              value={replyText}
              onChange={e => setReplyText(e.target.value)}
              rows={4}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReplyConvo(null)}>Cancel</Button>
              <Button onClick={handleReply} disabled={replying || !replyText.trim()}>
                {replying ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
                Send Reply
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminAIConversations;
