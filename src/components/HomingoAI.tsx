import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocation, useNavigate } from 'react-router-dom';

const HomingoAI = () => {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthPage = location.pathname === '/auth';

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className={`fixed bottom-20 md:bottom-6 right-4 z-50 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl transition-all duration-300 items-center justify-center hover:scale-105 ${isAuthPage ? 'hidden lg:flex' : 'flex'}`}
        aria-label={isOpen ? 'Close Homingo AI' : 'Homingo AI, coming soon'}
        aria-expanded={isOpen}
        aria-controls="homingo-ai-coming-soon"
      >
        {isOpen ? <X className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
      </button>

      {isOpen && !isAuthPage && (
        <section
          id="homingo-ai-coming-soon"
          role="dialog"
          aria-labelledby="homingo-ai-title"
          className="fixed bottom-36 md:bottom-24 right-4 z-50 w-[340px] max-w-[calc(100vw-2rem)] bg-card border border-border rounded-2xl shadow-2xl overflow-hidden animate-fade-in"
        >
          <div className="bg-primary text-primary-foreground p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-primary-foreground/20 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <h2 id="homingo-ai-title" className="font-semibold text-sm">Homingo AI</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="hover:opacity-80"
              aria-label="Close Homingo AI"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-3">
            <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              Coming Soon
            </span>
            <p className="font-semibold text-foreground">Your AI property assistant is on the way.</p>
            <p className="text-sm text-muted-foreground">
              In the meantime, browse listings and use search filters. All current Homingo features are free.
            </p>
            <Button className="w-full" onClick={() => { setIsOpen(false); navigate('/'); }}>
              Browse properties
            </Button>
          </div>
        </section>
      )}
    </>
  );
};

export default HomingoAI;
