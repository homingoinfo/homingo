import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MobileNav from '@/components/MobileNav';
import { Button } from '@/components/ui/button';

const reasons = [
  'Location-based discovery',
  'Simple property search',
  'Transparent property information',
  'Local community connections',
  'An easy-to-use experience',
];

const About = () => (
  <div className="min-h-screen bg-background pb-16 md:pb-0">
    <Header activeTab="about" marketingNav />

    <main>
      <section className="border-b border-border">
        <div className="container mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 sm:py-14 md:grid-cols-[0.9fr_1.1fr] md:gap-8 lg:gap-14 lg:py-16">
          <div className="max-w-xl">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.16em] text-primary">
              Property and local discovery
            </p>
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl">
              Discover More.
              <span className="block text-primary">Live Better.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg">
              Homingo connects people with properties, places, and opportunities in the communities they call home.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button asChild className="gap-2">
                <Link to="/#all-properties">
                  Explore Properties
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </Button>
              <Link
                to="/help"
                className="rounded-md px-3 py-2 text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Visit Help Center
              </Link>
            </div>
          </div>

          <figure className="relative min-h-64 overflow-hidden rounded-lg border border-border bg-muted sm:min-h-80 lg:min-h-[390px]">
            <img
              src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&h=900&fit=crop&auto=format"
              alt="A welcoming modern home in a green neighborhood"
              className="absolute inset-0 h-full w-full object-cover"
              loading="eager"
              decoding="async"
            />
            <figcaption className="absolute bottom-4 left-4 rounded-md border border-white/50 bg-white/95 px-3 py-2 text-sm font-semibold text-foreground shadow-sm">
              Find a place that feels like yours.
            </figcaption>
          </figure>
        </div>
      </section>

      <section id="about-homingo" className="container mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <div className="grid gap-6 md:grid-cols-[0.7fr_1.3fr] md:gap-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Who we are</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              About Homingo
            </h2>
          </div>
          <div className="max-w-3xl space-y-4 text-base leading-7 text-muted-foreground">
            <p>
              Homingo is a location-based discovery platform designed to help people find properties, places, and opportunities within towns and local communities. We make searching simple, transparent, and accessible for everyone—whether you&apos;re looking to buy, rent, sell, or explore.
            </p>
            <p>
              Our goal is to empower local communities by connecting people with trusted listings, nearby services, and real opportunities. Homingo focuses on clarity, speed, and trust, helping users make confident decisions without unnecessary complexity.
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-secondary/40">
        <div className="container mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 sm:gap-12 sm:py-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Our Mission</p>
            <p className="mt-3 max-w-lg text-lg font-medium leading-7 text-foreground">
              To simplify local discovery and property search through technology that is easy to use, reliable, and community-driven.
            </p>
          </div>
          <div className="sm:border-l sm:border-border sm:pl-10">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Our Vision</p>
            <p className="mt-3 max-w-lg text-lg font-medium leading-7 text-foreground">
              To become the most trusted local discovery platform for towns and neighborhoods across regions.
            </p>
          </div>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <div className="mb-7 max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Built around your neighborhood</p>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Why Homingo</h2>
        </div>
        <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {reasons.map((reason, index) => (
            <li key={reason} className="flex items-center gap-4 border-t border-border py-4">
              <span className="text-sm font-semibold tabular-nums text-primary" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="text-sm font-medium text-foreground sm:text-base">{reason}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="container mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:py-12">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Your Next Place Starts Here.</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-primary-foreground/80 sm:text-base">
              Discover properties and opportunities around the places that matter to you.
            </p>
          </div>
          <Button asChild variant="secondary" className="shrink-0 gap-2">
            <Link to="/#all-properties">
              Explore Properties
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </main>

    <Footer />
    <MobileNav activeTab="about" onTabChange={() => {}} />
  </div>
);

export default About;
