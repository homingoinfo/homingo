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
  excludePropertyIds?: ReadonlySet<string>;
}

const PropertyGrid = ({ 
  properties, 
  sortBy,
  title = 'All Properties', 
  showViewAll = false,
  excludeFeatured = false,
  excludePropertyIds,
}: PropertyGridProps) => {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;
  const { isUserBoosted } = useBoostedUsers();

  const sortedProperties = useMemo(() => {
    const filtered = properties.filter((property) =>
      (!excludeFeatured || !property.isFeatured) &&
      !excludePropertyIds?.has(property.id)
    );

    if (sortBy !== 'relevance') return filtered;

    return [...filtered].sort((a, b) => {
      const aIsBoosted = a.userId ? isUserBoosted(a.userId) : false;
      const bIsBoosted = b.userId ? isUserBoosted(b.userId) : false;
      return Number(bIsBoosted) - Number(aIsBoosted);
    });
  }, [properties, excludeFeatured, excludePropertyIds, isUserBoosted, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [properties, excludeFeatured, excludePropertyIds, sortBy]);
  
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 lg:gap-6">
          {currentProperties.map((property, index) => (
            <div key={property.id}>
              <PropertyCard 
                property={property} 
                isBoosted={property.userId ? isUserBoosted(property.userId) : false}
                prioritizeImage={currentPage === 1 && index === 0}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card px-6 py-12 text-center">
          <h3 className="font-semibold text-foreground">No matching properties</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Try a different area or adjust your filters to see more listings.
          </p>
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
