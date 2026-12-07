import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Property } from '@/types/property';

const PROPERTY_PAGE_SIZE = 100;

export const useProperties = () => {
  const [properties, setProperties] = useState<Property[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const hasLoadedRef = useRef(false);

  const fetchProperties = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(!hasLoadedRef.current);
    setError(null);

    try {
      let offset = 0;
      let isFirstPage = true;
      let loadedProperties: Property[] = [];

      while (true) {
        const { data, error: fetchError } = await supabase
          .from('properties')
          .select('id, title, area, city, rent, property_type, sharing_type, bedrooms, bathrooms, sqft, images, tenant_type, user_id, contact_phone, description, furnishing, address, security_deposit, created_at, available_date, views_count, videos, latitude, longitude')
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(offset, offset + PROPERTY_PAGE_SIZE - 1);

        if (fetchError) throw new Error(fetchError.message);
        if (requestId !== requestIdRef.current) return;

        const records = data ?? [];
        const validProperties = records.filter(
          (property) => typeof property.property_type === 'string' && property.property_type.trim().length > 0,
        );
        if (validProperties.length !== records.length) {
          console.warn('Skipped property listings with no property type.');
        }

        const pageProperties: Property[] = validProperties.map((p) => ({
          id: p.id,
          title: p.title,
          location: p.area,
          city: p.city,
          price: Number(p.rent),
          priceUnit: 'mo' as const,
          type: mapPropertyType(p.property_type),
          bhk: extractBhk(p.property_type),
          propertyType: p.property_type,
          roommateLookingFor: p.sharing_type,
          bedrooms: p.bedrooms || 0,
          bathrooms: p.bathrooms || 0,
          sqft: p.sqft || 0,
          image: p.images?.[0] || '',
          isFeatured: false,
          tenantType: p.tenant_type as 'bachelors' | 'family' | 'anyone' | 'male' | 'female' | undefined,
          userId: p.user_id,
          contactPhone: p.contact_phone || undefined,
          description: p.description,
          furnishing: p.furnishing,
          address: p.address,
          securityDeposit: p.security_deposit,
          images: p.images || undefined,
          postedDate: p.created_at,
          availableDate: p.available_date || undefined,
          viewsCount: typeof p.views_count === 'number' ? p.views_count : undefined,
          videos: p.videos || undefined,
          coordinates:
            typeof p.latitude === 'number' && typeof p.longitude === 'number'
              ? { lat: p.latitude, lng: p.longitude }
              : undefined,
        }));

        loadedProperties = isFirstPage ? pageProperties : [...loadedProperties, ...pageProperties];
        setProperties(loadedProperties);
        if (isFirstPage) {
          hasLoadedRef.current = true;
          setIsLoading(false);
          isFirstPage = false;
        }

        if (records.length < PROPERTY_PAGE_SIZE) break;
        offset += PROPERTY_PAGE_SIZE;
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      const message = err instanceof Error ? err.message : 'Failed to fetch properties';
      console.error('Error fetching properties:', err);
      setError(message);
    } finally {
      if (requestId === requestIdRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchProperties();
    return () => {
      requestIdRef.current += 1;
    };
  }, [fetchProperties]);

  return { properties, isLoading, error, refetch: fetchProperties };
};

// Helper to map property_type string to Property type
const mapPropertyType = (type: string): 'BHK' | 'PG' | 'Hotel' | 'Commercial' | 'Plot' => {
  const lowerType = type.toLowerCase();
  if (lowerType.includes('bhk') || lowerType === 'roommate') return 'BHK';
  if (lowerType === 'pg') return 'PG';
  if (lowerType === 'hotel') return 'Hotel';
  if (lowerType === 'commercial') return 'Commercial';
  if (lowerType === 'plot') return 'Plot';
  return 'BHK';
};

// Helper to extract BHK number
const extractBhk = (type: string): number | undefined => {
  const match = type.match(/(\d+)bhk/i);
  return match ? parseInt(match[1]) : undefined;
};
