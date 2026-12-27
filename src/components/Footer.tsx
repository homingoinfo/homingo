import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Link } from 'react-router-dom';
import logo from '@/assets/logo.png';

const Footer = () => {
  const [email, setEmail] = useState('');
  const [isSubscribing, setIsSubscribing] = useState(false);
  const { toast } = useToast();

  const socialLinks = [
    { 
      name: 'Facebook', 
      url: 'https://www.facebook.com/people/Homingo/61585692766476',
      icon: (
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="#1877F2">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
        </svg>
      )
    },
    { 
      name: 'Instagram', 
      url: 'https://www.instagram.com/homingo.08?evlk=bmdubjY5dThhZWU1',
      icon: (
        <svg viewBox="0 0 24 24" className="w-6 h-6">
          <defs>
            <linearGradient id="instagram-gradient" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFDC80" />
              <stop offset="25%" stopColor="#F77737" />
              <stop offset="50%" stopColor="#E1306C" />
              <stop offset="75%" stopColor="#C13584" />
              <stop offset="100%" stopColor="#833AB4" />
            </linearGradient>
          </defs>
          <path fill="url(#instagram-gradient)" d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
        </svg>
      )
    },
    { 
      name: 'YouTube', 
      url: 'https://www.youtube.com/@Homingo-z5h',
      icon: (
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="#FF0000">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
        </svg>
      )
    },
    { 
      name: 'Twitter', 
      url: 'https://x.com/homingo_in',
      icon: (
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="#000000">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
        </svg>
      )
    },
    { 
      name: 'WhatsApp', 
      url: 'https://wa.me/917899968000',
      icon: (
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="#25D366">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
      )
    },
    { 
      name: 'LinkedIn', 
      url: 'https://www.linkedin.com/company/homingoai',
      icon: (
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="#0A66C2">
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
        </svg>
      )
    },
  ];

  return (
    <footer className="mt-12 border-t border-border bg-card">
      <div className="container mx-auto px-4 py-10">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.8fr_0.8fr_0.9fr_1.4fr]">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <img src={logo} alt="" className="h-8 w-8 rounded-md object-cover" />
              <span className="text-lg font-bold tracking-tight text-foreground">HOMINGO</span>
            </div>
            <p className="max-w-xs text-sm leading-6 text-muted-foreground">
              Discover properties, places, and local opportunities in the communities you call home.
            </p>
          </div>

          <div>
            <h2 className="mb-4 text-sm font-semibold text-foreground">Explore</h2>
            <ul className="space-y-3">
              <li>
                <Link to="/#all-properties" className="text-sm text-muted-foreground transition-colors hover:text-primary">
                  Explore Properties
                </Link>
              </li>
              <li>
                <Link to="/need-roommate" className="text-sm text-muted-foreground transition-colors hover:text-primary">
                  Find a Roommate
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="mb-4 text-sm font-semibold text-foreground">Company</h2>
            <ul className="space-y-3">
              <li>
                <Link to="/about" className="text-sm text-muted-foreground transition-colors hover:text-primary">
                  About Homingo
                </Link>
              </li>
              <li><Link to="/tech" className="text-sm text-muted-foreground transition-colors hover:text-primary">Tech@Homingo</Link></li>
              <li><Link to="/careers" className="text-sm text-muted-foreground transition-colors hover:text-primary">Careers</Link></li>
              <li><Link to="/blog" className="text-sm text-muted-foreground transition-colors hover:text-primary">Blog</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="mb-4 text-sm font-semibold text-foreground">Support & Legal</h2>
            <ul className="space-y-3">
              <li>
                <Link to="/help" className="text-sm text-muted-foreground transition-colors hover:text-primary">Help Center</Link>
              </li>
              <li>
                <Link to="/help#contact" className="text-sm text-muted-foreground transition-colors hover:text-primary">Contact Us</Link>
              </li>
              <li>
                <Link to="/privacy" className="text-sm text-muted-foreground transition-colors hover:text-primary">Privacy Policy</Link>
              </li>
              <li><Link to="/terms" className="text-sm text-muted-foreground transition-colors hover:text-primary">Terms of Service</Link></li>
              <li><Link to="/sitemap" className="text-sm text-muted-foreground transition-colors hover:text-primary">Sitemap</Link></li>
            </ul>
          </div>

          {/* Follow Us & Subscribe */}
          <div>
            <h2 className="mb-4 text-sm font-semibold text-foreground">Stay in touch</h2>
            <div className="mb-5 flex flex-wrap items-center gap-3">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={social.name}
                  className="opacity-75 transition-opacity hover:opacity-100"
                >
                  {social.icon}
                </a>
              ))}
            </div>

            {/* Subscribe Section */}
            <h4 className="font-semibold text-foreground mb-2">Join Our E-Mail List</h4>
            <p className="text-muted-foreground text-xs mb-3">
              Get posts and updates from Homingo delivered directly to your inbox.
            </p>
            <form 
              onSubmit={async (e) => {
                e.preventDefault();
                const normalizedEmail = email.trim().toLowerCase();
                if (!normalizedEmail) return;
                setIsSubscribing(true);
                
                try {
                  const { error } = await supabase
                    .from('email_subscribers')
                    .insert({ email: normalizedEmail });
                  
                  if (error) {
                    if (error.code === '23505') {
                      // Duplicate email
                      toast({
                        title: 'Already subscribed',
                        description: 'This email is already on our list!',
                      });
                    } else {
                      throw error;
                    }
                  } else {
                    toast({
                      title: 'Subscribed!',
                      description: 'Thank you for subscribing to Homingo updates.',
                    });
                  }
                  setEmail('');
                } catch (error) {
                  console.error('Subscription error:', error);
                  toast({
                    title: 'Could not subscribe',
                    description: error instanceof Error ? error.message : 'Please try again.',
                    variant: 'destructive',
                  });
                } finally {
                  setIsSubscribing(false);
                }
              }}
              className="flex flex-col gap-2"
            >
              <Input
                type="email"
                placeholder="Email address"
                autoComplete="email"
                aria-label="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="bg-background/50 border-muted-foreground/30 text-foreground placeholder:text-muted-foreground text-sm"
              />
              <Button 
                type="submit" 
                disabled={isSubscribing || !email.trim()}
                size="sm"
                className="w-full rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold uppercase tracking-wide text-xs"
              >
                {isSubscribing ? 'Subscribing...' : 'Subscribe'}
              </Button>
            </form>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-border">
        <div className="container mx-auto px-4 py-4">
          <p className="text-center text-sm text-muted-foreground">
            © {new Date().getFullYear()} Homingo. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;