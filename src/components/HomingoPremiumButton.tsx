import { Crown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

const HomingoPremiumButton = () => {
  const navigate = useNavigate();

  return (
    <Button
      variant="outline"
      size="sm"
      className="gap-2 rounded-lg"
      onClick={() => navigate('/homingo-premium')}
      aria-label="Homingo Premium, coming soon"
    >
      <Crown className="h-4 w-4 text-primary" />
      <span className="hidden sm:inline">Premium</span>
      <span className="text-[10px] sm:text-xs">Coming Soon</span>
    </Button>
  );
};

export default HomingoPremiumButton;
