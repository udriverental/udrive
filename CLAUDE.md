# rihladrive.com

UDrive's car rental website. Plain HTML, CSS and JavaScript, no framework and no build step. GitHub Pages serves this folder as it is, so a push to `main` is live within minutes, and **every file here, this one included, can be read by anyone**: never put passwords, client details or money figures in it.

## Where things are
- `index.html`: home page with the cars and the booking pop-up. `car.html`: one car. `book.html`: free cars for chosen dates.
- `app-cars.js`: brings the cars, prices, photos and busy days from the Fleeta app. To change a car, change it in the app, never here. (`cars-data.js` holds no cars any more, only shared helpers.)
- `follow-settings.js`: what is set in the app under Settings > Website (WhatsApp number, pickup places, languages, "Good to know").
- `car-names.js`: what a car is called on screen. Two cars with one name say their colour, which comes from the app.
- `trip.js`: the date picker. `motion.js` and `home-motion.js`: what moves. `good-to-know.js`: the end of a car link sent to a client. `visit.js`: counts visits by country only.
- **Made by a GitHub job, never edited by hand:** `c/` (the pages behind WhatsApp link previews), `sitemap.xml`, `site-settings.js`, and the airport pages `tirana-airport/`, `pristina-airport/`, `sq/`, `ar/`. To change them, change `build-share-pages.mjs`, and for the airport pages `build-airport-pages.mjs` (their words) or `index.html` (they are made from it).
- `make-og-images.mjs`: run by hand to redraw the preview pictures of the home and dates pages.
- Retired: `admin.html` (only a notice), and `cars/`, the photos of the first website: no page uses them.

## How to work here
- **Start from the live version.** The job pushes here on its own and this folder is often far behind: `git fetch`, then work in a temporary worktree of `origin/main`. Run `git pull --rebase` before pushing.
- Stage only your own files. `node_modules/` and old screenshots are part of the repo, so `git add -A` sweeps in junk.
- When a task I asked for is done and checked, commit and push without asking, then look at the live page. Changes you suggest yourself need my yes first.
- After changing `index.html`, run `node build-share-pages.mjs`: the airport pages are copies of it. It stops with a message when a part it fills in is gone.
- After changing a `.js` or `.css` file, raise its `?v=` number in every page that loads it, or phones keep the old one.
- The websites of other companies (`site-template/` in the fleeta repo) are a separate copy. A fix here does not reach them: tell me if it is needed there too. The brand logos on car photos (`app-cars.js` here, `site-core.js` there) change together.

## Checking
- `PORT=3100 node serve.mjs`, then `node screenshot.mjs http://localhost:3100 [label]` (phone size). Never open pages with `file:///`. Read the picture, fix what's off, and delete your test pictures.
- Look at phone size and a wide screen, in English, Albanian and Arabic (Arabic runs right to left).
- **The local copy talks to the real app.** Reserve on `book.html` puts a real request in the inbox, and searches there are counted. Block every non-GET request in test scripts.

## Rules that stay
- **Photo quality beats speed.** Never lower it to save weight. Use only the photo widths listed in `app-cars.js`.
- A car link sent to a client (`&focus=1`) shows only that car, with no contact button and no way to the other cars. This is on purpose.
- No `<meta http-equiv="refresh">` in the `c/` pages: it stops AI tools reading them.
- **Reviews are clients' own words**, sent by the owner. Never write one or make one nicer; a translation says that it is one.
- The cars on the first screen load their photos before anything else (`firstPhotos` in `index.html`). Don't add something that competes with them.
- A car with no price says "Ask for the price", never 0€.
- Text a visitor sees exists in all three languages. Write it the way we text customers.

## Look
- Follow the look the site has: dark background, orange `#EA5A1E`, Cormorant Garamond for headings, DM Sans for text, Cairo for Arabic. Real photos and the logos in `brand_assets/`, no placeholders.
- When I give a reference picture, match it exactly and add nothing.
- Animate only `transform` and `opacity`, never `transition: all`. Everything you can tap has hover, focus-visible and active states. Phones set to "reduce motion" get the page standing still.
