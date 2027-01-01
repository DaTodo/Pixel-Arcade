# RetroPlayForge — privacy notice and terms (working draft, not for publication)

Review the actual data practices, owner/operator identity, contact email, phone and mailing address, retention timeframes, and children's consent workflow with qualified counsel before publishing. Do not use this draft as a claim of compliance. Owner decision: neutral age screening for new accounts; guests may play without accounts; no parental accounts or verified parental-consent workflow at this time. Proposed monitored contact: support@retroplayforge.com (confirm mailbox before publication).

## Draft privacy notice

**Operator:** [legal name and required contact details to confirm]. **Effective:** [date of actual publication].

RetroPlayForge provides original games in the browser. Guest play does not require an account. Game records and settings may be saved on the browser/device. If you create an account, the service processes your email address, authentication credentials through Supabase Auth (not stored in arcade profile tables), public username, preset avatar, completed and attempted game runs, scores, timestamps, XP/levels and achievements. Account sessions and security-related logs may include IP addresses, device/browser details, and technical identifiers. Score moderation records may include a reason, time, and administrator identifier. Do not use a real name or contact information as a public username.

We use the data to provide gameplay, authenticate players, save scores and progress, publish rankings, detect abuse, moderate scores, deliver authentication emails, and protect and operate the site. Usernames and high scores are displayed on community leaderboards. Email addresses are not shown on those leaderboards. Administrative access is restricted. Service providers currently include Cloudflare (hosting and delivery), Supabase (authentication, database and functions), Resend (authentication email delivery), and jsDelivr (delivery of the browser SDK). Review the providers' logging, processing and retention settings before publication. No ad or visitor analytics integration has been added to the arcade source as of this draft.

**Retention and deletion:** the current database has no automated deletion schedule for unused/expired runs or inactive accounts. Self-service deletion is designed to remove the online account, profile, scores and derived progression through cascading database deletion; device-local scores and preferences remain unless the browser's site data is cleared. The Auth account deletion process does not necessarily erase service-provider logs/backups immediately. Before publication set and implement specific retention timeframes for each category and confirm provider retention policies. Provide a monitored privacy contact for access/deletion requests, parents' requests, and administrator accounts that cannot self-delete.

**Children:** the owner wants children to be able to participate as guests. New registration begins with a neutral birth-month/year screen. Birth dates are not stored in arcade tables; eligible submissions are checked transiently by the backend, which issues a short-lived single-use signup ticket. Guests identified by the screen are directed to local play; a temporary device-local eligibility flag discourages immediate retries. Verify the Auth hook is enabled, and review infrastructure logging and guest data collection. Do not collect personal information from children under 13 where COPPA requires parental consent until a verified consent workflow and appropriate direct notices are implemented. The site does not yet implement such a workflow. Determine whether the service is general audience, mixed audience or directed primarily to children, and implement the applicable signup/guest experience, parental review and revocation, retention/deletion policy, disclosure controls, and written security program. Avoid behavioral advertising and unnecessary identifiers. Do not publish a promise that consent has been completed or that guest functionality is automatically exempt.

## Draft terms of service

RetroPlayForge offers casual browser games. Accounts are optional for guest play. Keep your password private, select a non-identifying username, and only access accounts you are authorized to use. Do not harass others, impersonate players, automate abusive requests, manipulate scores, or attempt to compromise the site. We may review and disqualify or restore online scores based on evidence. Score checks do not guarantee fair play, and community rankings are not tied to prizes. The arcade and game availability may change; there is no guarantee of uninterrupted service or retention of a particular ranking. You may delete your account; this removes online scores and progress. Device-local records can be cleared separately. [Confirm age/parent account rules, appeal/contact process, applicable law, intellectual-property ownership, liability language, and consumer disclosures with counsel before publication.]

## Review checklist

- Confirm public contact details and the responsible operator.
- Verify the neutral age-screening flow and Auth hook; assess applicability of COPPA and guest data practices. Do not introduce under-13 accounts without the required consent and notices.
- Review existing child accounts if actual knowledge exists; do not simply treat an email checkbox as verifiable consent.
- Set data retention periods and implement cleanup for logs, closed runs and inactive data where appropriate.
- Document security program and vendor/relevant disclosure review.
- Verify account deletion with a disposable test account; confirm actual provider backup/log retention.
- Only after approval place finalized notices in the public dist directory and link them from all relevant pages and signup.

References: FTC COPPA FAQ https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions ; FTC six-step COPPA plan https://www.ftc.gov/business-guidance/resources/childrens-online-privacy-protection-rule-six-step-compliance-plan-your-business ; Supabase user management https://supabase.com/docs/guides/auth/managing-user-data .
