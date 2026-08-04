# Saveeee

Save money, and let your friends bribe you into it. A friend can propose
*"if you save $500, I'll buy you an ice cream"*; you track your savings by
listing your funds, and the milestone flips to **Reached** when the total
crosses the target.

## Pages

| Route | What it is |
| --- | --- |
| `/` | Landing page |
| `/signup`, `/signin` | Email + password auth |
| `/friends` | Send, accept, decline and cancel friend requests |
| `/funds` | Add and remove funds; the total drives every milestone |
| `/milestones/for-me` | What friends have offered you, and how close you are |
| `/milestones/proposed` | What you've promised friends — read-only once created |
| `/milestones/new` | Propose a milestone for a friend |

## Stack

- Next.js 15 (App Router, server components, server actions)
- Supabase Postgres, reached with the service-role key from the server only
- Hand-rolled auth: bcrypt password hashes, an HS256-signed session cookie
  (`jose`), no Supabase Auth

Authorization lives in application code — every query is scoped by the
signed-in user's id. Because the browser never talks to Supabase, RLS is
enabled with no policies so the anon key can't read anything if it leaks.

## Setup

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql)
   in its SQL editor.
2. `cp .env.example .env.local` and fill in the three values. Generate the
   session secret with:
   ```sh
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Install and run:
   ```sh
   npm install
   npm run dev
   ```

## Tests

Both suites run against a throwaway postgres + PostgREST pair in Docker that
mirrors how Supabase serves the app (`service_role` bypasses RLS, same wire
API), so no cloud project is needed.

```sh
./scripts/local-stack.sh up      # start containers, load the schema
./scripts/local-stack.sh test    # data layer: constraints, scoping, progress maths
./scripts/local-stack.sh dev     # serve the app on :53001 against the stack
./scripts/local-stack.sh e2e     # headless-browser walkthrough (needs `dev` running)
./scripts/local-stack.sh down
```

`npm run typecheck` and `npm run build` cover the rest.

## Notes

- Amounts are `numeric(14,2)` and are sent to Postgres as strings, so no
  floating-point drift.
- Milestones have no update or delete path anywhere in the app — a promise is
  a promise.
- Friendships are one row per pair, deduped in both directions by a unique
  index on `(least(a,b), greatest(a,b))`.
