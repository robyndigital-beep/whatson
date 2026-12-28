# What's On? — London

A mobile-friendly events discovery app for London, aimed at ages 16–25.

## Stack
- Next.js 15 + TypeScript
- Supabase Postgres database
- Ticketmaster Discovery API
- Netlify hosting
- GitHub Actions for the nightly imports
- GitHub for source control

## 1. Create the database
1. Create a project at https://supabase.com.
2. Open **SQL Editor**.
3. Run the complete contents of `supabase/schema.sql`.
4. In Project Settings → API, copy the Project URL, anon/public key, and service-role key.

## 2. Get a Ticketmaster API key
Register for a Discovery API key at https://developer.ticketmaster.com/.
Keep it private. Do not put it in a `NEXT_PUBLIC_` variable or commit it to GitHub.

## 3. Run locally
Requires Node.js 20 or later.

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local` with your Supabase URL and keys, Ticketmaster API key, and long random values for `CRON_SECRET` and `ADMIN_SECRET`.

```bash
npm run dev
```

Open http://localhost:3000.

## 4. Deploy and import
1. In Netlify, import this repository and add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_SECRET` and `CRON_SECRET` as environment variables. Netlify then publishes each change to `main`.
2. In GitHub, under Settings > Secrets and variables > Actions, add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
3. The **Nightly import** workflow collects places and events each night. Run it by hand from the Actions tab to test it.

## 5. Admin page
Open `/admin` and enter the `ADMIN_SECRET` value. The secret is kept in the current browser tab's session storage and sent only to server API routes. Change it if it is ever exposed.

## Important implementation notes
- Ticketmaster imports upsert by `(source, external_id)`, so repeated imports update an event rather than create a duplicate.
- Events in the past are hidden. Ticketmaster events marked cancelled are skipped; previously imported cancelled events are hidden by the status cleanup if their status is updated to `cancelled` by a future reconciliation. For robust cancellation reconciliation, extend the importer to check known IDs or a Ticketmaster event detail lookup.
- Ticketmaster age restriction metadata is not consistently supplied. This app deliberately treats unknown age as **“Check with organiser”**. It only marks an event 18+ when the API explicitly signals `legalAgeEnforced`; verify this mapping against the fields returned for your Ticketmaster account and event inventory.
- The "I'm going" endpoint hashes a random browser-local device token and stores only the hash. It is not identity verification: clearing browser storage or using another device can create another vote. It is designed to avoid collecting names or accounts.
- Saved events are stored only in local browser storage and are not synced across devices.
- The area mapping is a best-effort label based on venue text, not GPS or user location. Admins can correct local listings.
- Add rate limiting / bot protection at the edge before public launch. The API currently has no sign-up and no location tracking.
- Ticket links open the organiser/Ticketmaster page in a new tab. Always verify age restrictions with the organiser before attending.
