# RetroPlayForge — retention and security plan (hourly cleanup active)

Operator: personally operated; monitored contact support@retroplayforge.com. Confirm legal name and business contact details before publishing the legal pages.

## Approved arcade data lifecycle and remaining provider reviews

| Record | Retention | Reason |
| --- | --- | --- |
| Unused signup tickets | Expire after 15 minutes; physically remove hourly | Avoid retaining obsolete credentials |
| Unfinished/rejected unscored runs | 30 days after start, excluding runs with moderation audit links | Anti-cheat rate limits (longest rolling window is 24 hours), short-term troubleshooting |
| Completed runs including disqualified scores | Keep while account active; remove with account deletion | Scores, XP, achievements and moderation history depend on these rows |
| Account and profile | Until player deletes it; review inactive accounts separately before any inactivity purge | Preserve access and progression |
| Moderation audit | Review retention separately, including any preservation needs and deletion linkage | Fair-play appeals and accountability |
| Guest bests/settings and temporary eligibility flag | Device-local; guest eligibility flag expires logically after 24 hours | Local play and discourage immediate age retries |
| Vendor logs/backups | Confirm actual Cloudflare, Supabase, Resend and CDN retention/controls; do not promise immediate purge | Security and operational support |

## Active database job

The operator approved periodic cleanup. Migration `007_arcade_automatic_retention.sql` enables Supabase Cron and schedules `retroplayforge-retention-hourly` at minute 17 each hour (UTC schedule). Its private, invoker-only database function removes up to 5,000 expired tickets and 5,000 unscored unfinished runs older than 30 days per invocation, skips locked rows, and excludes any run referenced by a moderation audit record (to prevent cascading deletion). Completed and disqualified scored runs, profiles, user accounts, and moderation audit history are not deleted by this job. No inactive-account purge is scheduled.

A rollback-only fixture test verified both cleanup and preservation; a direct production invocation completed successfully without removing any records at that time. The named recurring job is active; monitor its first scheduled execution in Supabase Cron. Use the following read-only status query:

```sql
select jobid,jobname,schedule,active from cron.job where jobname='retroplayforge-retention-hourly';
select status,start_time,end_time,return_message from cron.job_run_details
where jobid=(select jobid from cron.job where jobname='retroplayforge-retention-hourly')
order by start_time desc limit 10;
```

Job metadata and provider logs require a separate retention review; no vendor log purge is configured here.

## Launch checks

- Test the monitored support inbox from an external address, and reply; establish a privacy/parent request handling process. Do not ask people to send passwords, identity documents or children's full birthdates by email.
- Review provider logs/identifiers and guest network requests, especially before age screening; confirm the service's audience classification and applicable COPPA requirements with qualified counsel. The age screen does not prove age or guarantee compliance.
- Check any known existing child accounts through a privacy-preserving process; no bulk deletion or new parent workflow has been authorized.
- Validate signup, email confirmation, login, recovery, anti-cheat and account deletion with a disposable account. Confirm authentication hooks remain active and production CAPTCHA is configured, including deletion reauthentication.
- Keep the privacy notice and terms private until counsel/operator approve the actual data practices, contact details and retention commitments. Do not add ads or visitor analytics before this review.
