export interface Property {
  id: string;
  title: string;
  location: string;
  city: string;
  price: number;
  priceUnit: 'mo' | 'total';
  type: 'BHK' | 'PG' | 'Hotel' | 'Commercial' | 'Plot';
  bhk?: number;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  image: string;
  isFeatured?: boolean;
  isNew?: boolean;
  propertyType?: string;
  roommateLookingFor?: string | null;
  tenantType?: 'bachelors' | 'family' | 'anyone' | 'male' | 'female' | 'boys' | 'girls' | 'co_living';
  userId?: string;
  contactPhone?: string;
  description?: string | null;
  furnishing?: string | null;
  address?: string | null;
  securityDeposit?: number | null;
  images?: string[];
  postedDate?: string;
  availableDate?: string;
  viewsCount?: number;
  videos?: string[];
  coordinates?: {
    lat: number;
    lng: number;
  };
}

export type PropertySortOption = 'relevance' | 'newest' | 'price-low' | 'price-high' | 'available';

export type PropertyType = 'All' | 'BHK' | 'PG' | 'Hotel' | 'Commercial' | 'Plot';
export type TenantType = 'All' | 'bachelors' | 'family' | 'anyone' | 'male' | 'female' | 'boys' | 'girls' | 'co_living';

export interface SearchFilters {
  location: string;
  bhkType: string;
  propertyType: PropertyType;
  tenantType: TenantType;
  nearMe: boolean;
}
