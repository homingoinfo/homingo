import { Crown, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

interface PremiumGateOverlayProps {
  message?: string;
  className?: string;
}

const PremiumGateOverlay = ({
  message = 'Upgrade to Homingo Pro to unlock this feature',
  className = '',
}: PremiumGateOverlayProps) => {
  const navigate = useNavigate();

  return (
    <div className={`relative ${className}`}>
      {/* Blur backdrop */}
      <div className="absolute inset-0 z-10 backdrop-blur-md bg-background/60 rounded-xl flex flex-col items-center justify-center text-center p-6 gap-3">
        <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-1">
          <Lock className="w-7 h-7 text-primary" />
        </div>
        <p className="font-semibold text-foreground text-lg">Pro Feature</p>
        <p className="text-sm text-muted-foreground max-w-xs">{message}</p>
        <Button onClick={() => navigate('/homingo-premium')} className="gap-2 mt-2">
          <Crown className="w-4 h-4" />
          Upgrade to Pro
        </Button>
      </div>
    </div>
  );
};

export default PremiumGateOverlay;
