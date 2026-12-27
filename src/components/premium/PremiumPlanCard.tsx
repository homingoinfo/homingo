import { Check, Crown, Loader2, Star, X, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { PremiumPlan } from '@/data/premiumPlans';

interface PremiumPlanCardProps {
  plan: PremiumPlan;
  isActive: boolean;
  isProcessing: boolean;
  onSelect: (planId: PremiumPlan['id']) => void;
}

const planIcons = {
  basic: Zap,
  plus: Star,
  pro: Crown,
};

const PremiumPlanCard = ({ plan, isActive, isProcessing, onSelect }: PremiumPlanCardProps) => {
  const Icon = planIcons[plan.id];

  return (
    <Card
      className={[
        'relative overflow-hidden border-2 transition-all hover:-translate-y-1 hover:shadow-card-hover',
        plan.featured ? 'border-primary shadow-card' : 'border-border',
        isActive ? 'ring-2 ring-primary/20' : '',
      ].join(' ')}
    >
      {plan.badge && (
        <div className="absolute right-0 top-0 rounded-bl-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
          {plan.badge}
        </div>
      )}

      <CardHeader className={plan.featured ? 'bg-secondary' : 'bg-muted/50'}>
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Icon className="h-6 w-6" />
        </div>

        <div className="flex items-center justify-between gap-3">
          <CardTitle className="text-lg">{plan.name}</CardTitle>
          {isActive && (
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
              Active
            </span>
          )}
        </div>

        <div className="mt-2 flex items-baseline gap-1">
          <span className="text-4xl font-bold text-foreground">₹{plan.price}</span>
          <span className="text-sm text-muted-foreground">/ {plan.displayDuration}</span>
        </div>

        <p className="text-sm text-muted-foreground">{plan.tagline}</p>
      </CardHeader>

      <CardContent className="pt-6">
        <ul className="mb-6 space-y-3">
          {plan.features.map((feature) => (
            <li key={feature.text} className="flex items-start gap-2.5 text-sm">
              {feature.included ? (
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              ) : (
                <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/50" />
              )}
              <span className={feature.included ? 'text-foreground' : 'text-muted-foreground'}>
                {feature.text}
              </span>
            </li>
          ))}
        </ul>

        <Button
          className="w-full gap-2"
          variant={plan.featured ? 'default' : 'outline'}
          disabled={isProcessing}
          onClick={() => onSelect(plan.id)}
        >
          {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {isActive ? 'Extend Access' : plan.id === 'pro' ? 'Unlock Full Access' : 'Get Started'}
        </Button>
      </CardContent>
    </Card>
  );
};

export default PremiumPlanCard;
