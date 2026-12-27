import { useCallback, useEffect, useState } from 'react';
import { Flag, Loader2, MessageSquare, RefreshCw, Search, Star, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type FeedbackRow = {
  id: string;
  property_id: string;
  property_title: string;
  created_at: string;
  author: string;
  content: string;
  rating?: number;
  reason?: string;
  details?: string | null;
};

const formatDate = (date: string) =>
  new Date(date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

const AdminPropertyFeedback = () => {
  const { toast } = useToast();
  const [reviews, setReviews] = useState<FeedbackRow[]>([]);
  const [comments, setComments] = useState<FeedbackRow[]>([]);
  const [reports, setReports] = useState<FeedbackRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'all' | 'reviews' | 'comments' | 'reports'>('all');
  const [search, setSearch] = useState('');

  const fetchFeedback = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [reviewsResult, commentsResult, reportsResult] = await Promise.all([
        supabase.from('property_reviews').select('*').order('created_at', { ascending: false }),
        supabase.from('property_comments').select('*').order('created_at', { ascending: false }),
        supabase.from('property_reports').select('*').order('created_at', { ascending: false }),
      ]);
      if (reviewsResult.error) throw reviewsResult.error;
      if (commentsResult.error) throw commentsResult.error;
      if (reportsResult.error) throw reportsResult.error;

      const reviewRows = reviewsResult.data || [];
      const commentRows = commentsResult.data || [];
      const reportRows = reportsResult.data || [];
      const propertyIds = [...new Set([
        ...reviewRows.map((row) => row.property_id),
        ...commentRows.map((row) => row.property_id),
        ...reportRows.map((row) => row.property_id),
      ])];

      const { data: properties, error: propertyError } = propertyIds.length
        ? await supabase.from('properties').select('id, title').in('id', propertyIds)
        : { data: [], error: null };
      if (propertyError) throw propertyError;
      const propertyNames = new Map((properties || []).map((property) => [property.id, property.title]));
      const propertyTitle = (propertyId: string) => propertyNames.get(propertyId) || `Property ${propertyId.slice(0, 8)}`;

      setReviews(reviewRows.map((row) => ({
        id: row.id,
        property_id: row.property_id,
        property_title: propertyTitle(row.property_id),
        created_at: row.created_at,
        author: row.reviewer_name,
        content: row.comment,
        rating: row.rating,
      })));
      setComments(commentRows.map((row) => ({
        id: row.id,
        property_id: row.property_id,
        property_title: propertyTitle(row.property_id),
        created_at: row.created_at,
        author: row.commenter_name,
        content: row.comment,
      })));
      setReports(reportRows.map((row) => ({
        id: row.id,
        property_id: row.property_id,
        property_title: propertyTitle(row.property_id),
        created_at: row.created_at || '',
        author: `User ${row.reporter_id.slice(0, 8)}`,
        content: row.details || '',
        reason: row.reason,
        details: row.details,
      })));
    } catch (error) {
      console.error('Failed to load property feedback in admin:', error);
      setLoadError(error instanceof Error ? error.message : 'Could not load property feedback.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchFeedback();
  }, [fetchFeedback]);

  const deleteFeedback = async (table: 'property_reviews' | 'property_comments' | 'property_reports', id: string) => {
    setDeletingId(id);
    try {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      toast({ title: 'Feedback removed' });
      await fetchFeedback();
    } catch (error) {
      toast({
        title: 'Could not remove feedback',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const sections = [
    { key: 'reviews' as const, label: 'Reviews', icon: Star, rows: reviews, table: 'property_reviews' as const },
    { key: 'comments' as const, label: 'Comments', icon: MessageSquare, rows: comments, table: 'property_comments' as const },
    { key: 'reports' as const, label: 'Reports', icon: Flag, rows: reports, table: 'property_reports' as const },
  ];
  const feedbackRows = sections
    .filter((section) => activeSection === 'all' || section.key === activeSection)
    .flatMap((section) => section.rows.map((row) => ({
      ...row,
      sectionLabel: section.label,
      table: section.table,
    })))
    .filter((row) => {
      const needle = search.trim().toLowerCase();
      return !needle || [
        row.property_title,
        row.author,
        row.content,
        row.reason || '',
      ].some((value) => value.toLowerCase().includes(needle));
    });

  if (isLoading) {
    return <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Feedback & moderation</h2>
          <p className="mt-1 text-sm text-muted-foreground">Review community submissions and reports across property listings.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void fetchFeedback()} disabled={isLoading}>
          <RefreshCw className="mr-2 h-4 w-4" /> Refresh
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {sections.map(({ key, label, icon: Icon, rows }) => (
          <div key={key} className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-lg font-semibold leading-none text-foreground">{rows.length}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{label}</span>
            </span>
          </div>
        ))}
      </div>
      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <span className="text-destructive">{loadError}</span>
          <Button variant="outline" size="sm" onClick={() => void fetchFeedback()}>Retry</Button>
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-muted/40 p-1">
          {([
            { key: 'all', label: 'All' },
            ...sections.map(({ key, label }) => ({ key, label })),
          ] as const).map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveSection(key)}
              aria-pressed={activeSection === key}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeSection === key
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search feedback..."
            aria-label="Search feedback"
            className="pl-9"
          />
        </div>
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-border bg-muted/40 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Property</th>
                <th className="px-4 py-3">Type / author</th>
                <th className="px-4 py-3">Feedback</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {feedbackRows.map((row) => (
                <tr key={`${row.table}-${row.id}`} className="align-top transition-colors hover:bg-muted/20">
                  <td className="max-w-56 px-4 py-3">
                    <p className="truncate font-medium text-foreground">{row.property_title}</p>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">{row.property_id.slice(0, 8)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={row.table === 'property_reports' ? 'destructive' : 'secondary'} className="font-medium">
                      {row.reason ? row.reason.replace(/_/g, ' ') : row.sectionLabel.slice(0, -1)}
                    </Badge>
                    <p className="mt-1.5 text-xs text-muted-foreground">{row.author}</p>
                    {row.rating !== undefined && <p className="mt-1 text-xs text-amber-600">{row.rating} of 5 stars</p>}
                  </td>
                  <td className="max-w-md px-4 py-3">
                    <p className="whitespace-pre-wrap break-words text-muted-foreground">{row.content || 'No additional details provided.'}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                    {row.created_at ? formatDate(row.created_at) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${row.sectionLabel.toLowerCase()} entry`}
                      disabled={deletingId === row.id}
                      onClick={() => void deleteFeedback(row.table, row.id)}
                    >
                      {deletingId === row.id
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <Trash2 className="h-4 w-4 text-destructive" />}
                    </Button>
                  </td>
                </tr>
              ))}
              {feedbackRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-14 text-center">
                    <p className="font-medium text-foreground">No feedback found</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {search ? 'Try another search term or filter.' : 'Submissions will appear here.'}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
          Showing {feedbackRows.length} {activeSection === 'all' ? 'entries' : activeSection}
        </div>
      </div>
    </div>
  );
};

export default AdminPropertyFeedback;
