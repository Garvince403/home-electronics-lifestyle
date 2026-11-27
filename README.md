# Nest & Current

A static affiliate site starter for home electronics, appliances, and everyday living. The public homepage works without a database; a Supabase project enables live guide and curated product-pick management at `admin.html`.

## Supabase setup

1. Create a Supabase project.
2. In the Supabase SQL Editor, run `supabase-schema.sql`. This creates the guides and products tables, admin allowlist, row-level security policies, and six starter guide records. Product picks are added manually in the dashboard.
3. In Supabase Authentication, create an email/password user for yourself. Public sign-up is not needed.
4. Add your admin email to the allowlist from the SQL Editor, using the same email as the Supabase user:

   ```sql
   insert into public.site_admins (email)
   values (lower('you@example.com'))
   on conflict (email) do nothing;
   ```

5. Copy the Project URL and anon/public key from the Supabase project API settings into `supabase-config.js`.
6. Replace `YOUR_ASSOCIATE_TAG` in the starter Amazon links with your Associates tag. Use links for the marketplace where your Associates account is registered.
7. Deploy the site to a static host over HTTPS. Visit `/admin.html` to sign in and manage guides.

The anon/public key is intended for browser use; the database policies restrict edits to emails in `site_admins`. **Never put a Supabase service-role key in this site or repository.**

The homepage's **Top Picks** are manually curated and are not an automatic Amazon Best Sellers ranking. Add only products and tracked links you have selected.

If Supabase is not configured, the homepage displays the built-in starter guide cards and an empty Top Picks section; the dashboard shows setup instructions. Keep the starter content until the database is configured and seeded.
