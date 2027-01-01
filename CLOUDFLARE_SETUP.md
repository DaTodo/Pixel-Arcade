# Cloudflare hosting for RetroPlayForge

1. Extract this archive and commit its contents at the GitHub repository root.
2. Cloudflare Workers & Pages: create a new project from GitHub.
3. For Workers Static Assets, select the repository and set the deploy command to `npx wrangler deploy` (no build command is necessary). For Pages, use Framework preset None, production branch main, build command `exit 0`, output directory `dist`.
4. A deployment may be publicly accessible even before adding the domain. Complete privacy/terms and account deletion, email verification, username moderation, basic abuse protection and a child-safety review before publicly deploying. Use an access-protected preview environment for tests.
5. Attach retroplayforge.com once ready. In Supabase Authentication > URL Configuration, set Site URL to the production origin and add its exact trailing-slash URL to redirect URLs. Preserve the private preview origin. Test signup, confirmation, password reset, score submission and cross-device login. Set up production SMTP.
6. Do not rerun the SQL migrations on the existing project. Existing account records are preserved; local guest records are origin-specific. Community scores are not cheat-proof.

The frontend configuration contains only the project's public URL and publishable key. Never include service-role keys, database passwords or private credentials.

## SEO pages
The built static pages, robots.txt, sitemap.xml and social previews are committed in dist. No build command change is required. After changing src/arcade.html or dist/game-pages.js, run `npm run build:seo` and commit the generated output. See [SEO setup](docs/SEO_SETUP.md) for Search Console verification.
