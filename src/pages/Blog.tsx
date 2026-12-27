import { BookOpen, CheckCircle2 } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MobileNav from '@/components/MobileNav';

const posts = [
  {
    title: 'A quick checklist for viewing a rental',
    intro: 'A little preparation can make property visits more useful. Keep these points in mind:',
    points: [
      'Check taps, lights, ventilation, and phone signal while you are there.',
      'Ask for the rent, deposit, maintenance charges, and notice period in writing.',
      'Look around the street and nearby essentials, not just the property itself.',
    ],
  },
  {
    title: 'Choosing an area that fits your routine',
    intro: 'The right location depends on how you spend your day. Before deciding:',
    points: [
      'Check your commute at the time you would normally travel.',
      'Find out how close groceries, public transport, and healthcare are.',
      'Visit at different times of day to get a feel for noise and activity.',
    ],
  },
];

const Blog = () => (
  <div className="min-h-screen bg-background">
    <Header activeTab="blog" onTabChange={() => {}} />
    <main className="container mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <p className="flex items-center gap-2 text-sm font-medium text-primary">
        <BookOpen className="h-4 w-4" />
        Homingo guides
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        Helpful reads for your next move
      </h1>
      <p className="mt-4 text-base leading-relaxed text-muted-foreground">
        Simple tips for searching, viewing, and choosing a place to live.
      </p>

      <div className="mt-8 space-y-4">
        {posts.map((post) => (
          <article key={post.title} className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-foreground">{post.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{post.intro}</p>
            <ul className="mt-4 space-y-2.5">
              {post.points.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </main>
    <Footer />
    <MobileNav activeTab="blog" onTabChange={() => {}} />
  </div>
);

export default Blog;
