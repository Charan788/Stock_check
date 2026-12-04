# StockCheck

StockCheck helps a shop keep its own stock list up to date. A shopkeeper can import a CSV with each item's barcode, name, and quantity. When new goods arrive, they scan the barcode to see whether it is already on their list and how many are in stock, then add the delivered amount. Barcode number checks and Open Food Facts lookups provide extra help when reviewing an item.

## Stack

- Next.js App Router on Vercel
- Supabase Auth with cookie-based SSR sessions
- Supabase Postgres with Row Level Security
- Open Food Facts product catalog

## Configure Supabase

1. Create a Supabase project.
2. In Project Settings → API, copy the project URL and publishable key into .env.local using .env.example as the template. The publishable key is safe for browser use; never put a service-role or secret key in a NEXT_PUBLIC_ variable.
3. In SQL Editor, run supabase/migrations/202612040001_stockcheck_setup.sql.
4. For an existing install, also run supabase/migrations/20261204071334_stock_quantities_and_receiving.sql. This adds stock counts and the safe stock-receiving action. Run it before deploying the updated app.
5. In Authentication → URL Configuration, set the site URL to your deployed URL and add these redirect URLs:
   - http://localhost:3000/auth/callback
   - https://YOUR-VERCEL-DOMAIN/auth/callback
6. Create your account through the sign-in page. To make the first account an admin, run the SQL below in Supabase SQL Editor, replacing the email:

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
- product quantity is the shop's current count; importing a CSV replaces counts for barcodes in that file and leaves other saved items alone.
- delivery quantities are added through the receive_stock database function, which only changes the signed-in user's matching barcode.
- scan_events are visible to their owner and administrators. Users may create their own scan events; only admins can delete events.
- profiles are private to their owner and administrators.
- RLS remains the data boundary even if someone bypasses a page.

## Product match limits

The catalog match compares the words entered as the expected product with the product name and brand returned for the barcode. Catalog records can be missing or use different wording, so the match is a review signal, not product authentication.
