import { ArrowLeft, Crown, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const TownyPremium = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto max-w-3xl px-4 py-10">
        <Button variant="ghost" className="mb-6 gap-2" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        <Card className="border-primary/20">
          <CardContent className="flex flex-col items-center gap-5 p-8 text-center sm:p-12">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <Crown className="h-8 w-8 text-primary" />
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm font-semibold text-primary">
              <Sparkles className="h-4 w-4" />
              Coming Soon
            </span>
            <h1 className="text-3xl font-bold text-foreground">Homingo Premium</h1>
            <p className="max-w-xl text-muted-foreground">
              We are working on new Premium offerings. Until then, all current Homingo features are free for everyone.
            </p>
            <Button onClick={() => navigate('/')}>Explore properties</Button>
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  );
};

export default TownyPremium;
