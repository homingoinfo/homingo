import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Gift, Sparkles, Trophy, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useScratchCard } from '@/hooks/useScratchCard';
import ScratchCard from './ScratchCard';

interface DailyScratchCardProps {
  variant?: 'default' | 'compact';
}

const DailyScratchCard = ({ variant = 'default' }: DailyScratchCardProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [showDialog, setShowDialog] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  
  const {
    todayReward,
    isScratched,
    loading,
    canScratch,
    claimReward,
    getTimeUntilNextCard,
  } = useScratchCard();

  const handleReveal = async () => {
    if (!user) {
      toast({
        title: 'Login Required',
        description: 'Please login to claim your reward',
        variant: 'destructive',
      });
      navigate('/auth');
      return;
    }

    const result = await claimReward();
    
    if (result.success) {
      setShowCelebration(true);
      toast({
        title: '🎉 Congratulations!',
        description: `You won ₹${result.reward}! Added to your Homingo Coins.`,
      });
      
      // Hide celebration after 3 seconds
      setTimeout(() => setShowCelebration(false), 3000);
    } else {
      toast({
        title: 'Oops!',
        description: result.error,
        variant: 'destructive',
      });
    }
  };

  if (loading) {
    return (
      <Card className="bg-gradient-to-br from-amber-500/10 to-orange-500/10 border-amber-500/30">
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-20">
            <div className="animate-pulse text-muted-foreground">Loading...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      {/* Compact Card for Homepage */}
      <Card 
        className="bg-gradient-to-br from-amber-500/10 via-orange-500/10 to-red-500/10 border-amber-500/30 cursor-pointer hover:shadow-lg transition-shadow"
        onClick={() => setShowDialog(true)}
      >
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
                {isScratched ? (
                  <Trophy className="w-6 h-6 text-white" />
                ) : (
                  <Gift className="w-6 h-6 text-white animate-bounce" />
                )}
              </div>
              <div>
                <p className="font-bold text-sm">Daily Scratch Card</p>
                {isScratched ? (
                  <p className="text-xs text-muted-foreground">
                    Won ₹{todayReward}! Next card in {getTimeUntilNextCard()}
                  </p>
                ) : (
                  <p className="text-xs text-amber-600 font-medium">
                    Win ₹10 - ₹99 daily! 🎁
                  </p>
                )}
              </div>
            </div>
            <Button 
              size="sm" 
              className={isScratched 
                ? "bg-muted text-muted-foreground" 
                : "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600"
              }
              disabled={isScratched && !!user}
            >
              {isScratched ? (
                <>
                  <Clock className="w-4 h-4 mr-1" />
                  Done
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-1" />
                  Scratch
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Full Screen Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-center justify-center">
              <Gift className="w-5 h-5 text-amber-500" />
              Daily Scratch Card
            </DialogTitle>
          </DialogHeader>
          
          <div className="py-4">
            {/* Celebration overlay */}
            {showCelebration && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-50">
                <div className="text-6xl animate-bounce">🎉</div>
              </div>
            )}

            {/* Scratch Card */}
            <ScratchCard
              reward={todayReward || 0}
              onReveal={handleReveal}
              isScratched={isScratched}
              isDisabled={!user}
            />

            {/* Info */}
            <div className="mt-4 text-center space-y-2">
              {!user && (
                <Button 
                  className="w-full" 
                  onClick={() => {
                    setShowDialog(false);
                    navigate('/auth');
                  }}
                >
                  Login to Scratch & Win
                </Button>
              )}
              
              {user && isScratched && (
                <div className="bg-muted rounded-lg p-3">
                  <p className="text-sm text-muted-foreground flex items-center justify-center gap-2">
                    <Clock className="w-4 h-4" />
                    Next card in {getTimeUntilNextCard()}
                  </p>
                </div>
              )}

              {user && !isScratched && (
                <p className="text-xs text-muted-foreground">
                  Scratch to reveal your daily reward!
                </p>
              )}
            </div>

          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DailyScratchCard;
