import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Gift, 
  Copy, 
  Share2, 
  CheckCircle, 
  Clock, 
  Users, 
  Sparkles,
  MessageCircle,
  Link2,
  ArrowLeft,
  Zap,
  IndianRupee,
  Crown,
  Coins,
  Wallet,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useReferral } from '@/hooks/useReferral';
import { supabase } from '@/integrations/supabase/client';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import DailyScratchCard from '@/components/DailyScratchCard';

const Referrals = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const {
    referralCode,
    activeBoosts,
    hasActiveBoost,
    boostExpiresAt,
    monthlyReferralsUsed,
    maxMonthlyReferrals,
    loading,
    getReferralLink,
    shareViaWhatsApp,
    copyReferralLink,
    copyReferralCode,
  } = useReferral();

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [withdrawalsLoading, setWithdrawalsLoading] = useState(false);
  const [coinBalance, setCoinBalance] = useState<{ balance: number; total_earned: number; total_withdrawn: number } | null>(null);

  // Redirect to auth if not logged in
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  // Fetch withdrawal history & coin balance
  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      setWithdrawalsLoading(true);
      const [wRes, cRes] = await Promise.all([
        supabase.from('withdrawal_requests').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('user_coins').select('balance, total_earned, total_withdrawn').eq('user_id', user.id).single(),
      ]);
      setWithdrawals(wRes.data || []);
      if (cRes.data) setCoinBalance(cRes.data);
      setWithdrawalsLoading(false);
    };
    fetchData();
  }, [user]);

  const handleCopyCode = async () => {
    const success = await copyReferralCode();
    if (success) {
      setCopiedCode(true);
      toast({
        title: 'Copied!',
        description: 'Referral code copied to clipboard',
      });
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleCopyLink = async () => {
    const success = await copyReferralLink();
    if (success) {
      setCopiedLink(true);
      toast({
        title: 'Copied!',
        description: 'Referral link copied to clipboard',
      });
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleWhatsAppShare = () => {
    shareViaWhatsApp();
    toast({
      title: 'Opening WhatsApp',
      description: 'Share your referral with friends!',
    });
  };

  const getTimeRemaining = () => {
    if (!boostExpiresAt) return null;
    const now = new Date();
    const diff = boostExpiresAt.getTime() - now.getTime();
    if (diff <= 0) return 'Expired';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m remaining`;
    }
    return `${minutes}m remaining`;
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-4 py-6 max-w-4xl">
        {/* Back Button */}
        <Button
          variant="ghost"
          className="mb-4"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        {/* Hero Section */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-lg bg-amber-500/15 text-amber-700 mb-4">
            <Gift className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold mb-2">Refer & Earn</h1>
          <p className="text-muted-foreground max-w-md mx-auto">
            Invite friends to Homingo and earn <strong>FREE 24-hour Homingo Premium access</strong> for each successful signup. Cash rewards are coming soon!
          </p>
        </div>

        {/* Rewards Banner */}
        <Card className="mb-6 border-border">
          <CardContent className="p-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-3 bg-background/80 rounded-lg">
                <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center">
                  <IndianRupee className="w-5 h-5 text-green-500" />
                </div>
                <div>
                  <p className="font-bold text-green-500">Cash</p>
                  <p className="text-xs text-muted-foreground">Coming soon</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-background/80 rounded-lg">
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                  <Crown className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-bold text-primary">24hr Plus</p>
                  <p className="text-xs text-muted-foreground">Free access</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Active Boost Banner */}
        {hasActiveBoost && (
          <Card className="mb-6 border-primary bg-primary/5">
            <CardContent className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                  <Crown className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-primary">Homingo Premium Active!</p>
                  <p className="text-sm text-muted-foreground">
                    Enjoying premium features
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="flex items-center gap-1 text-sm font-medium">
                  <Clock className="w-4 h-4" />
                  {getTimeRemaining()}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Referral Code Card */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              Your Referral Code
            </CardTitle>
            <CardDescription>
              Share this code to earn 24hr Homingo Premium per successful referral
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Code Display */}
            <div className="flex items-center gap-3">
              <div className="flex-1 bg-muted rounded-lg p-4 text-center">
                <span className="text-2xl font-bold tracking-wider">
                  {referralCode?.code || '------'}
                </span>
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={handleCopyCode}
                className="h-14 w-14"
              >
                {copiedCode ? (
                  <CheckCircle className="w-5 h-5 text-green-500" />
                ) : (
                  <Copy className="w-5 h-5" />
                )}
              </Button>
            </div>

            {/* Link Display */}
            <div className="flex items-center gap-3">
              <div className="flex-1 bg-muted rounded-lg p-3 overflow-hidden">
                <p className="text-sm text-muted-foreground truncate">
                  {getReferralLink() || 'Loading...'}
                </p>
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={handleCopyLink}
              >
                {copiedLink ? (
                  <CheckCircle className="w-5 h-5 text-green-500" />
                ) : (
                  <Link2 className="w-5 h-5" />
                )}
              </Button>
            </div>

            {/* Share Buttons */}
            <div className="flex gap-3">
              <Button
                className="flex-1 bg-green-600 hover:bg-green-700"
                onClick={handleWhatsAppShare}
              >
                <MessageCircle className="w-4 h-4 mr-2" />
                Share via WhatsApp
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onClick={handleCopyLink}
              >
                <Share2 className="w-4 h-4 mr-2" />
                Copy Link
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Stats Card */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Your Earnings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-muted rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-primary">
                  {referralCode?.successful_referrals || 0}
                </p>
                <p className="text-sm text-muted-foreground">Referrals</p>
              </div>
              <div className="bg-muted rounded-lg p-4 text-center border border-border">
                <p className="text-lg font-bold text-green-500">Coming soon</p>
                <p className="text-sm text-muted-foreground">Cash Rewards</p>
              </div>
              <div className="bg-muted rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-primary">
                  {activeBoosts.length}
                </p>
                <p className="text-sm text-muted-foreground">Active Plus</p>
              </div>
              <div className="bg-muted rounded-lg p-4 text-center">
                <p className="text-lg font-bold text-amber-500">Stay tuned</p>
                <p className="text-sm text-muted-foreground">Cash launch</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Daily Scratch Card Section */}
        <Card className="mb-6 border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-amber-500" />
              Daily Bonus Scratch Card
            </CardTitle>
            <CardDescription>
              Scratch daily to win extra Homingo Coins! Win between ₹10-99 every day.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DailyScratchCard />
          </CardContent>
        </Card>

        {/* Coin Balance & Withdrawal History */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-primary" />
              Your Wallet & Withdrawals
            </CardTitle>
            <CardDescription>Track your coin balance and withdrawal status</CardDescription>
          </CardHeader>
          <CardContent>
            {coinBalance && (
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="bg-muted rounded-lg p-3 text-center">
                  <p className="text-xl font-bold text-primary">₹{coinBalance.balance}</p>
                  <p className="text-xs text-muted-foreground">Balance</p>
                </div>
                <div className="bg-muted rounded-lg p-3 text-center">
                  <p className="text-xl font-bold text-green-500">₹{coinBalance.total_earned}</p>
                  <p className="text-xs text-muted-foreground">Total Earned</p>
                </div>
                <div className="bg-muted rounded-lg p-3 text-center">
                  <p className="text-xl font-bold text-amber-500">₹{coinBalance.total_withdrawn}</p>
                  <p className="text-xs text-muted-foreground">Withdrawn</p>
                </div>
              </div>
            )}
            
            {withdrawalsLoading ? (
              <div className="flex items-center justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
            ) : withdrawals.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-3">No withdrawal requests yet</p>
            ) : (
              <div className="space-y-2">
                {withdrawals.map(w => (
                  <div key={w.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-card">
                    <div>
                      <p className="font-medium">₹{w.amount}</p>
                      <p className="text-xs text-muted-foreground">UPI: {w.upi_id}</p>
                      <p className="text-xs text-muted-foreground">{new Date(w.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    </div>
                    <Badge variant={
                      w.status === 'sent' ? 'default' : 
                      w.status === 'approved' ? 'secondary' : 
                      w.status === 'rejected' ? 'destructive' : 'outline'
                    }>
                      {w.status === 'sent' ? '💰 Credited' : w.status === 'approved' ? '✅ Approved' : w.status === 'rejected' ? '❌ Rejected' : '⏳ Pending'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}

            <Button variant="outline" className="w-full mt-4 gap-2" disabled>
              <Coins className="w-4 h-4" />
              Withdraw Cash · Coming Soon
            </Button>
          </CardContent>
        </Card>

        {/* How It Works */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>How It Works</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm shrink-0">
                  1
                </div>
                <div>
                  <p className="font-medium">Share Your Code</p>
                  <p className="text-sm text-muted-foreground">
                    Send your unique referral code or link to friends via WhatsApp
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm shrink-0">
                  2
                </div>
                <div>
                  <p className="font-medium">Friend Signs Up</p>
                  <p className="text-sm text-muted-foreground">
                    Your friend creates an account and verifies their phone/email
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm shrink-0">
                  3
                </div>
                <div>
                  <p className="font-medium">Earn Premium Reward!</p>
                  <p className="text-sm text-muted-foreground">
                    Get <strong>24hr FREE Homingo Premium</strong> instantly. Cash rewards are coming soon.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Homingo Premium Benefits */}
        <Card className="mb-6 border-border bg-secondary/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crown className="w-5 h-5 text-primary" />
              Homingo Premium Benefits (24hr Free Access)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              <li className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                <span>Featured listings at top of search results</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                <span>Premium "Homingo Premium" badge on your properties</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                <span>WhatsApp & Direct Call buttons enabled</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                <span>Priority customer support</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                <span>Access to Homingo AI assistant</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        {/* Cash Rewards */}
        <Card className="mb-6 border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-green-500" />
              Cash Rewards
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              <li className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                <span>Cash rewards are <strong>coming soon</strong></span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                <span>Referral-based cash payouts are currently unavailable</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                <span>Withdrawals will be enabled after the cash launch</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                <span>Keep referring to stay ready for the launch</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        {/* Rules */}
        <Card>
          <CardHeader>
            <CardTitle>Terms & Conditions</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>• Only verified signups count (phone/email verified)</li>
              <li>• No self-referrals allowed</li>
              <li>• One reward per unique referral</li>
              <li>• Homingo Plus access expires after 24 hours</li>
              <li>• Cash rewards are coming soon</li>
              <li>• Homingo reserves the right to modify rewards</li>
            </ul>
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  );
};

export default Referrals;
