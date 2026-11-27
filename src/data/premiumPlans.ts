export type PremiumPlanId = 'pro';

export const PREMIUM_COMING_SOON = true;

export interface PremiumPlan {
  id: PremiumPlanId;
  name: string;
  price: number;
  durationDays: number;
  displayDuration: string;
  tagline: string;
  badge?: string;
  featured?: boolean;
  features: Array<{
    text: string;
    included: boolean;
  }>;
}

export const premiumPlans: PremiumPlan[] = [
  {
    id: 'pro',
    name: 'Pro Full Access',
    price: 999,
    durationDays: 30,
    displayDuration: '30 Days',
    tagline: 'Unlock every premium feature with one payment',
    badge: 'Full Access',
    featured: true,
    features: [
      { text: 'Unlimited owner contacts', included: true },
      { text: 'Unlimited property chat access', included: true },
      { text: 'Unlimited directions unlocks', included: true },
      { text: 'Advanced AI summaries', included: true },
      { text: 'Commute distance calculator', included: true },
      { text: 'Dedicated Relationship Manager', included: true },
      { text: 'Early access to all listings', included: true },
      { text: 'Premium badge & priority visibility', included: true },
    ],
  },
];

export const premiumPlanMap = Object.fromEntries(
  premiumPlans.map((plan) => [plan.id, plan])
) as Record<PremiumPlanId, PremiumPlan>;
