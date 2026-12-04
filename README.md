# StockCheck

StockCheck is a barcode operations workspace. Team members validate GS1 check digits, compare a scanned product with an expected product name using the Open Food Facts catalog, save catalog matches into inventory, and review scan history. Administrators can view profiles, products, and scan events across the workspace and remove product or scan records.

## Stack

- Next.js App Router on Vercel
- Supabase Auth with cookie-based SSR sessions
- Supabase Postgres with Row Level Security
- Open Food Facts product catalog

## Configure Supabase

1. Create a Supabase project.
2. In Project Settings → API, copy the project URL and publishable key into .env.local using .env.example as the template. The publishable key is safe for browser use; never put a service-role or secret key in a NEXT_PUBLIC_ variable.
3. In SQL Editor, run supabase/migrations/202612040001_stockcheck_setup.sql.
4. In Authentication → URL Configuration, set the site URL to your deployed URL and add these redirect URLs:
   - http://localhost:3000/auth/callback
   - https://YOUR-VERCEL-DOMAIN/auth/callback
5. Create your account through the sign-in page. To make the first account an admin, run the SQL below in Supabase SQL Editor, replacing the email:

   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'you@example.com';

   Sign out and back in so the refreshed JWT contains the admin claim. Admin status is read from trusted app_metadata, never from user-editable metadata.

Email confirmation can be enabled in Supabase Auth. The callback route exchanges the confirmation code and returns the user to the workspace.

## Run locally

Use Node.js 20.9 or newer.

    npm install
    Copy-Item .env.example .env.local
    # Fill in the Supabase URL and publishable key
    npm run dev

## Deploy

Import the GitHub repository into Vercel. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY for Preview and Production, then deploy. Add the Vercel URL to the Supabase Auth redirect URL allowlist.

## Access model

- /dashboard, /inventory, /settings, and /admin require a verified Supabase session.
- /admin additionally checks the verified app_metadata.role === "admin" claim.
- products rows are scoped by owner_id; administrators can view/manage all product rows.
- scan_events are visible to their owner and administrators. Users may create their own scan events; only admins can delete events.
- profiles are private to their owner and administrators.
- RLS remains the data boundary even if someone bypasses a page.

## Product match limits

The catalog match compares the words entered as the expected product with the product name and brand returned for the barcode. Catalog records can be missing or use different wording, so the match is a review signal, not product authentication.
