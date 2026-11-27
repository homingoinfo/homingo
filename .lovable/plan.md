## Plan: Clerk Authentication Integration

Since all database RLS policies use `auth.uid()`, we need a **Clerk → Supabase sync** approach:

1. **Install `@clerk/clerk-react`** (Vite-compatible, not Next.js)
2. **Add `CLERK_SECRET_KEY` as a secret** for backend verification
3. **Create `clerk-sync` edge function** — verifies Clerk session, creates/signs-in matching Supabase user, returns Supabase session so RLS policies keep working
4. **Wrap app in `ClerkProvider`** with the publishable key
5. **Update `AuthContext`** — after Clerk sign-in, auto-sync to Supabase behind the scenes
6. **Replace Auth page** — use Clerk's prebuilt `<SignIn>` / `<SignUp>` components
7. **Remove Firebase** — delete firebase.ts and uninstall firebase package

**Key detail**: Users sign in via Clerk UI, but a shadow Supabase account is auto-created so all existing database queries, RLS policies, profiles, coins, etc. continue working seamlessly.
