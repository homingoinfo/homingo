# Welcome to your towny project

## Project info

**URL**: https://towny.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use towny**

Simply visit the [towny Project](https://towny.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via towny will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in towny.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## Firebase phone authentication

Phone OTP is verified by Firebase Authentication. Supabase Auth continues to provide the app session, and Supabase remains the database.

1. In Firebase Console, enable **Authentication → Phone** and add the app's web domain to the authorized domains.
2. Add the Firebase web app values to `.env`:

   ```text
   VITE_FIREBASE_API_KEY=your-web-api-key
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project-id
   VITE_FIREBASE_APP_ID=your-web-app-id
   ```

3. Configure the matching Firebase project ID for the Supabase Edge Function and deploy it:

   ```sh
   supabase secrets set FIREBASE_PROJECT_ID=your-project-id --project-ref bhzfrnypikjwkxzguikx
   supabase functions deploy firebase-phone-auth --project-ref bhzfrnypikjwkxzguikx
   ```

The Firebase web values are available in **Firebase Console → Project settings → Your apps**. Use Firebase's configured test phone numbers before testing with real SMS.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [towny](https://towny.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

For other deployment platforms, add these environment variables to the production environment before building:

```text
VITE_SUPABASE_URL=your-supabase-project-url
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

These are embedded into the frontend at build time, so redeploy after adding or changing them. The app displays a configuration message if either value is missing.

Google sign-in and email confirmation callbacks use `https://www.homingo.site/auth/callback` in production and the local origin during development. Set the Supabase Auth Site URL to `https://www.homingo.site` and add `https://www.homingo.site/auth/callback` and `https://homingo.site/auth/callback` to the Redirect URLs list. In Google Cloud, keep the authorized redirect URI set to Supabase's callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`), not your custom domain.

The site loads the Google Tag Manager container `GTM-W2LFNSQH`. In Google Tag Manager, create a **Google tag** with ID `G-42KTEK0VT8`, set its trigger to **Initialization - All Pages** (or **All Pages**), then submit and publish the container. Do not also add this GA4 ID as a direct `gtag.js` snippet to the site, or page visits may be counted twice.

Apply database changes and deploy the authentication functions before publishing frontend updates:

```sh
supabase db push --project-ref <project-ref>
supabase functions deploy password-login --project-ref <project-ref>
supabase functions deploy complete-google-profile --project-ref <project-ref>
```

The database migrations include the private `property_drafts` table used to autosave unfinished ads to My Ads, admin read policies for user/property records, and the primary admin's database role. Apply the migrations before deploying these frontend updates.

For the Password Verification Attempt hook, apply the database migration, then select `public.hook_password_verification_attempt(event jsonb)` under **Supabase Dashboard → Authentication → Hooks → Password Verification Attempt**. This hook is available on Supabase Team and Enterprise plans. It permits one failed password verification per user every 10 seconds.

## Admin Security Center

The Admin Dashboard's Security Center is protected by database-side admin checks. Apply `supabase/migrations/20261205020000_security_center.sql` before opening the section. It records read-only database posture scans and append-only role/property moderation events; it does not change existing access policies.

The dashboard reports only checks available from Supabase's database metadata. Backup history, external vulnerability scanning, repository secret scanning, successful login/logout telemetry, OTP failure telemetry, administrator MFA, session timeout, and session revocation are marked unavailable until their respective providers or backend enforcement are configured. Verify backup schedules, retention, restore tests, and Auth security settings in the Supabase project dashboard; do not treat unavailable status as proof that those controls are enabled.

## Can I connect a custom domain to my towny project?

Yes, you can!

For the Towny-hosted project, navigate to Project > Settings > Domains and click Connect Domain. For a Vercel deployment, open the Vercel project > Settings > Domains, add `homingo.site` (and optionally `www.homingo.site`), then configure the DNS records shown by Vercel at your domain registrar. Wait for DNS verification and HTTPS provisioning, then update Supabase Auth URL Configuration as described above. If Firebase phone authentication is enabled, also add `homingo.site` and `www.homingo.site` to Firebase Authentication's authorized domains. Redeploy the `password-login` Edge Function after adding a new frontend domain to its CORS allowlist.

The production Vercel hostname `homingo-homingoinfo.vercel.app` redirects to `https://www.homingo.site`, including auth callback paths. Keep the Supabase Site URL and allowed callback URLs set to the custom domain as described above.

Read more here: [Setting up a custom domain](https://docs.towny.dev/features/custom-domain#custom-domain)
