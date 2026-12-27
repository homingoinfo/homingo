import { MapPin } from 'lucide-react';

const NearbyAmenities = () => (
  <div
    role="status"
    className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card px-4 py-3"
  >
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <MapPin className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">Neighborhood guide</p>
        <p className="mt-0.5 text-xs text-muted-foreground">Local insights are being prepared for this property.</p>
      </div>
    </div>
    <span className="shrink-0 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground">
      Coming soon
    </span>
  </div>
);

export default NearbyAmenities;
