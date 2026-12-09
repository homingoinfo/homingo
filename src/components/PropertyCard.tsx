import { useNavigate } from 'react-router-dom';
import { Heart, MapPin, Bed, Bath, Square, Star, Zap, Sparkles, User, Eye, ArrowRight, Home } from 'lucide-react';
import { Property } from '@/types/property';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSavedProperties } from '@/contexts/SavedPropertiesContext';
import { useToast } from '@/hooks/use-toast';
import { formatCityName } from '@/lib/locations';

const AIImageViewer = lazy(() => import('./AIImageViewer'));

interface PropertyCardProps {
  property: Property;
  onSave?: (id: string) => void;
  showFeaturedBadge?: boolean;
  isBoosted?: boolean;
  prioritizeImage?: boolean;
}

const PropertyCard = ({ property, onSave, showFeaturedBadge = false, isBoosted = false, prioritizeImage = false }: PropertyCardProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const { savedIds, pendingIds, isLoading: isLoadingSaved, storageMode, toggleSaved } = useSavedProperties();
  const [showAIViewer, setShowAIViewer] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isCardHovered, setIsCardHovered] = useState(false);
  const imageTouchStartX = useRef<number | null>(null);
  const suppressImageClickUntil = useRef(0);
  const imageUrls = useMemo(() => {
    const listingImages = property.images?.filter(Boolean) ?? [];
    return listingImages.length > 0 ? listingImages : property.image ? [property.image] : [];
  }, [property.image, property.images]);
  const ownerProfileQuery = useQuery({
    queryKey: ['property-owner-profile', property.userId],
    queryFn: async () => {
      try {
        if (!property.userId) throw new Error('Owner ID is required to fetch the property profile.');

        const { data, error } = await supabase
          .from('profiles')
          .select('name, avatar_url')
          .eq('user_id', property.userId)
          .maybeSingle();

        if (error) throw error;
        return data;
      } catch (error) {
        console.error(`Error fetching owner profile for property ${property.id}:`, error);
        throw error;
      }
    },
    enabled: Boolean(property.userId),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const ownerProfile = ownerProfileQuery.data;

  const formatPrice = (price: number) => {
    if (price >= 10000000) {
      return `₹${(price / 10000000).toFixed(1)} Cr`;
    } else if (price >= 100000) {
      return `₹${(price / 100000).toFixed(1)} L`;
    }
    return `₹${price.toLocaleString('en-IN')}`;
  };

  const getBadgeText = () => {
    const propertyType = property.propertyType?.trim().toLowerCase();
    if (propertyType === 'roommate') {
      const posterGender = property.tenantType?.trim().toLowerCase();
      if (posterGender === 'male') return 'Male · Need roommate';
      if (posterGender === 'female') return 'Female · Need roommate';
      return 'Need roommate';
    }
    if (propertyType === 'pg') {
      const tenantType = property.tenantType?.trim().toLowerCase().replace(/[\s-]+/g, '_');
      if (tenantType === 'boys' || tenantType === 'male') return 'Boys PG';
      if (tenantType === 'girls' || tenantType === 'female') return 'Girls PG';
      if (tenantType === 'co_living') return 'Co-living';
      return 'PG';
    }
    if (property.type === 'BHK' && property.bhk) {
      return `${property.bhk}BHK`;
    }
    if (propertyType === 'plot') return 'Plot/Land';
    return property.type;
  };

  const getTypeBadgeClassName = () => {
    switch (property.propertyType?.trim().toLowerCase()) {
      case 'roommate':
        return 'border-primary bg-primary text-primary-foreground';
      case 'pg':
        return 'border-primary bg-primary text-primary-foreground';
      case 'commercial':
        return 'border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-100';
      case 'plot':
        return 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100';
      case 'hotel':
        return 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100';
      default:
        return 'border-border bg-card/95 text-foreground';
    }
  };

  const isSaved = savedIds.has(property.id);
  const isSaving = isLoadingSaved || pendingIds.has(property.id);
  const availableDate = property.availableDate && Number.isFinite(Date.parse(property.availableDate))
    ? new Date(property.availableDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    : null;

  useEffect(() => {
    setCurrentImageIndex(0);
  }, [imageUrls, property.id]);

  useEffect(() => {
    if (!isCardHovered || imageUrls.length < 2) return;

    let timer: number | undefined;
    let firstSlide = true;
    const scheduleNextSlide = () => {
      const delay = firstSlide
        ? 1200
        : 2500 + Math.floor(Math.random() * 2500);
      firstSlide = false;
      timer = window.setTimeout(() => {
        if (!document.hidden) {
          setCurrentImageIndex((current) => (current + 1) % imageUrls.length);
        }
        scheduleNextSlide();
      }, delay);
    };
    scheduleNextSlide();

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [imageUrls.length, isCardHovered, property.id]);

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!user) {
      navigate('/auth');
      return;
    }

    try {
      await toggleSaved(property.id);
      onSave?.(property.id);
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

  const handleClick = () => {
    navigate(`/property/${property.id}`, { state: { property } });
  };

  const handleImageTouchStart = (event: React.TouchEvent<HTMLButtonElement>) => {
    if (imageUrls.length < 2 || event.touches.length !== 1) return;
    imageTouchStartX.current = event.touches[0].clientX;
  };

  const handleImageTouchEnd = (event: React.TouchEvent<HTMLButtonElement>) => {
    const startX = imageTouchStartX.current;
    imageTouchStartX.current = null;
    if (startX === null || imageUrls.length < 2 || event.changedTouches.length !== 1) return;

    const distance = startX - event.changedTouches[0].clientX;
    if (Math.abs(distance) < 40) return;

    setCurrentImageIndex((index) => (index + (distance > 0 ? 1 : -1) + imageUrls.length) % imageUrls.length);
    suppressImageClickUntil.current = Date.now() + 500;
  };

  const handleImageClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (Date.now() < suppressImageClickUntil.current) {
      event.preventDefault();
      suppressImageClickUntil.current = 0;
      return;
    }
    handleClick();
  };

  const handleCardClick = (event: React.MouseEvent<HTMLElement>) => {
    if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea')) return;
    handleClick();
  };

  const handleAIClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowAIViewer(true);
  };

  // Determine top badge offset based on what badges are shown
  const getTypeBadgeTopClass = () => {
    if (isBoosted && (showFeaturedBadge || property.isFeatured)) return 'top-[5.5rem]';
    if (isBoosted || showFeaturedBadge || property.isFeatured) return 'top-12';
    return 'top-3';
  };

  return (
    <>
      <article
        onClick={handleCardClick}
        onMouseEnter={() => setIsCardHovered(true)}
        onMouseLeave={() => setIsCardHovered(false)}
        className={`group cursor-pointer bg-card rounded-xl overflow-hidden border border-border shadow-card hover:border-primary/30 hover:shadow-card-hover transition-[box-shadow,border-color] duration-200 ${
          isBoosted ? 'border-primary/40' : ''
        }`}
      >
      {/* Image Container */}
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <button
          type="button"
          onClick={handleImageClick}
          onTouchStart={handleImageTouchStart}
          onTouchEnd={handleImageTouchEnd}
          onTouchCancel={() => { imageTouchStartX.current = null; }}
          aria-label={`View details for ${property.title}`}
          className="absolute inset-0 z-0 h-full w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          style={{ touchAction: 'pan-y' }}
        >
          {imageUrls.length > 0 ? (
            <div
              aria-hidden="true"
              className="flex h-full w-full transition-transform duration-700 ease-in-out motion-reduce:transition-none"
              style={{ transform: `translateX(-${currentImageIndex * 100}%)` }}
            >
              {imageUrls.map((imageUrl, index) => (
                <img
                  key={`${imageUrl}-${index}`}
                  src={imageUrl}
                  alt=""
                  loading={index === currentImageIndex && prioritizeImage ? 'eager' : 'lazy'}
                  fetchPriority={index === currentImageIndex && prioritizeImage ? 'high' : undefined}
                  decoding={index === currentImageIndex && prioritizeImage ? 'sync' : 'async'}
                  className="h-full w-full flex-none object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                />
              ))}
            </div>
          ) : (
            <div
              role="img"
              aria-label="No property photo"
              className="flex h-full w-full items-center justify-center bg-secondary text-primary/55"
            >
              <Home className="h-10 w-10" aria-hidden="true" />
            </div>
          )}
        </button>
        
        {/* Boost Badge */}
        {isBoosted && (
          <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary text-primary-foreground shadow-sm">
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span className="text-xs font-semibold">Boosted</span>
          </div>
        )}
        
        {/* Featured Star Badge */}
        {(showFeaturedBadge || property.isFeatured) && (
          <div className={`pointer-events-none absolute ${isBoosted ? 'top-12' : 'top-3'} left-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 text-amber-900 border border-amber-200`}>
            <Star className="w-3.5 h-3.5 fill-white" />
            <span className="text-xs font-semibold">Featured</span>
          </div>
        )}

        {/* Property Type Badge with Color */}
        <span className={`pointer-events-none absolute ${getTypeBadgeTopClass()} left-3 z-10 px-2.5 py-1 rounded-md border text-xs font-semibold ${getTypeBadgeClassName()}`}>
          {getBadgeText()}
        </span>

        {/* Save Button */}
        <button
          onClick={handleSave}
          disabled={isSaving}
          aria-label={isSaved ? 'Remove from saved properties' : 'Save property'}
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full border border-border bg-card/95 flex items-center justify-center hover:bg-card transition-colors"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isSaved ? 'fill-destructive text-destructive' : 'text-muted-foreground'
            }`}
          />
        </button>

        {/* AI Viewer Button */}
        {property.image && <button
          onClick={handleAIClick}
          className="absolute top-3 right-12 z-10 w-8 h-8 rounded-full border border-border bg-card/95 flex items-center justify-center hover:border-primary/40 transition-colors shadow-sm"
          title="AI Property Insights"
        >
          <Sparkles className="w-4 h-4 text-primary" />
        </button>}

        {/* Price Tag */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 px-3 py-1.5 rounded-md bg-card/95 border border-border shadow-sm">
          <span className="text-foreground font-semibold">
            {formatPrice(property.price)}{property.priceUnit === 'mo' ? '/mo' : ''}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="mb-2 truncate font-semibold text-foreground">
          <button type="button" onClick={handleClick} className="text-left hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {property.title}
          </button>
        </h3>
        <div className="flex items-center gap-1 text-muted-foreground text-sm mb-3">
          <MapPin className="w-4 h-4 text-primary flex-shrink-0" />
          <span className="truncate">{property.location}, {formatCityName(property.city)}</span>
        </div>

        {/* Features */}
        <div className="flex items-center justify-start gap-3 text-sm text-muted-foreground">
          {property.bedrooms > 0 && (
            <div className="flex items-center gap-1">
              <Bed className="w-4 h-4 flex-shrink-0" />
              <span>{property.bedrooms}</span>
            </div>
          )}
          {property.bathrooms > 0 && (
            <div className="flex items-center gap-1">
              <Bath className="w-4 h-4 flex-shrink-0" />
              <span>{property.bathrooms}</span>
            </div>
          )}
          {property.sqft > 0 && (
            <div className="flex items-center gap-1">
              <Square className="w-4 h-4 flex-shrink-0" />
              <span>{property.sqft.toLocaleString('en-IN')} sqft</span>
            </div>
          )}
          {property.viewsCount !== undefined && (
            <div className="flex items-center gap-1">
              <Eye className="w-4 h-4 flex-shrink-0" />
              <span>{property.viewsCount.toLocaleString()} views</span>
            </div>
          )}
        </div>
        {availableDate && (
          <p className="mt-2 text-xs text-muted-foreground">
            Available from <span className="font-medium text-foreground">{availableDate}</span>
          </p>
        )}

        {/* Owner and details action */}
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
          <div className="flex items-center gap-2">
            {ownerProfile?.avatar_url ? (
              <img src={ownerProfile.avatar_url} alt="Owner" loading="lazy" decoding="async" className="w-6 h-6 rounded-full object-cover" />
            ) : (
              <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                <User className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
            )}
            <span className="text-xs text-muted-foreground truncate max-w-[100px]">
              {ownerProfile?.name || 'Owner'}
            </span>
          </div>
          <button type="button" onClick={handleClick} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
            View details <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      </article>

      {/* AI Image Viewer Modal */}
      {showAIViewer && (
        <Suspense fallback={null}>
          <AIImageViewer
            property={property}
            imageUrl={property.image}
            isOpen={showAIViewer}
            onClose={() => setShowAIViewer(false)}
          />
        </Suspense>
      )}
    </>
  );
};

export default PropertyCard;
