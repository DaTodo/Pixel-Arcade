# Connect RetroPlayForge to Supabase
1. Create a free project at https://supabase.com/dashboard. Keep the database password private.
2. In **SQL Editor**, create a new query. Paste and run `supabase/migrations/001_arcade_accounts.sql` once on the new project.
3. In the project's **Connect** dialog / API Keys settings, copy the HTTPS Project URL and the **publishable** key (or legacy anon key). Never use the secret/service-role key or database password in frontend code.
4. Set both values in `dist/cloud-config.js` and redeploy `dist/`.
5. In **Authentication > URL Configuration**, set the Site URL to the arcade's deployed URL (currently https://pixel-arcade-kh.totalrabbit64.chatgpt.site) and add that exact URL with trailing slash to Redirect URLs. Add your permanent custom domain when available. Keep email confirmation enabled and configure a production email provider before launching publicly.
6. Test creating two accounts, email confirmation, username uniqueness, completed game runs, leaderboard periods, cross-device sign-in and sign-out.

Guest scores stay on-device; old guest scores are not automatically uploaded. Only accounted completed runs submit. Cloud scores are **unverified community scores**: server-owned single-use runs and rate/score bounds help, but full replay verification is not included. Do not offer prizes based on these scores. Public launch requires a privacy and child-safety review, account deletion/retention process and abuse moderation. The deployment is kept private until explicitly opened.

## Player progression upgrade (existing projects)
Run `supabase/migrations/002_arcade_progress.sql` in the SQL Editor after migration 001. It preserves existing accounts and scores. Positive-score completed cloud runs earn 25 XP each; every 100 XP increases the player level. Six achievements and a preset avatar appear on the player's own profile. Email stays private. No guest scores are imported and progression is not cheat-proof.

## RetroPlayForge launch
The rebrand uses the same Supabase project, SQL schema, game IDs and browser storage keys. Do not rerun either migration. Once a permanent domain is live, update the Supabase Site URL and allowlist the exact production origin with a trailing slash. Keep the existing private preview origin allowed for testing. Verify new registrations, confirmation links, password reset links and existing accounts before opening the public site. Local guest records remain tied to the browser origin; signed-in cloud records remain available on the new domain.
