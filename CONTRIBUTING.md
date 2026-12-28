# Contributing

Bug reports, ideas and pull requests are welcome.

## Set up

1. Run the [backend](https://github.com/ankanhq/rowmira-backend) on `http://localhost:8000`.
2. Copy `.env.example` to `.env` and add the URL and anon key of a Supabase project (the free tier works).
   Turn on anonymous sign-ins there to use the guest button.
3. `npm install`, then `npm run dev`.

## Before you open a pull request

- `npm test` and `npm run build` pass.
- Look at your change in light and dark themes, and at phone width.
- Use the colour tokens in `src/index.css`. Yellow (`marker`) is only for evidence rows.
- Keep one change per pull request, and add a screenshot if it's visible.
