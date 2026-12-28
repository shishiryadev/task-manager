# Planline

Turn client requirements into reviewed user stories and a finish date.

- Turn meeting notes into requirements, risks, questions and AI-drafted stories
- RICE ranking, sprint board and CSV export for Jira
- Trace each story back to the words that asked for it
- Google sign-in, one private workspace shared across the three apps, a guided tour and an owner-only visit log

## Stack
Next.js, Supabase (Google sign-in and Postgres with row level security), OpenRouter. If the model is unavailable, a simpler rule-based result is shown and labelled as such.

## Run locally
Copy `.env.example` to `.env.local`, fill it in, then `npm install && npm run dev`.

The database tables are shared by the three apps (`pf_state`, `pf_events`). Sign-in needs the Google provider enabled in Supabase.

UI components in `components/bits` come from React Bits; see the licence file there.
