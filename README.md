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

## Environment configuration

Copy `.env.example` to `.env` and provide the real project values:

```text
VITE_SUPABASE_URL=https://nsgbmfgkxcwrdoipxuyr.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
VITE_GOOGLE_MAPS_KEY=your-google-maps-api-key
```

Restart `npm run dev` after changing `.env`.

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
   supabase secrets set FIREBASE_PROJECT_ID=your-project-id --project-ref nsgbmfgkxcwrdoipxuyr
   supabase functions deploy firebase-phone-auth --project-ref nsgbmfgkxcwrdoipxuyr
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

## Can I connect a custom domain to my towny project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.towny.dev/features/custom-domain#custom-domain)
