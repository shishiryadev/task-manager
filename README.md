# Planline

Turn client requirements into reviewed user stories and a finish date.

- AI-drafted stories with acceptance criteria and MoSCoW priority
- Vague requirements are flagged with a question for the client
- Nothing enters the plan until a person accepts it; CSV export for Jira
- Google sign-in, a private workspace per person, a guided tour and an owner-only visit log

## Stack
Next.js, Supabase (Google sign-in and Postgres with row level security), OpenRouter. If the model is unavailable, a simpler rule-based result is shown and labelled as such.

## Run locally
Copy `.env.example` to `.env.local`, fill it in, then `npm install && npm run dev`.

The database tables are shared by the three apps (`pf_state`, `pf_events`, `pf_shares`). Sign-in needs the Google provider enabled in Supabase.

UI components in `components/bits` come from React Bits; see the licence file there.
