# RetroPlayForge — local demo / development branch

This branch is your sandbox. It is based on the annotated production code but its
cloud configuration is intentionally blank: all games run as guests and use local
browser records. The launcher also blocks production API requests. It **does not**
deploy anything to Cloudflare or Supabase.

## Windows: one-click launch

1. Install [Node.js LTS](https://nodejs.org/) once if you do not already have it.
2. Clone this branch in a **separate folder** so your production checkout is untouched:

   ```cmd
   git clone --branch demo --single-branch https://github.com/DaTodo/Pixel-Arcade.git RetroPlayForge-Demo
   cd RetroPlayForge-Demo
   ```

   Alternatively, select the demo branch in GitHub, click Code → Download ZIP,
   and extract the complete ZIP.
3. Double-click `Run-Demo.bat`. It rebuilds HTML and starts a local server,
   normally at http://127.0.0.1:8787/. It opens the default browser.
   If you prefer Chrome, copy that URL into Chrome.
4. Leave the console window open while playing. Press Ctrl+C (or close the
   console window) to stop it.

On macOS/Linux or from VS Code's terminal:
```sh
npm run build:seo
node scripts/demo-server.mjs
```

The launcher requires no npm install and no Cloudflare credentials. After the Bell
uses the internet to load its pinned Three.js dependency from jsDelivr; its soundtrack
and other assets are served locally. If port 8787 is occupied, the launcher prints
an available port instead.

## Change the demo

Open this folder in VS Code. Read [the code guide](docs/CODE_GUIDE.md).
Edit a game file in dist, save it, refresh, and restart the game. If you change
src/arcade.html or dist/game-pages.js, rerun the launcher to regenerate the pages.
Local files are served without caching. Changes to the local folder do not affect
GitHub until you commit and push them. Changes on the demo branch do not update main.

For example, tune the run/walk speeds in after-bell.js and the flashlight in
after-bell-renderer.js. Then run the simulation checks listed in the code guide.
To save experimental changes:
```sh
git add dist/after-bell.js
git commit -m "Experiment with player movement"
git push origin demo
```

To publish a successful change later, review and cherry-pick only the intended
gameplay changes into main. Do NOT merge the demo branch's launcher/setup commit:
it deliberately disables production cloud configuration. Never change production
Supabase settings for local experiments. Cloudflare may create a preview for a
non-production branch if previews are enabled, but the demo's cloud configuration
is blank even in that preview.
