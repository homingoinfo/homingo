import { useState, useEffect, useMemo } from 'react';
import PropertyCard from './PropertyCard';
import { Property } from '@/types/property';
import Pagination from './Pagination';
import { useBoostedUsers } from '@/hooks/useBoostedUsers';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Megaphone, ExternalLink } from 'lucide-react';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';

interface FeaturedPropertiesProps {
  properties: Property[];
  onFeaturedPropertyIdsChange?: (ids: string[]) => void;
}

type Promotion = {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  image_urls: string[] | null;
  link_url: string | null;
  placement: string;
  row_position: number | null;
  column_position: number | null;
  display_order: number;
};

const PromotionCard = ({ promo }: { promo: Promotion }) => {
  const images = promo.image_urls?.length ? promo.image_urls : promo.image_url ? [promo.image_url] : [];

  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-card shadow-card transition-colors hover:border-primary/30 group">
      {images.length ? (
        <Carousel opts={{ loop: images.length > 1 }} className="w-full">
          <CarouselContent>
            {images.map((image, index) => (
              <CarouselItem key={`${image}-${index}`}>
                <img
                  src={image}
                  alt={`${promo.title} image ${index + 1}`}
                  loading="lazy"
                  decoding="async"
                  className="h-48 w-full object-cover"
                />
              </CarouselItem>
            ))}
          </CarouselContent>
          {images.length > 1 && (
            <>
              <CarouselPrevious className="left-2" />
              <CarouselNext className="right-2" />
            </>
          )}
        </Carousel>
      ) : (
        <div className="flex h-48 items-center justify-center bg-muted">
          <Megaphone className="h-9 w-9 text-muted-foreground" />
        </div>
      )}
      <div className="absolute left-2 top-2">
        <Badge className="gap-1 bg-primary text-xs font-bold text-primary-foreground">
          <Megaphone className="h-3 w-3" /> Promoted
        </Badge>
      </div>
      <div className="p-4">
        <h3 className="line-clamp-1 font-bold text-foreground">{promo.title}</h3>
        {promo.description && (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{promo.description}</p>
        )}
        {promo.link_url && (
          <a
            href={promo.link_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Learn More <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
};

const FeaturedProperties = ({ properties, onFeaturedPropertyIdsChange }: FeaturedPropertiesProps) => {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;
  const { isUserBoosted } = useBoostedUsers();
  const [featuredPropertyIds, setFeaturedPropertyIds] = useState<Set<string>>(new Set());
  const [featuredOrder, setFeaturedOrder] = useState<Map<string, number>>(new Map());
  const [premiumUserIds, setPremiumUserIds] = useState<Set<string>>(new Set());
  const [promotions, setPromotions] = useState<Promotion[]>([]);

  useEffect(() => {
    setCurrentPage(1);
  }, [properties]);

  useEffect(() => {
    const fetchFeatured = async () => {
      const [featRes, premRes, promoRes] = await Promise.all([
        supabase.from('featured_properties').select('property_id, display_order').eq('is_active', true).order('display_order', { ascending: true }),
        supabase.from('premium_orders').select('user_id').eq('status', 'paid'),
        supabase.from('admin_promotions').select('id, title, description, image_url, image_urls, link_url, placement, row_position, column_position, display_order').eq('is_active', true).eq('placement', 'homepage_featured').order('display_order', { ascending: true }),
      ]);

      if (featRes.data) {
        setFeaturedPropertyIds(new Set(featRes.data.map(f => f.property_id)));
        const orderMap = new Map<string, number>();
        featRes.data.forEach(f => orderMap.set(f.property_id, f.display_order));
        setFeaturedOrder(orderMap);
      }

      if (premRes.data) {
        const activePremium = premRes.data.map(p => p.user_id);
        setPremiumUserIds(new Set(activePremium));
      }

      if (promoRes.data) {
        setPromotions(promoRes.data as Promotion[]);
      }
    };
    fetchFeatured();
  }, []);

  const eligibleProperties = useMemo(
    () => properties.filter((property) =>
      featuredPropertyIds.has(property.id) ||
      (property.userId ? premiumUserIds.has(property.userId) : false)
    ),
    [properties, featuredPropertyIds, premiumUserIds]
  );

  useEffect(() => {
    onFeaturedPropertyIdsChange?.(eligibleProperties.map((property) => property.id));
  }, [eligibleProperties, onFeaturedPropertyIdsChange]);

  const sortedProperties = [...eligibleProperties].sort((a, b) => {
    const aFeatured = featuredPropertyIds.has(a.id);
    const bFeatured = featuredPropertyIds.has(b.id);
    const aPremium = a.userId ? premiumUserIds.has(a.userId) : false;
    const bPremium = b.userId ? premiumUserIds.has(b.userId) : false;

    if (aFeatured && !bFeatured) return -1;
    if (!aFeatured && bFeatured) return 1;
    if (aFeatured && bFeatured) {
      return (featuredOrder.get(a.id) || 0) - (featuredOrder.get(b.id) || 0);
    }

    if (aPremium && !bPremium) return -1;
    if (!aPremium && bPremium) return 1;
    if (aPremium && bPremium) {
      return a.title.localeCompare(b.title);
    }

    return 0;
  });

  const totalPages = Math.ceil(sortedProperties.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const visibleProperties = sortedProperties.slice(startIndex, startIndex + itemsPerPage);

  // Insert promotions at their specified positions in the grid
  const buildGridItems = () => {
    const items: Array<{ type: 'property'; data: Property; index: number } | { type: 'promo'; data: Promotion }> = [];
    let propIdx = 0;

    // On first page, insert promos at their column positions
    if (currentPage === 1 && promotions.length > 0) {
      const maxSlots = visibleProperties.length + promotions.length;
      let promoIdx = 0;

      for (let slot = 0; slot < maxSlots && (propIdx < visibleProperties.length || promoIdx < promotions.length); slot++) {
        // Check if any promo targets this slot (0-indexed column position)
        const promoForSlot = promotions.find(
          (p, i) => i === promoIdx && ((p.column_position || 1) - 1 + ((p.row_position || 1) - 1) * 4) === slot
        );

        if (promoForSlot) {
          items.push({ type: 'promo', data: promoForSlot });
          promoIdx++;
        } else if (propIdx < visibleProperties.length) {
          items.push({ type: 'property', data: visibleProperties[propIdx], index: propIdx });
          propIdx++;
        }
      }

      // Add remaining properties
      while (propIdx < visibleProperties.length) {
        items.push({ type: 'property', data: visibleProperties[propIdx], index: propIdx });
        propIdx++;
      }

      // Add remaining promos that didn't fit positionally
      while (promoIdx < promotions.length) {
        // Insert at beginning (position 0)
        items.splice(promoIdx, 0, { type: 'promo', data: promotions[promoIdx] });
        promoIdx++;
      }
    } else {
      visibleProperties.forEach((p, i) => items.push({ type: 'property', data: p, index: i }));
    }

    return items;
  };

  const gridItems = buildGridItems();

  if (!sortedProperties.length && !promotions.length) return null;

  return (
    <section className="py-6">
      <div className="mb-6">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">Featured listings</h2>
        <p className="mt-1 text-sm text-muted-foreground">Selected listings and current promotions.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 lg:gap-6">
        {gridItems.map((item) => {
          if (item.type === 'promo') {
            return (
              <div key={`promo-${item.data.id}`}>
                <PromotionCard promo={item.data} />
              </div>
            );
          }
          return (
            <div key={item.data.id}>
              <PropertyCard
                property={item.data}
                isBoosted={item.data.userId ? isUserBoosted(item.data.userId) : false}
                showFeaturedBadge={featuredPropertyIds.has(item.data.id) || (item.data.userId ? premiumUserIds.has(item.data.userId) : false)}
                prioritizeImage={item.index === 0}
              />
            </div>
          );
        })}
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />
    </section>
  );
};

export default FeaturedProperties;
