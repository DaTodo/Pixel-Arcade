# Search discovery and sharing

The static site generates six public pages: the home page and one dedicated URL per game. Each has a unique title, description, canonical URL, social preview and structured data. Navigation uses normal links. No additional tracking or cookies are introduced.

## Updating game pages
Edit src/arcade.html and dist/game-pages.js, then run:

```sh
npm run build:seo
npm run test:seo
````

Commit the generated HTML, sitemap, robots.txt and any updated social PNGs. Social artwork was generated using the original game's drawArt code; scripts/generate-social.mjs is an optional developer utility requiring @napi-rs/canvas installed locally. The committed output is sufficient for production. The existing Cloudflare Workers deploy command remains unchanged.

## Google Search Console
1. Open https://search.google.com/search-console/ and add the Domain property retroplayforge.com.
2. Copy Google's DNS TXT verification value. In Cloudflare DNS for retroplayforge.com, add a TXT record with name @ and the exact supplied value. Keep existing DNS records.
3. Once Google verifies ownership, go to Sitemaps and submit https://retroplayforge.com/sitemap.xml.
4. Inspect the home URL and each game URL in URL Inspection; request indexing if desired. Review indexing and performance reports later. Submission does not guarantee indexing or rankings.

## Deployment verification
After Cloudflare deploys, open https://retroplayforge.com/robots.txt and https://retroplayforge.com/sitemap.xml. Confirm the five game URLs return their respective pages and the six /social/*.png images load. Test game launch, login, and leaderboard navigation. Check the canonical URL and social image on each page.
