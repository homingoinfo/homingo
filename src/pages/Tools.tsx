import { Calculator, MapPin, Navigation } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

const tools = [
  {
    id: 'rent',
    title: 'Rent calculator',
    description: 'Compare local rents and get a clearer picture of your monthly housing costs.',
    icon: Calculator,
  },
  {
    id: 'distance',
    title: 'Distance calculator',
    description: 'Check the distance between a home, your workplace, and the places you visit.',
    icon: Navigation,
  },
] as const;

const Tools = () => {
  const { tool } = useParams<{ tool: string }>();
  const selectedTool = tools.find((item) => item.id === tool);
  const visibleTools = selectedTool ? [selectedTool] : tools;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto max-w-5xl px-4 py-10 sm:py-14">
        <div className="mb-8 max-w-2xl">
          <p className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
            <Calculator className="h-4 w-4" />
            Homingo tools
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Tools for your next move
          </h1>
          <p className="mt-3 text-muted-foreground">
            We’re working on a few practical tools to help you compare homes and plan your move.
          </p>
        </div>

        <div className={`grid gap-4 ${visibleTools.length > 1 ? 'sm:grid-cols-2' : 'max-w-xl'}`}>
          {visibleTools.map(({ id, title, description, icon: Icon }) => (
            <article key={id} className="rounded-xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  {id === 'rent' ? <MapPin className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                </span>
                <span className="rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  Coming soon
                </span>
              </div>
              <h2 className="mt-5 text-lg font-semibold text-foreground">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
            </article>
          ))}
        </div>

        {selectedTool && (
          <Link to="/tools" className="mt-6 inline-flex text-sm font-medium text-primary hover:underline">
            View all tools
          </Link>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Tools;
