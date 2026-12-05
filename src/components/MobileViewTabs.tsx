import { MapPin, Map, Building2 } from 'lucide-react';

interface MobileViewTabsProps {
  activeView: 'nearby' | 'map' | 'area';
  onViewChange: (view: 'nearby' | 'map' | 'area') => void;
  inline?: boolean;
}

const MobileViewTabs = ({ activeView, onViewChange, inline = false }: MobileViewTabsProps) => {
  const tabs = [
    { id: 'nearby' as const, label: 'Nearby', icon: MapPin },
    { id: 'map' as const, label: 'Map', icon: Map },
    { id: 'area' as const, label: 'Area only', icon: Building2 },
  ];

  return (
    <div className={`flex ${inline ? 'w-fit shrink-0' : 'w-full'} gap-0.5 bg-muted rounded-xl p-1`}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onViewChange(tab.id)}
          className={`${inline ? 'flex-none gap-0.5 px-1 text-[10px]' : 'flex-1 gap-1 px-1 text-xs'} flex items-center justify-center h-7 rounded-lg font-medium transition-all whitespace-nowrap ${
            activeView === tab.id
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <tab.icon className="w-3 h-3 flex-shrink-0" />
          {tab.label}
        </button>
      ))}
    </div>
  );
};

export default MobileViewTabs;
