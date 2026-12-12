# Supabase Auth setup

The app's account screens and auth callbacks are implemented. They need project settings before Supabase can create accounts or send email.

## App environment

Copy `.env.example` to `.env.local`, then set:

- `NEXT_PUBLIC_SUPABASE_URL`: the project's URL from Supabase API settings.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the project's publishable key. Do not use a service-role key here.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only Supabase service-role key used by the challenge library to keep reference solutions private and record successful attempts. Never prefix it with `NEXT_PUBLIC_` or expose it to client code.
- `NEXT_PUBLIC_SITE_URL`: the exact site origin, such as `http://localhost:3002` locally and the deployed HTTPS origin in production.

Restart the Next.js server after changing environment values.

## Supabase Auth settings

1. Enable email and password sign-in. To open registration for all users immediately without waiting for confirmation emails or hitting free-tier email rate limits (AUTH-02), toggle **Confirm email** to **OFF** in Supabase under `Authentication -> Providers -> Email`.
2. Set the Auth Site URL to `NEXT_PUBLIC_SITE_URL`.
3. Add local and deployed callback destinations to the Auth redirect URL allowlist: `http://localhost:3002/auth/callback` and `https://YOUR_DOMAIN/auth/callback`.
4. Keep the confirmation email link on the app callback if email confirmation is enabled. The callback supports both Supabase's PKCE `code` and token-hash links.
5. Keep password recovery links on the callback with `next=/reset-password`; the app exchanges the link and then presents the new-password form.
6. Configure custom SMTP before launch if email confirmation is required. Supabase's built-in sender is rate-limited and intended for trying the flow, not production email delivery.

Sign-up stores `full_name`, `developer_role`, `experience_level`, and optional `gender` as Supabase auth user metadata. They are profile preferences, not authorization roles. No separate profile table is required for this first version.

## Challenge library database

Apply every file in `supabase/migrations/`, in filename order (see the list in README.md, Supabase Setup), to the Supabase project before enabling community challenge storage. The first one is `supabase/migrations/202611070001_challenge_library.sql`. The migration creates challenge, hidden solution, and attempt tables with row-level security. Public challenges can be listed, private challenges are owner-only, and creators can see account names and timestamps for people who tried their challenges. Solver code is not written to the attempt table.
