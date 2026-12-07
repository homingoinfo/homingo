import { Home, MessageSquare, PlusCircle, Heart, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { lazy, Suspense, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

const PostPropertyForm = lazy(() => import('./PostPropertyForm'));

interface MobileNavProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onPropertyAdded?: () => void;
}

const MobileNav = ({ activeTab, onTabChange, onPropertyAdded }: MobileNavProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [showPostForm, setShowPostForm] = useState(false);
  
  const navItems = [
    { id: 'home', label: 'Home', icon: Home, path: '/' },
    { id: 'messaging', label: 'Messages', icon: MessageSquare, path: '/messages' },
    { id: 'post', label: 'Post', icon: PlusCircle, path: null },
    { id: 'saved', label: 'Saved', icon: Heart, path: '/saved' },
    { id: 'roommate', label: 'Roommate', icon: Users, path: '/need-roommate' },
  ];

  const handleNavClick = (item: typeof navItems[0]) => {
    if (item.id === 'post') {
      if (!user) {
        toast({
          title: "Login Required",
          description: "Please login to post a property",
          className: "border-primary bg-primary text-white [&_[toast-close]]:text-white/70 [&_[toast-close]]:hover:text-white",
        });
        navigate('/auth');
        return;
      }
      setShowPostForm(true);
      return;
    }
    onTabChange(item.id);
    if (item.path) {
      navigate(item.path);
    }
  };

  return (
    <>
      <nav aria-label="Primary mobile navigation" className="fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around px-2 py-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleNavClick(item)}
              className={`flex min-w-14 flex-col items-center gap-1 rounded-md px-2 py-1.5 ${
                activeTab === item.id ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
      
      {showPostForm && (
        <Suspense fallback={<div role="status" className="fixed inset-x-0 bottom-20 z-[100] text-center text-sm text-muted-foreground">Loading property form...</div>}>
          <PostPropertyForm
            isOpen={showPostForm}
            onClose={() => setShowPostForm(false)}
            onPropertyAdded={onPropertyAdded}
          />
        </Suspense>
      )}
    </>
  );
};

export default MobileNav;
