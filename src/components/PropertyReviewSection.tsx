import { useCallback, useEffect, useState } from 'react';
import { Star, MessageSquare, Flag, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

interface Review {
  id: string;
  userName: string;
  avatar?: string;
  rating: number;
  comment: string;
  date: string;
}

interface Comment {
  id: string;
  userName: string;
  avatar?: string;
  text: string;
  date: string;
}

const REPORT_REASONS = [
  'Fake listing / Scam',
  'Wrong price mentioned',
  'Already rented out',
  'Misleading photos',
  'Wrong location',
  'Broker posing as owner',
  'Other',
];

const isDatabasePropertyId = (propertyId: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(propertyId);

const formatReviewDate = (value: string) => {
  const date = new Date(value);
  if (date.toDateString() === new Date().toDateString()) return 'Today';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const getErrorMessage = (error: unknown) =>
  typeof error === 'object' && error !== null && 'message' in error &&
  typeof error.message === 'string'
    ? error.message
    : 'Please try again.';

interface PropertyReviewSectionProps {
  propertyId: string;
  ownerName: string;
  ownerAvatar?: string | null;
  ownerVerified?: boolean;
  postedDate?: string;
}

const PropertyReviewSection = ({
  propertyId,
  ownerName,
  ownerAvatar,
  ownerVerified,
  postedDate,
}: PropertyReviewSectionProps) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'reviews' | 'comments' | 'report'>('reviews');
  const isPersistedProperty = isDatabasePropertyId(propertyId);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState(isPersistedProperty);
  const [reviewLoadError, setReviewLoadError] = useState<string | null>(null);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [newReviewRating, setNewReviewRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [newReviewText, setNewReviewText] = useState('');
  const [reviewFieldErrors, setReviewFieldErrors] = useState<{ rating?: string; comment?: string }>({});
  const [comments, setComments] = useState<Comment[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(isPersistedProperty);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // Report state
  const [selectedReason, setSelectedReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const loadPropertyReviews = useCallback(async () => {
    if (!isDatabasePropertyId(propertyId)) return [];

    const { data: reviewRows, error: reviewError } = await supabase
      .from('property_reviews')
      .select('id, user_id, reviewer_name, reviewer_avatar_url, rating, comment, created_at')
      .eq('property_id', propertyId)
      .order('created_at', { ascending: false });

    if (reviewError) throw reviewError;

    return (reviewRows || []).map((review) => {
      return {
        id: review.id,
        userName: review.reviewer_name,
        avatar: review.reviewer_avatar_url || undefined,
        rating: review.rating,
        comment: review.comment,
        date: formatReviewDate(review.created_at),
      };
    });
  }, [propertyId]);

  const loadPropertyComments = useCallback(async () => {
    if (!isDatabasePropertyId(propertyId)) return [];

    const { data, error } = await supabase
      .from('property_comments')
      .select('id, user_id, commenter_name, commenter_avatar_url, comment, created_at')
      .eq('property_id', propertyId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return (data || []).map((comment) => ({
      id: comment.id,
      userName: comment.commenter_name,
      avatar: comment.commenter_avatar_url || undefined,
      text: comment.comment,
      date: formatReviewDate(comment.created_at),
    }));
  }, [propertyId]);

  useEffect(() => {
    let active = true;
    setReviews([]);
    setReviewLoadError(null);
    setComments([]);
    setCommentsError(null);
    setIsLoadingComments(isPersistedProperty);
    setNewReviewRating(0);
    setNewReviewText('');
    setReviewFieldErrors({});
    setNewComment('');
    setActiveTab('reviews');
    setIsLoadingReviews(isPersistedProperty);

    if (!isPersistedProperty) {
      setIsLoadingReviews(false);
      return () => {
        active = false;
      };
    }

    loadPropertyReviews()
      .then((loadedReviews) => {
        if (active) setReviews(loadedReviews);
      })
      .catch((error: unknown) => {
        console.error('Failed to load property reviews:', error);
        if (active) setReviewLoadError(`Reviews could not be loaded: ${getErrorMessage(error)}`);
      })
      .finally(() => {
        if (active) setIsLoadingReviews(false);
      });

    loadPropertyComments()
      .then((loadedComments) => {
        if (active) setComments(loadedComments);
      })
      .catch((error: unknown) => {
        console.error('Failed to load property comments:', error);
        if (active) setCommentsError(`Comments could not be loaded: ${getErrorMessage(error)}`);
      })
      .finally(() => {
        if (active) setIsLoadingComments(false);
      });

    return () => {
      active = false;
    };
  }, [isPersistedProperty, loadPropertyComments, loadPropertyReviews, propertyId]);

  const retryLoadPropertyReviews = async () => {
    setIsLoadingReviews(true);
    setReviewLoadError(null);
    try {
      setReviews(await loadPropertyReviews());
    } catch (error: unknown) {
      console.error('Failed to load property reviews:', error);
      setReviewLoadError(`Reviews could not be loaded: ${getErrorMessage(error)}`);
    } finally {
      setIsLoadingReviews(false);
    }
  };

  const retryLoadPropertyComments = async () => {
    setIsLoadingComments(true);
    setCommentsError(null);
    try {
      setComments(await loadPropertyComments());
    } catch (error: unknown) {
      console.error('Failed to load property comments:', error);
      setCommentsError(`Comments could not be loaded: ${getErrorMessage(error)}`);
    } finally {
      setIsLoadingComments(false);
    }
  };

  const currentUserName = user
    ? user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split('@')[0] ||
      `Member ${user.id.slice(0, 6)}`
    : '';

  const requireAuth = () => {
    if (!user) {
      toast({ title: 'Please login', description: 'You need to login first', variant: 'destructive' });
      navigate('/auth');
      return false;
    }
    return true;
  };

  const handleSubmitReview = async () => {
    if (!requireAuth()) return;
    if (!isPersistedProperty) {
      toast({ title: 'Reviews unavailable', description: 'Reviews can be added to posted properties only.' });
      return;
    }
    const errors = {
      rating: newReviewRating === 0 ? 'Choose a star rating.' : undefined,
      comment: newReviewText.trim() ? undefined : 'Write a comment for your review.',
    };
    if (errors.rating || errors.comment) {
      setReviewFieldErrors(errors);
      toast({ title: 'Incomplete review', description: 'Fill in the highlighted fields.', variant: 'destructive' });
      return;
    }
    setIsSubmittingReview(true);
    try {
      const { data: reviewerProfile, error: profileError } = await supabase
        .from('profiles')
        .select('name, avatar_url')
        .eq('user_id', user.id)
        .maybeSingle();
      if (profileError) throw profileError;

      const { error } = await supabase.from('property_reviews').upsert(
        {
          property_id: propertyId,
          user_id: user.id,
          reviewer_name: reviewerProfile?.name?.trim() || currentUserName,
          reviewer_avatar_url: reviewerProfile?.avatar_url || user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
          rating: newReviewRating,
          comment: newReviewText.trim(),
        },
        { onConflict: 'property_id,user_id' }
      );
      if (error) throw error;

      setReviews(await loadPropertyReviews());
      setNewReviewRating(0);
      setNewReviewText('');
      setReviewFieldErrors({});
      toast({
        title: 'Review saved',
        description: 'Your review is linked to this property.',
        className: 'border-primary bg-primary text-white [&_[toast-close]]:text-white/70 [&_[toast-close]]:hover:text-white',
      });
    } catch (error: unknown) {
      console.error('Failed to save property review:', error);
      toast({
        title: 'Review could not be saved',
        description: getErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleSubmitComment = async () => {
    if (!requireAuth()) return;
    if (!newComment.trim()) return;
    if (!isPersistedProperty) {
      toast({ title: 'Comments unavailable', description: 'Comments can be added to posted properties only.' });
      return;
    }

    setIsSubmittingComment(true);
    try {
      const { data: commenterProfile, error: profileError } = await supabase
        .from('profiles')
        .select('name, avatar_url')
        .eq('user_id', user.id)
        .maybeSingle();
      if (profileError) throw profileError;

      const { error } = await supabase.from('property_comments').insert({
        property_id: propertyId,
        user_id: user.id,
        commenter_name: commenterProfile?.name?.trim() || currentUserName,
        commenter_avatar_url: commenterProfile?.avatar_url || user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
        comment: newComment.trim(),
      });
      if (error) throw error;

      setComments(await loadPropertyComments());
      setNewComment('');
      setCommentsError(null);
      toast({ title: 'Comment posted!' });
    } catch (error: unknown) {
      console.error('Failed to save property comment:', error);
      toast({
        title: 'Comment could not be saved',
        description: getErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleReport = async () => {
    if (!requireAuth()) return;
    if (!isPersistedProperty) {
      toast({ title: 'Report unavailable', description: 'Only posted properties can be reported.' });
      return;
    }
    if (!selectedReason) {
      toast({ title: 'Select a reason', description: 'Please choose a reason for reporting', variant: 'destructive' });
      return;
    }
    const reasonMap: Record<string, 'broker' | 'fake_price' | 'already_rented' | 'spam' | 'misleading_photos' | 'wrong_location' | 'other'> = {
      'Fake listing / Scam': 'spam',
      'Wrong price mentioned': 'fake_price',
      'Already rented out': 'already_rented',
      'Misleading photos': 'misleading_photos',
      'Wrong location': 'wrong_location',
      'Broker posing as owner': 'broker',
      Other: 'other',
    };

    setIsSubmittingReport(true);
    try {
      const { error } = await supabase.from('property_reports').insert({
        property_id: propertyId,
        reporter_id: user.id,
        reason: reasonMap[selectedReason],
        details: reportDetails.trim() || null,
      });
      if (error) throw error;

      toast({ title: 'Report submitted', description: 'We will review this listing shortly.' });
      setSelectedReason('');
      setReportDetails('');
    } catch (error: unknown) {
      console.error('Failed to submit property report:', error);
      toast({
        title: 'Report could not be submitted',
        description: getErrorMessage(error).includes('property_reports_property_id_reporter_id_key')
          ? 'You have already reported this listing.'
          : getErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  const tabs = [
    { id: 'reviews' as const, label: 'Reviews', icon: Star, count: reviews.length },
    { id: 'comments' as const, label: 'Comments', icon: MessageSquare, count: comments.length },
    { id: 'report' as const, label: 'Report', icon: Flag },
  ];

  return (
    <div className="space-y-6">
      {/* Owner Profile Card */}
      <div className="bg-card rounded-xl border border-border p-4 sm:p-6 overflow-hidden">
        <div className="flex items-start gap-3 sm:gap-4">
          <Avatar className="w-10 h-10 sm:w-16 sm:h-16 flex-shrink-0">
            <AvatarImage src={ownerAvatar || ''} />
            <AvatarFallback className="bg-primary/10 text-primary text-sm sm:text-xl">
              {ownerName?.charAt(0)?.toUpperCase() || 'O'}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="text-sm sm:text-lg font-semibold text-foreground truncate max-w-[140px] sm:max-w-none">{ownerName}</h3>
                  {ownerVerified && (
                    <span className="px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] sm:text-xs font-medium flex-shrink-0">
                      Verified
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground">Property Owner</p>
                {postedDate && (
                  <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 sm:mt-1">
                    Member since {new Date(postedDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-center flex-shrink-0">
                {avgRating ? (
                  <div className="flex items-center gap-0.5 sm:gap-1">
                    <Star className="w-4 h-4 sm:w-5 sm:h-5 fill-amber-400 text-amber-400" />
                    <span className="text-sm sm:text-lg font-bold text-foreground">{avgRating}</span>
                  </div>
                ) : (
                  <span className="text-[10px] sm:text-xs text-muted-foreground">No ratings yet</span>
                )}
                <p className="text-[10px] sm:text-xs text-muted-foreground">{reviews.length} reviews</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Property feedback" className="flex gap-1 overflow-x-auto rounded-lg border border-border bg-muted/40 p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
            {tab.count !== undefined && (
              <span className="px-1.5 py-0.5 rounded-full bg-muted text-xs">{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* Reviews Tab */}
      {activeTab === 'reviews' && (
        <div className="space-y-6">
          {/* Write Review */}
          {isPersistedProperty ? (
          <div className="rounded-xl border border-primary/20 bg-white p-4 space-y-3">
            <h4 className="font-medium text-primary">Write a Review</h4>
            <p className="text-xs text-slate-600">Rating and comment are required.</p>
            <div
              className={`flex w-fit gap-1 rounded-md ${
                reviewFieldErrors.rating
                  ? 'ring-2 ring-destructive ring-offset-2'
                  : newReviewRating > 0
                    ? 'ring-2 ring-primary ring-offset-2 ring-offset-white'
                    : ''
              }`}
              role="group"
              aria-label="Review rating"
              aria-required="true"
              aria-invalid={Boolean(reviewFieldErrors.rating)}
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`${star} star${star === 1 ? '' : 's'}`}
                  aria-pressed={newReviewRating === star}
                  onClick={() => {
                    setNewReviewRating(star);
                    setReviewFieldErrors(previous => ({ ...previous, rating: undefined }));
                  }}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                >
                  <Star
                    className={`w-6 h-6 transition-colors ${
                      star <= (hoverRating || newReviewRating)
                        ? 'fill-primary text-primary'
                        : 'text-muted-foreground'
                    }`}
                  />
                </button>
              ))}
            </div>
            {reviewFieldErrors.rating && <p className="text-xs text-destructive">{reviewFieldErrors.rating}</p>}
            <Textarea
              placeholder="Share your experience about this property..."
              value={newReviewText}
              onChange={(e) => {
                setNewReviewText(e.target.value);
                if (e.target.value.trim()) {
                  setReviewFieldErrors(previous => ({ ...previous, comment: undefined }));
                }
              }}
              aria-required="true"
              aria-invalid={Boolean(reviewFieldErrors.comment)}
              className={`resize-none bg-white ${
                reviewFieldErrors.comment
                  ? 'border-destructive ring-1 ring-destructive'
                  : newReviewText.trim()
                    ? 'border-primary ring-1 ring-primary/30'
                    : ''
              }`}
              rows={3}
            />
            {reviewFieldErrors.comment && <p className="text-xs text-destructive">{reviewFieldErrors.comment}</p>}
            <Button
              onClick={handleSubmitReview}
              disabled={isSubmittingReview}
              className="gap-2 bg-primary text-white hover:bg-primary/90"
            >
              <Send className="w-4 h-4" /> {isSubmittingReview ? 'Saving...' : 'Submit Review'}
            </Button>
          </div>
          ) : (
            <p className="text-sm text-muted-foreground">Reviews are available for posted properties.</p>
          )}

          {/* Review List */}
          <div className="space-y-4">
            {isLoadingReviews ? (
              <p className="text-sm text-muted-foreground">Loading reviews...</p>
            ) : reviewLoadError ? (
              <div role="alert" className="rounded-xl border border-border p-4 text-sm text-muted-foreground flex flex-col items-start gap-3">
                <p>{reviewLoadError}</p>
                <Button variant="outline" size="sm" onClick={retryLoadPropertyReviews}>
                  Try again
                </Button>
              </div>
            ) : reviews.length === 0 ? (
              <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                No reviews yet. Be the first to review this property.
              </p>
            ) : reviews.map((review) => (
              <div key={review.id} className="bg-card rounded-xl border border-border p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar className="w-9 h-9">
                      <AvatarImage src={review.avatar} />
                      <AvatarFallback className="bg-muted text-sm">
                        {review.userName.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-sm text-foreground">{review.userName}</p>
                      <p className="text-xs text-muted-foreground">{review.date}</p>
                    </div>
                  </div>
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${s <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">{review.comment}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Comments Tab */}
      {activeTab === 'comments' && (
        <div className="space-y-4">
          {/* Write Comment */}
          <div className="flex gap-2">
            <Textarea
              placeholder="Ask a question or leave a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              className="resize-none flex-1"
              rows={2}
            />
            <Button
              onClick={handleSubmitComment}
              disabled={isSubmittingComment || !newComment.trim()}
              size="icon"
              aria-label={isSubmittingComment ? 'Posting comment' : 'Post comment'}
              className="self-end h-10 w-10"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>

          {/* Comment List */}
          {isLoadingComments ? (
            <p className="text-sm text-muted-foreground">Loading comments...</p>
          ) : commentsError ? (
            <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-border p-4 text-sm text-muted-foreground">
              <p>{commentsError}</p>
              <Button variant="outline" size="sm" onClick={retryLoadPropertyComments}>Try again</Button>
            </div>
          ) : comments.length === 0 ? (
            <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">No comments yet.</p>
          ) : comments.map((comment) => (
            <div key={comment.id} className="bg-card rounded-xl border border-border p-4 space-y-2">
              <div className="flex items-center gap-3">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={comment.avatar} />
                  <AvatarFallback className="bg-muted text-xs">
                    {comment.userName.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium text-sm text-foreground">{comment.userName}</p>
                  <p className="text-xs text-muted-foreground">{comment.date}</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">{comment.text}</p>
            </div>
          ))}
        </div>
      )}

      {/* Report Tab */}
      {activeTab === 'report' && (
        <div className="bg-card rounded-xl border border-border p-4 space-y-4">
          <h4 className="font-medium text-foreground flex items-center gap-2">
            <Flag className="w-4 h-4 text-destructive" />
            Report this listing
          </h4>
          <p className="text-sm text-muted-foreground">
            If you believe this listing violates our policies, please let us know.
          </p>
          <div className="space-y-2">
            {REPORT_REASONS.map((reason) => (
              <button
                key={reason}
                onClick={() => setSelectedReason(reason)}
                className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors ${
                  selectedReason === reason
                    ? 'border-primary bg-primary/5 text-primary font-medium'
                    : 'border-border text-foreground hover:bg-muted'
                }`}
              >
                {reason}
              </button>
            ))}
          </div>
          <Textarea
            placeholder="Additional details (optional)..."
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            className="resize-none"
            rows={3}
          />
          <Button onClick={handleReport} disabled={isSubmittingReport} variant="destructive" className="w-full gap-2">
            <Flag className="w-4 h-4" /> Submit Report
          </Button>
        </div>
      )}
    </div>
  );
};

export default PropertyReviewSection;
