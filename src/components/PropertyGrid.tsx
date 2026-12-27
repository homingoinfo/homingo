import { useEffect, useState, useMemo } from 'react';
import PropertyCard from './PropertyCard';
import { Property, PropertySortOption } from '@/types/property';
import Pagination from './Pagination';
import { useBoostedUsers } from '@/hooks/useBoostedUsers';

interface PropertyGridProps {
  properties: Property[];
  sortBy: PropertySortOption;
  title?: string;
  showViewAll?: boolean;
  excludeFeatured?: boolean;
}

const PropertyGrid = ({ 
  properties, 
  sortBy,
  title = 'All Properties', 
  showViewAll = false,
  excludeFeatured = false,
}: PropertyGridProps) => {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;
  const { isUserBoosted } = useBoostedUsers();

  const sortedProperties = useMemo(() => {
    const filtered = excludeFeatured ? properties.filter(p => !p.isFeatured) : properties;

    if (sortBy !== 'relevance') return filtered;

    return [...filtered].sort((a, b) => {
      const aIsBoosted = a.userId ? isUserBoosted(a.userId) : false;
      const bIsBoosted = b.userId ? isUserBoosted(b.userId) : false;
      return Number(bIsBoosted) - Number(aIsBoosted);
    });
  }, [properties, excludeFeatured, isUserBoosted, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [properties, excludeFeatured, sortBy]);
  
  const totalPages = Math.ceil(sortedProperties.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentProperties = sortedProperties.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  return (
    <section className="py-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <h2 className="text-2xl font-bold text-foreground">{title}</h2>
        {showViewAll && (
          <button className="text-primary hover:text-primary/80 font-medium text-sm transition-colors">
            View all
          </button>
        )}
      </div>

      {currentProperties.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-1 lg:grid-cols-4 gap-3 sm:gap-5">
          {currentProperties.map((property, index) => (
            <div key={property.id}>
              <PropertyCard 
                property={property} 
                isBoosted={property.userId ? isUserBoosted(property.userId) : false}
                priority={index === 0}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          No properties found matching your criteria
        </div>
      )}

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={handlePageChange}
      />
    </section>
  );
};

export default PropertyGrid;
