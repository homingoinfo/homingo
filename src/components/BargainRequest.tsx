import { useState } from 'react';
import { MessageSquare, IndianRupee, Send, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface BargainRequestProps {
  propertyId: string;
  ownerId: string;
  originalPrice: number;
  propertyTitle: string;
}

const BargainRequest = ({ propertyId, ownerId, originalPrice, propertyTitle }: BargainRequestProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [offeredPrice, setOfferedPrice] = useState('');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  const formatPrice = (price: number) => {
    return `₹${price.toLocaleString('en-IN')}`;
  };

  const handleSubmit = async () => {
    if (!user) {
      toast({ title: 'Please sign in', description: 'You need to sign in to send bargain requests', variant: 'destructive' });
      return;
    }

    if (user.id === ownerId) {
      toast({ title: 'Cannot bargain', description: 'You cannot bargain on your own property', variant: 'destructive' });
      return;
    }

    const offered = parseInt(offeredPrice);
    if (!offered || offered <= 0) {
      toast({ title: 'Invalid price', description: 'Please enter a valid offer price', variant: 'destructive' });
      return;
    }

    if (offered >= originalPrice) {
      toast({ title: 'Invalid offer', description: 'Your offer should be less than the listed price', variant: 'destructive' });
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('bargain_requests')
        .insert({
          property_id: propertyId,
          requester_id: user.id,
          owner_id: ownerId,
          original_price: originalPrice,
          offered_price: offered,
          message: message.trim() || null,
        });

      if (error) throw error;

      toast({ 
        title: '✅ Bargain Request Sent!', 
        description: 'The owner will be notified of your offer' 
      });
      setIsOpen(false);
      setOfferedPrice('');
      setMessage('');
    } catch (error) {
      console.error('Error sending bargain request:', error);
      toast({ title: 'Error', description: 'Failed to send bargain request', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const suggestedOffers = [
    Math.round(originalPrice * 0.9),
    Math.round(originalPrice * 0.85),
    Math.round(originalPrice * 0.8),
  ];

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <MessageSquare className="w-4 h-4" />
          Bargain
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-primary" />
            Make an Offer
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Property Info */}
          <div className="p-3 bg-muted/50 rounded-lg">
            <p className="font-medium text-sm truncate">{propertyTitle}</p>
            <p className="text-lg font-bold text-primary flex items-center gap-1">
              <IndianRupee className="w-4 h-4" />
              {formatPrice(originalPrice)}/mo
            </p>
          </div>

          {/* Quick Offers */}
          <div>
            <label className="text-xs text-muted-foreground mb-2 block">Quick offers:</label>
            <div className="flex gap-2">
              {suggestedOffers.map((price) => (
                <Button
                  key={price}
                  variant={offeredPrice === String(price) ? 'default' : 'outline'}
                  size="sm"
                  className="flex-1 text-xs"
                  onClick={() => setOfferedPrice(String(price))}
                >
                  {formatPrice(price)}
                </Button>
              ))}
            </div>
          </div>

          {/* Custom Offer */}
          <div>
            <label className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
              <IndianRupee className="w-3 h-3" /> Your offer (per month)
            </label>
            <Input
              type="number"
              placeholder="Enter your offer"
              value={offeredPrice}
              onChange={(e) => setOfferedPrice(e.target.value)}
            />
            {offeredPrice && parseInt(offeredPrice) > 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                {Math.round(((originalPrice - parseInt(offeredPrice)) / originalPrice) * 100)}% discount requested
              </p>
            )}
          </div>

          {/* Message */}
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Message (optional)</label>
            <Textarea
              placeholder="e.g., I'm a working professional looking for long-term stay..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
            />
          </div>

          {/* Submit */}
          <Button onClick={handleSubmit} disabled={isLoading} className="w-full gap-2">
            <Send className="w-4 h-4" />
            {isLoading ? 'Sending...' : 'Send Offer'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default BargainRequest;
