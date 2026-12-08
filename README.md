# Sports Slash Arena

An original sports-themed swipe arcade game built with HTML, CSS and vanilla JavaScript.

## Play locally
1. Download and extract the project ZIP.
2. Open `index.html` in a modern browser (Chrome, Edge, Firefox or Safari).
3. Press **START MATCH**.
4. Drag the mouse or swipe your finger across the sports balls.

No installation, Node.js, server, account, external API key or backend is required.

## Gameplay
- Slice footballs, cricket balls, volleyballs, baseballs, shuttlecocks, tennis balls, ping-pong balls and golf balls.
- Avoid the red-fused **BOMB** and the metallic **DANGER** iron ball. Touching either hazard costs one life.
- Missing a sports ball also costs one life.
- Build combos to increase your score multiplier.
- The match lasts 60 seconds and has three lives.
- The arena gets faster every 12 seconds. Spawn intervals shorten, launch speed increases and hazards become more common as the level rises.
- Your personal best is stored in your browser using localStorage.

## Project files
- `index.html` — page structure and game UI
- `styles.css` — responsive modern interface
- `game.js` — canvas rendering, physics, scoring, controls and rising difficulty
- `assets/favicon.svg` — project icon
- `.nojekyll` — GitHub Pages helper

## Publish with GitHub Pages
1. Create a new GitHub repository.
2. Upload all files and folders from this project into the repository root. Keep `index.html`, `styles.css`, and `game.js` together.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch `main` and folder `/(root)`, then save.
6. Wait for GitHub Pages to publish the site and open the generated URL.

The project uses no build step. Keep the folder structure unchanged when uploading.
