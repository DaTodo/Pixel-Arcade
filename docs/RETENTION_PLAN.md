# RetroPlayForge — proposed retention and security plan (not yet active)

Operator: personally operated; monitored contact support@retroplayforge.com. Confirm legal name and business contact details before publishing the legal pages.

## Suggested data lifecycle to approve

| Record | Proposed retention | Reason |
| --- | --- | --- |
| Unused signup tickets | Expire after 15 minutes; physically remove hourly | Avoid retaining obsolete credentials |
| Unfinished/rejected runs | 30 days after start | Anti-cheat rate limits (longest rolling window is 24 hours), short-term troubleshooting |
| Completed runs including disqualified scores | Keep while account active; remove with account deletion | Scores, XP, achievements and moderation history depend on these rows |
| Account and profile | Until player deletes it; review inactive accounts separately before any inactivity purge | Preserve access and progression |
| Moderation audit | Review retention separately, including any preservation needs and deletion linkage | Fair-play appeals and accountability |
| Guest bests/settings and temporary eligibility flag | Device-local; guest eligibility flag expires logically after 24 hours | Local play and discourage immediate age retries |
| Vendor logs/backups | Confirm actual Cloudflare, Supabase, Resend and CDN retention/controls; do not promise immediate purge | Security and operational support |

## Proposed database job (not scheduled)

Only after operator approves, enable Supabase Cron and schedule **one hourly** internal job with these bounded deletes. No completed runs, profiles or audit rows are deleted. Run in a transaction on a branch/test project first, inspect candidate counts, validate actual job completion and document retention. No user identifiers are included in job output. Cron job metadata and logs also need retention review.

```sql
-- Preview only: read-only counts; no existing player progress is affected.
select count(*) from arcade_age.signup_tickets where expires_at <= now();
select count(*) from public.arcade_runs
where finished_at is null and started_at < now() - interval '30 days';
-- Proposed scheduled statement (only after approval):
delete from arcade_age.signup_tickets where expires_at <= now();
delete from public.arcade_runs where finished_at is null
  and started_at < now() - interval '30 days';
```

## Launch checks

- Test the monitored support inbox from an external address, and reply; establish a privacy/parent request handling process. Do not ask people to send passwords, identity documents or children's full birthdates by email.
- Review provider logs/identifiers and guest network requests, especially before age screening; confirm the service's audience classification and applicable COPPA requirements with qualified counsel. The age screen does not prove age or guarantee compliance.
- Check any known existing child accounts through a privacy-preserving process; no bulk deletion or new parent workflow has been authorized.
- Validate signup, email confirmation, login, recovery, anti-cheat and account deletion with a disposable account. Confirm authentication hooks remain active and production CAPTCHA is configured, including deletion reauthentication.
- Keep the privacy notice and terms private until counsel/operator approve the actual data practices, contact details and retention commitments. Do not add ads or visitor analytics before this review.
