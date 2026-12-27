import { useNavigate } from 'react-router-dom';
import { Heart, MapPin, Bed, Bath, Square, Star, Zap, Sparkles, User, Eye } from 'lucide-react';
import { Property } from '@/types/property';
import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSavedProperties } from '@/contexts/SavedPropertiesContext';
import { useToast } from '@/hooks/use-toast';

const AIImageViewer = lazy(() => import('./AIImageViewer'));

interface PropertyCardProps {
  property: Property;
  onSave?: (id: string) => void;
  showFeaturedBadge?: boolean;
  isBoosted?: boolean;
  priority?: boolean;
}

const PropertyCard = ({ property, onSave, showFeaturedBadge = false, isBoosted = false, priority = false }: PropertyCardProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const { savedIds, pendingIds, isLoading: isLoadingSaved, storageMode, toggleSaved } = useSavedProperties();
  const cardRef = useRef<HTMLDivElement>(null);
  const [showAIViewer, setShowAIViewer] = useState(false);
  const [ownerProfile, setOwnerProfile] = useState<{ name: string | null; avatar_url: string | null } | null>(null);

  useEffect(() => {
    if (!property.userId) {
      setOwnerProfile(null);
      return;
    }

    const userId = property.userId;
    let active = true;
    const loadOwnerProfile = () => {
      void supabase
        .from('profiles')
        .select('name, avatar_url')
        .eq('user_id', userId)
        .maybeSingle()
        .then(({ data, error }) => {
          if (error) {
            console.error('Error fetching property owner profile:', error);
            return;
          }
          if (active && data) setOwnerProfile(data);
        })
        .catch((error: unknown) => {
          console.error('Error fetching property owner profile:', error);
        });
    };

    const card = cardRef.current;
    if (!card || !('IntersectionObserver' in window)) {
      loadOwnerProfile();
      return () => { active = false; };
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        loadOwnerProfile();
      }
    }, { rootMargin: '200px' });
    observer.observe(card);

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [property.userId]);

  const formatPrice = (price: number) => {
    if (price >= 10000000) {
      return `₹${(price / 10000000).toFixed(1)} Cr`;
    } else if (price >= 100000) {
      return `₹${(price / 100000).toFixed(1)} L`;
    }
    return `₹${price.toLocaleString('en-IN')}`;
  };

  const getBadgeText = () => {
    if (property.propertyType?.toLowerCase() === 'roommate') {
      const posterGender = property.tenantType?.trim().toLowerCase();
      if (posterGender === 'male') return 'Male · Need roommate';
      if (posterGender === 'female') return 'Female · Need roommate';
      return 'Need roommate';
    }
    if (property.type === 'BHK' && property.bhk) {
      return `${property.bhk}BHK`;
    }
    return property.type;
  };

  const isSaved = savedIds.has(property.id);
  const isSaving = isLoadingSaved || pendingIds.has(property.id);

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
    <div
      ref={cardRef}
      onClick={handleClick}
      className={`group bg-card rounded-lg overflow-hidden border border-border/80 shadow-card hover:border-primary/30 hover:shadow-card-hover transition-[box-shadow,border-color] duration-200 cursor-pointer ${
        isBoosted ? 'border-primary/40' : ''
      }`}
    >
      {/* Image Container */}
      <div className="relative aspect-[4/3] overflow-hidden">
        <img
          src={property.image}
          alt={property.title}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          className="w-full h-full object-cover"
        />
        
        {/* Boost Badge */}
        {isBoosted && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary text-primary-foreground shadow-sm">
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span className="text-xs font-semibold">Boosted</span>
          </div>
        )}
        
        {/* Featured Star Badge */}
        {(showFeaturedBadge || property.isFeatured) && (
          <div className={`absolute ${isBoosted ? 'top-12' : 'top-3'} left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 text-amber-900 border border-amber-200`}>
            <Star className="w-3.5 h-3.5 fill-white" />
            <span className="text-xs font-semibold">Featured</span>
          </div>
        )}

        {/* Property Type Badge with Color */}
        <span className={`absolute ${getTypeBadgeTopClass()} left-3 px-2.5 py-1 rounded-md border text-xs font-semibold ${
          property.propertyType?.toLowerCase() === 'roommate'
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border bg-card/95 text-foreground'
        }`}>
          {getBadgeText()}
        </span>

        {/* Save Button */}
        <button
          onClick={handleSave}
          disabled={isSaving}
          aria-label={isSaved ? 'Remove from saved properties' : 'Save property'}
          className="absolute top-3 right-3 w-8 h-8 rounded-full border border-border bg-card/95 flex items-center justify-center hover:bg-card transition-colors"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isSaved ? 'fill-destructive text-destructive' : 'text-muted-foreground'
            }`}
          />
        </button>

        {/* AI Viewer Button */}
        <button
          onClick={handleAIClick}
          className="absolute top-3 right-12 w-8 h-8 rounded-full border border-border bg-card/95 flex items-center justify-center hover:border-primary/40 transition-colors shadow-sm"
          title="AI Property Insights"
        >
          <Sparkles className="w-4 h-4 text-primary" />
        </button>

        {/* Price Tag */}
        <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-md bg-card/95 border border-border shadow-sm">
          <span className="text-foreground font-semibold">
            {formatPrice(property.price)}{property.priceUnit === 'mo' ? '/mo' : ''}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="font-semibold text-foreground truncate mb-2 group-hover:text-primary transition-colors">
          {property.title}
        </h3>
        <div className="flex items-center gap-1 text-muted-foreground text-sm mb-3">
          <MapPin className="w-4 h-4 text-primary flex-shrink-0" />
          <span className="truncate">{property.location}, {property.city}</span>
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
          <div className="flex items-center gap-1">
            <Square className="w-4 h-4 flex-shrink-0" />
            <span>{property.sqft} sqft</span>
          </div>
          {property.viewsCount !== undefined && (
            <div className="flex items-center gap-1">
              <Eye className="w-4 h-4 flex-shrink-0" />
              <span>{property.viewsCount.toLocaleString()} views</span>
            </div>
          )}
        </div>

        {/* Owner & Rating */}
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
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star key={star} className={`w-3 h-3 ${star <= 4 ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30'}`} />
            ))}
            <span className="text-xs text-muted-foreground ml-1">4.0</span>
          </div>
        </div>
      </div>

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
    </div>
  );
};

export default PropertyCard;
