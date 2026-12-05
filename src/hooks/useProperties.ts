import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Property } from '@/types/property';

export const useProperties = () => {
  const [properties, setProperties] = useState<Property[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProperties = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const { data, error: fetchError } = await supabase
        .from('properties')
        .select('*')
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (fetchError) {
        console.error('Error fetching properties:', fetchError);
        setError(fetchError.message);
        return;
      }

      // Transform database records to Property type
      const validProperties = (data || []).filter(
        (p) => typeof p.property_type === 'string' && p.property_type.trim().length > 0,
      );
      if (validProperties.length !== (data || []).length) {
        console.warn('Skipped property listings with no property type.');
      }

      const transformedProperties: Property[] = validProperties.map((p) => ({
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

      setProperties(transformedProperties);
    } catch (err) {
      console.error('Error fetching properties:', err);
      setError('Failed to fetch properties');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProperties();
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
