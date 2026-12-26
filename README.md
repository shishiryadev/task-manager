# Planline

Turn what a client said into reviewed user stories, then see how scope and team size move the ship date.

## The problem
Requirements arrive as loose sentences, and release dates are promised before anyone has tested them against capacity.

## What it does
- **Drafts stories** with size and acceptance criteria, one per client point, and keeps the link to that point.
- **Flags vague wording** ("faster", "easy") and suggests the question to ask.
- **Human review.** Nothing enters the plan until it is accepted.
- **Forecasts the date** with 2,000 simulated runs over varying team speed and story size. No AI is used for the date.
- **Fallback.** If the AI service is unavailable, basic drafts come from a wording check and the app says so.

## Stack
Next.js, Supabase (rate limits), OpenRouter (server-side only), React Bits components.

## Run it
```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

## Limits
Open demo with no sign-in; the plan resets on reload. Client points are sent to a third-party model, so do not enter confidential text.
