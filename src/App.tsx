import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { SavedPropertiesProvider } from "@/contexts/SavedPropertiesContext";
import { useAuth } from "@/contexts/AuthContext";
import { getProfileCompletionStatus } from "@/lib/profileCompletion";
import { isAdminEmail } from "@/lib/admin";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const Index = lazy(() => import("./pages/Index"));
const Auth = lazy(() => import("./pages/Auth"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const RoleSelection = lazy(() => import("./pages/RoleSelection"));
const About = lazy(() => import("./pages/About"));
const Tech = lazy(() => import("./pages/Tech"));
const Careers = lazy(() => import("./pages/Careers"));
const Blog = lazy(() => import("./pages/Blog"));
const Help = lazy(() => import("./pages/Help"));
const PropertyDetails = lazy(() => import("./pages/PropertyDetails"));
const Messages = lazy(() => import("./pages/Messages"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Saved = lazy(() => import("./pages/Saved"));
const Profile = lazy(() => import("./pages/Profile"));
const MyAds = lazy(() => import("./pages/MyAds"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const NotFound = lazy(() => import("./pages/NotFound"));
const NeedRoommate = lazy(() => import("./pages/NeedRoommate"));
const Referrals = lazy(() => import("./pages/Referrals"));
const Coins = lazy(() => import("./pages/Coins"));
const TownyPremium = lazy(() => import("@/pages/HomingoPremium"));
const HomingoAI = lazy(() => import("./components/HomingoAI"));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Sitemap = lazy(() => import("./pages/Sitemap"));
const Tools = lazy(() => import("./pages/Tools"));

const queryClient = new QueryClient();
const PROPERTY_RESUME_ROUTE_KEY = "homingo:resume-property-route";

const AnalyticsRouteTracker = () => {
  const { pathname } = useLocation();
  const previousPagePath = useRef<string | null>(null);

  useEffect(() => {
    const canonicalPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
    const canonicalUrl = `https://www.homingo.site${canonicalPath}`;
    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    const privateRoutes = [
      '/auth',
      '/choose-role',
      '/messages',
      '/notifications',
      '/saved',
      '/profile',
      '/my-ads',
      '/admin',
      '/referrals',
      '/coins',
    ];
    const isPrivateRoute = privateRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
    const robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (isPrivateRoute) {
      const meta = robotsMeta ?? document.createElement('meta');
      meta.name = 'robots';
      meta.content = 'noindex, nofollow';
      if (!robotsMeta) document.head.appendChild(meta);
    } else {
      robotsMeta?.remove();
    }
  }, [pathname]);

  useEffect(() => {
    if (previousPagePath.current === pathname) return;

    previousPagePath.current = pathname;
    window.gtag?.("event", "page_view", {
      page_path: pathname,
      page_location: `${window.location.origin}${pathname}`,
      page_title: document.title,
    });
  }, [pathname]);

  return null;
};

const PropertyRouteResume = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const currentRouteRef = useRef(`${location.pathname}${location.search}${location.hash}`);
  const checkedResumeRouteRef = useRef(false);

  useEffect(() => {
    const currentRoute = `${location.pathname}${location.search}${location.hash}`;
    currentRouteRef.current = currentRoute;

    if (!checkedResumeRouteRef.current) {
      checkedResumeRouteRef.current = true;
      if (location.pathname === "/" && !location.search && !location.hash) {
        try {
          const resumeRoute = window.sessionStorage.getItem(PROPERTY_RESUME_ROUTE_KEY);
          if (resumeRoute?.startsWith("/property/") && !resumeRoute.startsWith("//")) {
            window.sessionStorage.removeItem(PROPERTY_RESUME_ROUTE_KEY);
            navigate(resumeRoute, { replace: true });
            return;
          }
        } catch (error) {
          console.warn("Could not restore the last property page:", error);
        }
      }
    }

    try {
      window.sessionStorage.removeItem(PROPERTY_RESUME_ROUTE_KEY);
    } catch (error) {
      console.warn("Could not clear the saved property route:", error);
    }
  }, [location.hash, location.pathname, location.search, navigate]);

  useEffect(() => {
    const savePropertyRoute = () => {
      if (document.visibilityState !== "hidden") return;
      const currentRoute = currentRouteRef.current;
      if (!currentRoute.startsWith("/property/")) return;

      try {
        window.sessionStorage.setItem(PROPERTY_RESUME_ROUTE_KEY, currentRoute);
      } catch (error) {
        console.warn("Could not save the current property route:", error);
      }
    };

    document.addEventListener("visibilitychange", savePropertyRoute);
    window.addEventListener("pagehide", savePropertyRoute);
    return () => {
      document.removeEventListener("visibilitychange", savePropertyRoute);
      window.removeEventListener("pagehide", savePropertyRoute);
    };
  }, []);

  return null;
};

const ProfileSetupGuard = ({ children }: { children: ReactNode }) => {
  const { user, loading, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const [profileStatus, setProfileStatus] = useState<{ userId: string; pathname: string; completed: boolean } | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [profileExitStatus, setProfileExitStatus] = useState<"idle" | "signing-out" | "error">("idle");
  const profileExitStarted = useRef(false);

  useEffect(() => {
    if (loading) return;
    if (!user || isAdminEmail(user.email)) {
      setProfileStatus(null);
      setProfileError(null);
      return;
    }

    let isCurrent = true;
    setProfileStatus(null);
    setProfileError(null);
    void (async () => {
      try {
        const status = await getProfileCompletionStatus(
          user.id,
          user.user_metadata.profile_setup_required === true ||
            localStorage.getItem("google_setup_required_user_id") === user.id,
        );
        if (!isCurrent) return;
        setProfileStatus({ userId: user.id, pathname: location.pathname, completed: status.completed });
      } catch (error: unknown) {
        if (!isCurrent) return;
        setProfileError(error instanceof Error ? error.message : "Could not check your profile status.");
      }
    })();

    return () => {
      isCurrent = false;
    };
  }, [loading, user, retryCount, location.pathname]);

  const canContinueProfileSetup = location.pathname === "/choose-role" ||
    location.pathname === "/auth/callback";
  const hasCurrentProfileStatus = Boolean(
    user &&
    profileStatus?.userId === user.id &&
    profileStatus.pathname === location.pathname
  );
  const returningToSignup = Boolean(
    navigationType === "POP" &&
    hasCurrentProfileStatus &&
    !profileStatus?.completed &&
    !canContinueProfileSetup
  );

  useEffect(() => {
    if (!returningToSignup || !user || profileExitStarted.current) return;

    profileExitStarted.current = true;
    setProfileExitStatus("signing-out");
    void signOut()
      .then(() => navigate("/auth?mode=signup", { replace: true }))
      .catch((error: unknown) => {
        console.error("Could not return incomplete signup to sign-up:", error);
        profileExitStarted.current = false;
        setProfileExitStatus("error");
      });
  }, [returningToSignup, user, signOut, navigate]);

  useEffect(() => {
    if (!user && location.pathname === "/auth" && profileExitStatus === "signing-out") {
      profileExitStarted.current = false;
      setProfileExitStatus("idle");
    }
  }, [user, location.pathname, profileExitStatus]);

  if (profileExitStatus === "signing-out" && !(location.pathname === "/auth" && !user)) {
    return <RouteLoading />;
  }

  if (!loading && user && !isAdminEmail(user.email)) {
    if (profileError && !canContinueProfileSetup) {
      return (
        <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
          <p>Could not check your profile status: {profileError}</p>
          <button type="button" className="font-semibold text-primary underline" onClick={() => setRetryCount((count) => count + 1)}>
            Try again
          </button>
        </div>
      );
    }

    if (!profileError && !hasCurrentProfileStatus && !canContinueProfileSetup) {
      return <RouteLoading />;
    }

    if (hasCurrentProfileStatus && !profileStatus?.completed && !canContinueProfileSetup) {
      if (returningToSignup && profileExitStatus === "error") {
        return (
          <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
            <p>Could not return to sign-up. Please try again.</p>
            <button
              type="button"
              className="font-semibold text-primary underline"
              onClick={() => {
                profileExitStarted.current = false;
                setProfileExitStatus("idle");
              }}
            >
              Try again
            </button>
          </div>
        );
      }
      if (returningToSignup) return <RouteLoading />;
      return <Navigate to="/choose-role" replace />;
    }
  }

  return children;
};

const RouteLoading = () => (
  <div role="status" aria-live="polite" aria-label="Loading page" className="min-h-screen bg-background">
    <div className="h-16 border-b border-border bg-card">
      <div className="container mx-auto flex h-full items-center gap-3 px-4">
        <div className="h-9 w-9 animate-pulse rounded-lg bg-muted" />
        <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        <div className="ml-auto hidden h-4 w-48 animate-pulse rounded bg-muted md:block" />
        <div className="h-9 w-9 animate-pulse rounded-md bg-muted" />
      </div>
    </div>
    <main className="container mx-auto px-4 py-6">
      <div className="mb-6 space-y-3">
        <div className="h-3 w-44 animate-pulse rounded bg-muted" />
        <div className="h-8 w-64 max-w-full animate-pulse rounded bg-muted" />
        <div className="h-10 w-full animate-pulse rounded-lg bg-muted" />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="aspect-[4/3] animate-pulse bg-muted" />
            <div className="space-y-3 p-4">
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
              <div className="h-3 w-full animate-pulse rounded bg-muted" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </main>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <PropertyRouteResume />
        <AnalyticsRouteTracker />
        <AuthProvider>
          <SavedPropertiesProvider>
            <Suspense fallback={<RouteLoading />}>
              <ProfileSetupGuard>
                <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/about" element={<About />} />
              <Route path="/tech" element={<Tech />} />
              <Route path="/careers" element={<Careers />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/help" element={<Help />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/choose-role" element={<RoleSelection />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/sitemap" element={<Sitemap />} />
              <Route path="/tools" element={<Tools />} />
              <Route path="/tools/:tool" element={<Tools />} />
              <Route path="/property/:id" element={<PropertyDetails />} />
              <Route path="/messages" element={<Messages />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/saved" element={<Saved />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/my-ads" element={<MyAds />} />
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/need-roommate" element={<NeedRoommate />} />
              <Route path="/referrals" element={<Referrals />} />
              <Route path="/coins" element={<Coins />} />
              <Route path="/homingo-premium" element={<TownyPremium />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
                </Routes>
              </ProfileSetupGuard>
            </Suspense>
            <Suspense fallback={null}>
              <HomingoAI />
            </Suspense>
          </SavedPropertiesProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
