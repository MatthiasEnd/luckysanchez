# Lucky Sanchez Mobile (PWA)

Installable, offline-ready mobile web version of **Lucky Sanchez** — built to host directly on **GitHub Pages**.

## What's included
- Full 52-level HTML5 Canvas 2D game (levels `0–49`, `Grand Finale` level `50`, and bonus `USA` level `51`)
- Bilingual **English / German** toggle (`DE`/`EN`)
- **Touch controls**: swipe-only by default (cleanest board); toggle the **D-Pad** ON to place it in the **left side margin outside the board** in landscape so thumbs never cover tiles
- **Full multi-step Undo stack** (reverts position, stones, invisible stones, nachos, tequila, key, goal, score, and drunk level)
- **Sequential progression** starting at Level 0 (beating Level 50 reveals secret Bonus Level 51 `USA`; `Unlock All` button included)
- Full-screen **Rotate to landscape** blocker in portrait on phones (auto-pauses game timer/lasers)
- Tight **Web Audio API** sound effects + subtle Android haptic feedback
- **PWA manifest, app icons, and offline service worker** (`manifest.json`, `sw.js`, `assets/icons/`)
- `.nojekyll` included for clean GitHub Pages serving

## Deploy to GitHub Pages
1. Create a new GitHub repository (e.g. `luckysanchezmobile`) and push the **contents of this folder** to `main`.
2. In the repository on GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `/ (root)` → Save**.
3. Wait ~1 minute for GitHub to publish `https://<your-username>.github.io/<repo-name>/`.
4. Open that URL on your phone:
   - **iPhone (Safari):** tap **Share → Add to Home Screen**
   - **Android (Chrome):** tap the **Install** button in the top-right menu bar (or **⋮ → Install app**)

## Test locally on your phone (same Wi-Fi)
```bash
python3 -m http.server 8000 --bind 0.0.0.0
```
Then open `http://<your-mac-ip>:8000` on your phone. *(Note: Service Worker / offline install requires HTTPS such as GitHub Pages or `localhost`.)*

## Updating sprites or code
When you update images or JS after deploying, bump `CACHE_NAME` in `sw.js` (e.g. `'lucky-sanchez-v2'`) so installed phones automatically pick up the new version.
