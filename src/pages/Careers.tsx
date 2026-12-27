import { Mail } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MobileNav from '@/components/MobileNav';

const Careers = () => (
  <div className="min-h-screen bg-background">
    <Header activeTab="careers" onTabChange={() => {}} />
    <main className="container mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <p className="text-sm font-medium text-primary">Careers</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        Help make finding a home simpler
      </h1>
      <p className="mt-5 text-base leading-relaxed text-muted-foreground">
        Homingo is building practical tools to help people find homes and connect with property owners.
        We value clear communication, thoughtful work, and ideas that solve real problems.
      </p>

      <section className="mt-10 border-t border-border pt-7">
        <h2 className="text-lg font-semibold text-foreground">Work with us</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Interested in contributing? Send us a short introduction and your resume. We’ll be in touch
          when there’s a suitable opportunity.
        </p>
        <a
          href="mailto:homingonow@gmail.com?subject=Careers%20at%20Homingo"
          className="mt-5 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Mail className="h-4 w-4" />
          Contact our team
        </a>
      </section>
    </main>
    <Footer />
    <MobileNav activeTab="careers" onTabChange={() => {}} />
  </div>
);

export default Careers;
