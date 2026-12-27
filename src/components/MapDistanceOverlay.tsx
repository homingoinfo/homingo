import { useState } from 'react';
import { Navigation, X } from 'lucide-react';

const MapDistanceOverlay = () => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!isExpanded) {
    return (
      <button
        type="button"
        onClick={() => setIsExpanded(true)}
        aria-label="Distance calculator, coming soon"
        className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full border border-border bg-background/95 px-3 py-2 shadow-lg backdrop-blur-sm transition-colors hover:bg-accent"
      >
        <Navigation className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium">Distance calculator</span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
          Coming soon
        </span>
      </button>
    );
  }

  return (
    <section className="absolute left-3 top-3 z-10 w-72 rounded-xl border border-border bg-background/95 p-4 shadow-lg backdrop-blur-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold">Distance calculator</h2>
        </div>
        <button
          type="button"
          onClick={() => setIsExpanded(false)}
          aria-label="Close distance calculator"
          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Compare distances between a property and your regular destinations.
      </p>
      <span className="mt-3 inline-flex rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground">
        Coming soon
      </span>
    </section>
  );
};

export default MapDistanceOverlay;
