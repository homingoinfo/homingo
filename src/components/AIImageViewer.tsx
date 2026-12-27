import { Sparkles, MapPin, Bed, Bath, Square } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Property } from '@/types/property';

interface AIImageViewerProps {
  property: Property;
  imageUrl: string;
  isOpen: boolean;
  onClose: () => void;
}

const AIImageViewer = ({ property, imageUrl, isOpen, onClose }: AIImageViewerProps) => {
  const formatPrice = (price: number) => {
    if (price >= 10000000) {
      return `₹${(price / 10000000).toFixed(1)} Cr`;
    } else if (price >= 100000) {
      return `₹${(price / 100000).toFixed(1)} L`;
    }
    return `₹${price.toLocaleString('en-IN')}`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            AI Property Insights
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Property Image */}
          <div className="relative aspect-video rounded-xl overflow-hidden bg-muted">
            <img
              src={imageUrl}
              alt={property.title}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Property Quick Info */}
          <div className="bg-muted/50 rounded-xl p-4">
            <h3 className="font-semibold text-lg mb-2">{property.title}</h3>
            <div className="flex items-center gap-2 text-muted-foreground mb-3">
              <MapPin className="w-4 h-4 text-primary" />
              <span>{property.location}, {property.city}</span>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4 text-sm">
                {property.bedrooms > 0 && (
                  <div className="flex items-center gap-1">
                    <Bed className="w-4 h-4" />
                    <span>{property.bedrooms} Bed</span>
                  </div>
                )}
                {property.bathrooms > 0 && (
                  <div className="flex items-center gap-1">
                    <Bath className="w-4 h-4" />
                    <span>{property.bathrooms} Bath</span>
                  </div>
                )}
                <div className="flex items-center gap-1">
                  <Square className="w-4 h-4" />
                  <span>{property.sqft} sqft</span>
                </div>
              </div>
              <div className="text-lg font-bold text-primary">
                {formatPrice(property.price)}
                {property.priceUnit === 'mo' && <span className="text-sm font-normal">/mo</span>}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              AI Analysis
            </h4>
            
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
              <span className="mb-2 inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                Coming Soon
              </span>
              <p className="text-sm text-muted-foreground">
                AI-powered property analysis is being prepared and is not available yet.
              </p>
            </div>
          </div>

          {/* Property Details Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-muted/30 rounded-lg p-3">
              <p className="text-sm text-muted-foreground">Property Type</p>
              <p className="font-medium">{property.bhk ? `${property.bhk}BHK` : property.type}</p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3">
              <p className="text-sm text-muted-foreground">Price per sqft</p>
              <p className="font-medium">
                ₹{Math.round(property.price / property.sqft).toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3">
              <p className="text-sm text-muted-foreground">Location</p>
              <p className="font-medium">{property.location}</p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3">
              <p className="text-sm text-muted-foreground">City</p>
              <p className="font-medium">{property.city}</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Close
            </Button>
            <Button className="flex-1" onClick={() => window.location.href = `/property/${property.id}`}>
              View Full Details
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AIImageViewer;
