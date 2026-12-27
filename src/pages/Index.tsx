import { lazy, Suspense, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '@/components/Header';
import SearchFilters from '@/components/SearchFilters';
import LocationProperties from '@/components/LocationProperties';
import FeaturedProperties from '@/components/FeaturedProperties';
import PropertyGrid from '@/components/PropertyGrid';
import PropertyCard from '@/components/PropertyCard';
import PropertyCardSkeleton from '@/components/PropertyCardSkeleton';
import Footer from '@/components/Footer';
import MobileNav from '@/components/MobileNav';
import MobileViewTabs from '@/components/MobileViewTabs';
import { useIsMobile } from '@/hooks/use-mobile';

import { properties as staticProperties } from '@/data/properties';
import { useProperties } from '@/hooks/useProperties';
import { PropertySortOption, SearchFilters as SearchFiltersType, Property } from '@/types/property';
import { useToast } from '@/hooks/use-toast';

const MapView = lazy(() => import('@/components/MapView'));

// Calculate distance between two coordinates in km (Haversine formula)
const getDistanceFromLatLonInKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371; // Radius of the earth in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const Index = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('home');
  const [activeView, setActiveView] = useState<'nearby' | 'map' | 'area'>('nearby');
  const [selectedMapPropertyId, setSelectedMapPropertyId] = useState<string>();
  const isMobile = useIsMobile();
  const [sortBy, setSortBy] = useState<PropertySortOption>('relevance');
  
  // Fetch properties from Supabase
  const { properties: dbProperties, isLoading, refetch } = useProperties();
  
  // Combine static properties with database properties
  const allProperties = useMemo(() => {
    return [...dbProperties, ...staticProperties];
  }, [dbProperties]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === 'home') {
      setActiveView('nearby');
      navigate('/');
    } else if (tab === 'messaging') navigate('/messages');
    else if (tab === 'notifications') navigate('/notifications');
    else if (tab === 'saved') navigate('/saved');
  };
  const [filters, setFilters] = useState<SearchFiltersType>({
    location: '',
    bhkType: 'All',
    propertyType: 'All',
    tenantType: 'All',
    nearMe: false,
  });
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const filteredProperties = useMemo(() => {
    const filtered = allProperties.filter((property) => {
      // Filter by "Near Me" - 5km radius
      if (filters.nearMe && userLocation && property.coordinates) {
        const distance = getDistanceFromLatLonInKm(
          userLocation.lat,
          userLocation.lng,
          property.coordinates.lat,
          property.coordinates.lng
        );
        if (distance > 5) return false;
      }

      // Filter by location/city
      if (filters.location && !filters.nearMe) {
        const locationMatch = 
          property.city.toLowerCase().includes(filters.location.toLowerCase()) ||
          property.location.toLowerCase().includes(filters.location.toLowerCase());
        if (!locationMatch) return false;
      }
      
      // Filter by BHK type
      if (filters.bhkType && filters.bhkType !== 'All') {
        const bhkNum = parseInt(filters.bhkType);
        if (!isNaN(bhkNum) && property.bhk !== bhkNum) {
          return false;
        }
      }
      
      // Filter by property type
      if (filters.propertyType !== 'All' && property.type !== filters.propertyType) {
        return false;
      }
      
      return true;
    });

    // Apply sorting
    const sorted = [...filtered];
    switch (sortBy) {
      case 'price-low':
        sorted.sort((a, b) => a.price - b.price);
        break;
      case 'price-high':
        sorted.sort((a, b) => b.price - a.price);
        break;
      case 'newest':
        sorted.sort((a, b) => {
          const dateA = a.postedDate ? new Date(a.postedDate).getTime() : 0;
          const dateB = b.postedDate ? new Date(b.postedDate).getTime() : 0;
          return dateB - dateA;
        });
        break;
      case 'available':
        sorted.sort((a, b) => {
          const dateA = a.availableDate ? new Date(a.availableDate).getTime() : Infinity;
          const dateB = b.availableDate ? new Date(b.availableDate).getTime() : Infinity;
          return dateA - dateB;
        });
        break;
      default:
        break; // relevance — keep original order
    }

    return sorted;
  }, [filters, userLocation, allProperties, sortBy]);

  const featuredProperties = useMemo(
    () => filteredProperties.filter((p) => p.isFeatured),
    [filteredProperties]
  );

  const locationProperties = useMemo(() => {
    if (filters.location || (filters.nearMe && userLocation)) return filteredProperties;
    return filteredProperties.filter((p) => p.city === 'Bangalore');
  }, [filters.location, filters.nearMe, userLocation, filteredProperties]);

  const handleNearMeToggle = useCallback((enabled: boolean) => {
    if (enabled && !userLocation) {
      setIsLocating(true);
      
      if (!navigator.geolocation) {
        setIsLocating(false);
        setFilters((prev) => ({ ...prev, nearMe: false }));
        toast({
          title: 'Geolocation not supported',
          description: 'Your browser does not support geolocation',
          variant: 'destructive',
        });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setUserLocation({ lat: latitude, lng: longitude });
          setIsLocating(false);
          toast({ title: '📍 Showing nearby properties' });
        },
        (error) => {
          console.error('Geolocation error:', error.code, error.message);
          setIsLocating(false);
          setFilters((prev) => ({ ...prev, nearMe: false }));
          
          toast({
            title: 'Location access failed',
            description: 'Please enable location access',
            variant: 'destructive',
          });
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
      );
    }
  }, [toast, userLocation]);

  const handleSearch = () => {
    toast({
      title: 'Searching...',
      description: `Found ${filteredProperties.length} properties`,
    });
  };

  return (
    <div className="min-h-screen bg-background pb-16 md:pb-0">
      <Header activeTab={activeTab} onTabChange={handleTabChange} onPropertyAdded={refetch} />
      <SearchFilters
        filters={filters}
        onFilterChange={setFilters}
        onSearch={handleSearch}
        onNearMeToggle={handleNearMeToggle}
        isLocating={isLocating}
        activeView={activeView}
        onViewChange={setActiveView}
        sortBy={sortBy}
        onSortChange={setSortBy}
      />

      <main className="container mx-auto px-4 pt-2 pb-6">
        <div className="mb-3 hidden justify-end sm:flex">
          <p className="text-sm text-muted-foreground">
            {filteredProperties.length} {filteredProperties.length === 1 ? 'listing' : 'listings'}
          </p>
        </div>

        {/* Mobile/Tablet View Tabs */}
        <div className="lg:hidden">
          <MobileViewTabs activeView={activeView} onViewChange={setActiveView} />
        </div>

        {/* Map View */}
        {activeView === 'map' && (
          <div className="h-[calc(100vh-280px)] min-h-[320px] mb-6 lg:flex lg:gap-4 lg:h-[75vh]">
            <div
              className="hidden lg:block lg:w-1/2 overflow-y-auto pr-2 space-y-4"
              onScroll={(event) => {
                const list = event.currentTarget;
                const listBounds = list.getBoundingClientRect();
                const visibleCard = Array.from(
                  list.querySelectorAll<HTMLElement>('[data-property-id]')
                ).find((card) => {
                  const cardBounds = card.getBoundingClientRect();
                  return cardBounds.bottom > listBounds.top && cardBounds.top < listBounds.bottom;
                });
                setSelectedMapPropertyId(visibleCard?.dataset.propertyId);
              }}
            >
              {filteredProperties.length > 0 ? (
                filteredProperties.map((property, index) => (
                  <div key={property.id} data-property-id={property.id}>
                    <PropertyCard property={property} priority={index === 0} />
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  No properties found
                </div>
              )}
            </div>
            <div className="h-full w-full rounded-xl overflow-hidden lg:w-1/2">
              <Suspense fallback={<div role="status" className="h-full animate-pulse rounded-xl bg-muted" />}>
                <MapView
                  properties={filteredProperties}
                  propertyCount={filteredProperties.length}
                  userLocation={userLocation}
                  showNearMe={filters.nearMe}
                  selectedPropertyId={selectedMapPropertyId}
                  onBadgeClick={() => setActiveView('nearby')}
                />
              </Suspense>
            </div>
          </div>
        )}

        {/* Nearby View */}
        {activeView === 'nearby' && (
          <>
            {/* Mobile: single column */}
            <div className="lg:hidden space-y-4">
              {filteredProperties.length > 0 ? (
                filteredProperties.slice(0, 12).map((property, index) => (
                  <PropertyCard key={property.id} property={property} priority={index === 0} />
                ))
              ) : isLoading ? (
                Array.from({ length: 4 }, (_, index) => <PropertyCardSkeleton key={index} />)
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  No properties found nearby
                </div>
              )}
            </div>
            {/* Desktop: grid */}
            <div className="hidden lg:block">
              {filteredProperties.length === 0 && isLoading ? (
                <div className="grid grid-cols-4 gap-5">
                  {Array.from({ length: 4 }, (_, index) => <PropertyCardSkeleton key={index} />)}
                </div>
              ) : (
                <PropertyGrid properties={filteredProperties} title="Nearby Properties" sortBy={sortBy} />
              )}
            </div>
          </>
        )}

        {/* Area View */}
        {activeView === 'area' && (
          <>
            <div className="h-[45vh] min-h-[320px] mb-6">
              <Suspense fallback={<div role="status" className="h-full animate-pulse rounded-xl bg-muted" />}>
                <MapView
                  properties={locationProperties}
                  propertyCount={locationProperties.length}
                  userLocation={userLocation}
                  showNearMe={filters.nearMe}
                />
              </Suspense>
            </div>
            <LocationProperties
              properties={locationProperties}
              title={filters.nearMe && userLocation ? 'Properties Near You (5km)' : 'Properties in Bangalore'}
            />
          </>
        )}

        {/* Featured Properties */}
        <FeaturedProperties properties={featuredProperties} />

        {/* All Properties (excluding featured) */}
        <div id="all-properties" className="scroll-mt-24">
          <PropertyGrid properties={filteredProperties} excludeFeatured={true} sortBy={sortBy} />
        </div>
      </main>

      <Footer />
      <MobileNav activeTab={activeTab} onTabChange={handleTabChange} onPropertyAdded={refetch} />
    </div>
  );
};

export default Index;
