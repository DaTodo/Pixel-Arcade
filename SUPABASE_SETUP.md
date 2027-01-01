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


## Anti-cheat upgrade (existing projects)

Run `supabase/migrations/003_arcade_anti_cheat.sql` once, after 001 and 002, in the Supabase SQL Editor. It is an additive migration: completed scores, XP and profiles stay intact; unfinished ranked runs are closed. The site uses the same RPC signatures, so it can be deployed before this migration. Server protection is not active until the migration succeeds.

- Ranked runs have a server-created start time and a single active ticket per account across devices. Starting a new ranked run closes any unfinished older ticket. Accepted, rejected, expired and superseded tickets cannot submit again.
- Score units and conservative time/score rules vary by game; invalid submissions close their ticket without saving a score. A rejected or failed online run does not remove the local best.
- Account-wide start limits: one start per second, 30 per rolling minute, 500 per rolling day. Tickets expire after two hours, including pauses.
- Positive-score runs taking at least ten server-measured seconds may award 25 XP, up to 100 eligible runs in a rolling day. Shorter runs still count for high scores, First Score and game exploration; XP-based run-count achievements use eligible runs. Legacy progress is unchanged. These are anti-farming safeguards, not a guarantee against automation.
- A database administrator can privately review `arcade_runs.close_reason` or set `disqualified_at` on a completed run after reviewing evidence. This excludes it from online bests, rankings and progression without deleting it; setting the column back to NULL restores it. Do not automatically ban players based on rejected runs.
- This version does NOT verify game inputs or replay gameplay. Patient cheaters can still submit plausible scores or automate play. Use community rankings only, not cash prizes. A later upgrade should verify deterministic replays on a trusted server.

Test all five games signed in, check personal and community scores, restart a game, and try a second tab. The old ticket should no longer count online. Confirm guest play remains available. The database migration and regression SQL should be tested in a disposable Supabase project before production when possible; never run test fixtures against production.

## Administrator dashboard

Run `supabase/migrations/004_arcade_admin.sql` after 003. It creates a non-exposed `arcade_operator` schema, a private admin allowlist and a moderation audit log. No accounts receive administrator privileges by default. Bootstrap the verified owner account separately in the SQL Editor using its exact Auth user ID (obtain the ID in Authentication > Users). Never base authorization on a mutable display name.

```sql
insert into arcade_operator.admins(user_id) values ('OWNER_AUTH_UUID') on conflict do nothing;
```

The owner can then sign in at the arcade, open their profile and select **Admin dashboard**. The dashboard shows account/profile counts, ranked activity, player directory (no email addresses), and accepted/rejected/disqualified runs. Review evidence before disqualifying; restoration reverses score exclusion and both actions record a reason in the private audit log. Direct visits to admin.html do not grant data access. All admin calls require the allowlist and an active Auth session. To revoke admin rights, remove the matching allowlist row via the SQL editor.

Ranked player activity is not website visitor analytics. The dashboard does not delete accounts, suspend players, change game availability or send announcements. Those are separate upgrades. Never put an admin or service-role key in the browser.

## Account deletion

Run `005_arcade_account_deletion.sql` after 004 and deploy `supabase/functions/arcade-delete-account` with JWT verification enabled. The Edge Function also verifies the JWT with Auth, requires a new password-authenticated session less than five minutes old via the database, rejects administrator accounts, and calls Auth Admin deleteUser with the verified user ID only. The service-role key stays in the function environment. No password is sent to the Edge Function: the arcade reauthenticates directly with Supabase Auth. The existing foreign-key cascades remove the player's profile and online runs (including XP/achievements derived from runs), plus related score-moderation records. Existing guest/device records are not deleted. Provider logs and backups may persist for their retention periods. Test with a disposable account only; never delete the owner or a real player's account for testing.

## Neutral age screen (migration 006)

Apply `supabase/migrations/006_neutral_signup_age_screen.sql` before deploying the frontend. On the Supabase dashboard, after the updated site is deployed, open Authentication → Auth Hooks, select Before User Created, enable the Postgres hook and select `public.arcade_before_user_created`. Do not replace any existing hook without review. Verify a new eligible test signup and that a direct signup lacking a ticket is rejected. Existing sign-in/password reset do not use the hook. Guest gameplay remains available; the screen has no parental-account flow. Birth month/year is not stored in arcade tables, but check infrastructure logging and retention. The month of the 13th birthday is treated conservatively as ineligible until the next month because the day is not collected. The browser-only retry restriction is not identity verification. Expired tickets are removed on later eligible ticket requests. Review COPPA applicability, data practices and existing known-child accounts before public launch.

## Turnstile bot protection (staged, not active until configured)

1. In Cloudflare Turnstile create a Managed widget for `retroplayforge.com`; disable pre-clearance. Copy only its public Site Key into `dist/turnstile-config.js`. Never commit the secret key.
2. Deploy the updated site before enabling Supabase CAPTCHA. The widget is loaded lazily when players request sign-in, eligible registration, password reset or account deletion password verification; it is not loaded merely by entering guest play or the age-selection screen. Tokens are one-use and not saved by the app.
3. In Supabase Authentication settings, Bot and Abuse Protection, enable CAPTCHA, choose Turnstile and enter the private Secret Key directly. Save. Do not enable before a production-key deployment; it would prevent login/signup/reset and deletion verification.
4. Test eligible signup and email confirmation, existing sign-in, reset password and deletion of a disposable account, and confirm guest games work. If account actions fail, disable CAPTCHA temporarily while troubleshooting rather than changing the age hook. Do not use Turnstile test keys in production.
5. Review Cloudflare CAPTCHA processing and disclosures before publishing the privacy notice; Turnstile is not age verification.

## Automatic retention (migration 007)

The production database has applied `supabase/migrations/007_arcade_automatic_retention.sql`. Do not rerun it in production. Supabase Cron schedules `retroplayforge-retention-hourly` at minute 17 every hour. The private invoker-only function removes up to 5,000 expired signup tickets and 5,000 unscored unfinished runs older than 30 days per invocation. It excludes moderation-audited runs and all completed runs. Existing player accounts and progression remain intact. See `docs/RETENTION_PLAN.md` for monitoring and `tests/retention.sql` for rollback-only fixture tests (requires a player profile; use a test database for repeat runs). The job does not delete vendor logs or inactive accounts.

## Admin gameplay analytics (migration 008)
The analytics endpoint reuses the existing private administrator allowlist and active session check. Reports cover the last 7, 30 or 90 UTC calendar days, including today. Accepted completed runs are grouped by finish date; disqualified runs and deleted accounts are excluded. Elapsed time includes pauses. Repeat players completed runs on more than one UTC day. New accounts use Auth creation dates and include unconfirmed accounts still present. No guest tracking, new data tables, individual identifiers or new cookies. Use Cloudflare Web Analytics separately for site visits. Apply `supabase/migrations/008_arcade_admin_analytics.sql` once if not already applied. Test with an admin login and verify a regular account cannot access the analytics RPC.
