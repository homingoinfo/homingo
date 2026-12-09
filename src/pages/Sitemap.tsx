import { Link } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MobileNav from '@/components/MobileNav';

const sitemapSections = [
  {
    title: 'Discover',
    links: [
      { label: 'Home', to: '/' },
      { label: 'Explore Properties', to: '/#all-properties' },
      { label: 'Find a Roommate', to: '/need-roommate' },
    ],
  },
  {
    title: 'Homingo',
    links: [
      { label: 'About Homingo', to: '/about' },
      { label: 'Technology', to: '/tech' },
      { label: 'Careers', to: '/careers' },
      { label: 'Blog', to: '/blog' },
      { label: 'Homingo Premium', to: '/homingo-premium' },
    ],
  },
  {
    title: 'Support and policies',
    links: [
      { label: 'Help Center', to: '/help' },
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Terms of Service', to: '/terms' },
    ],
  },
  {
    title: 'Tools',
    links: [
      { label: 'All tools', to: '/tools' },
      { label: 'Rent Calculator', to: '/tools/rent' },
      { label: 'Distance Calculator', to: '/tools/distance' },
    ],
  },
];

const Sitemap = () => (
  <div className="min-h-screen bg-background pb-16 lg:pb-0">
    <Header marketingNav />
    <main className="container mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Navigate Homingo</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">Sitemap</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
        Browse the main areas of Homingo, from local property discovery to support and account resources.
      </p>
      <a href="/sitemap.xml" className="mt-3 inline-block text-sm font-medium text-primary underline underline-offset-4">
        XML sitemap for search engines
      </a>
      <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {sitemapSections.map((section) => {
          const headingId = `sitemap-${section.title.toLowerCase().replace(/\s+/g, '-')}`;
          return (
            <section key={section.title} aria-labelledby={headingId}>
              <h2 id={headingId} className="border-b border-border pb-3 text-sm font-semibold text-foreground">
                {section.title}
              </h2>
              <ul className="mt-3 space-y-3">
                {section.links.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="text-sm text-muted-foreground underline-offset-4 hover:text-primary hover:underline">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
    <Footer />
    <MobileNav activeTab="sitemap" onTabChange={() => {}} />
  </div>
);

export default Sitemap;
