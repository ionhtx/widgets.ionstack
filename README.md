# ionstack widgets

My own Elfsight-style embeddable widgets, served from https://widgets.ionstack.dev.

## Embed

```html
<script src="https://widgets.ionstack.dev/platform.js" async></script>
<div class="ion-widget" data-id="WIDGET_ID"></div>
```

Several widgets on one page share one `platform.js`. Old Zenotica embeds (`zenotica-coming-soon.js` + `<div class="zenotica-coming-soon">`) keep working through a shim. Edits saved in the editor show on the next page load, with no re-pasting.

## Editor

`https://widgets.ionstack.dev/editor/`: Elfsight-style shell — widget navigation and settings in the left column, live preview filling the right (desktop/mobile width, light/dark background). Log in ("Forgot password?" emails a reset link to `/editor/reset.html`, if SMTP is configured — see Deploy), pick or create a widget, **Save** (or Ctrl/Cmd+S) and **Copy embed code**. Duplicate and Delete are there too. PocketBase's own admin is at `/_/`.

## How it works

One container: [PocketBase](https://pocketbase.io) 0.39.10 (pinned in `Dockerfile`) stores widgets, handles the login and serves `public/`.

| Path | What it is |
|---|---|
| `public/platform.js` | Loader. Finds `.ion-widget` placeholders, fetches `/w/<id>.json`, loads `types/<type>.js` once and renders inside a Shadow DOM (host theme CSS can't leak in). Validates settings against the type's schema, loads Google Fonts, pauses SVG animation for reduced-motion visitors, and picks up placeholders that page builders insert later. |
| `public/types/<type>.js` | A widget type: `IonWidgets.define(name, { schema, render(settings, ui), mount? })`. The `schema` lists each setting (`text`, `textarea`, `toggle`, `color`, `url`, `number`, `select`, `font`, `datetime`, `list` — a repeatable list of items, each with its own sub-fields; the editor adds add/remove/reorder controls) with its default, and the editor builds its form from it. |
| `public/editor/` | The editor (plain HTML/CSS/JS). |
| `pb/pb_hooks/widgets.pb.js` | Public read-only endpoint `GET /w/<id>.json` → `{ type, settings }` (`no-cache`, CORS open), plus the Google Places proxy `GET /reviews.json?place_id=…` (below). |
| `pb/pb_migrations/` | Creates the `widgets` collection (slug, name, type, settings; API is superuser-only) and seeds the Zenotica and demo widgets. |
| `pb/entrypoint.sh` | Seeds the editor login from `PB_ADMIN_EMAIL` / `PB_ADMIN_PASSWORD` only if it doesn't exist yet (so password resets survive redeploys), then starts PocketBase. |
| `design/`, `docs/` | Original Claude Design export; kickoff brief and older deploy notes. |

### Add a widget type
1. Add `public/types/<id>.js` calling `IonWidgets.define("<id>", { name, schema, render })`. See `coming-soon.js`.
2. Add it to `TYPES` at the top of `public/editor/editor.js`.

## Widget types

- **Coming Soon** — headline, paragraph, optional email signup.
- **Logo Ticker** — infinite logo marquee (pause on hover, grayscale toggle, speed, logo height). Items: image URL, alt text, optional link. Respects `prefers-reduced-motion` (static wrapped row).
- **Slider** — hero slides (image, headline, text, CTA label + link) with arrows, dots, autoplay toggle/interval, swipe and keyboard support. Autoplay is off for reduced-motion visitors.
- **Reviews** — rating header (business, average, count, stars, “Write a review” link) + review cards from a curated list in settings. Optionally fetches live Google reviews: turn on “Fetch live Google reviews”, set the Google Place ID, and set `GOOGLE_PLACES_API_KEY` in the server environment (Dokploy). The key never reaches the browser; the proxy only serves Place IDs configured on a reviews widget and caches Google's response (max 5 reviews) for 6 hours in `reviews_cache`. With no key — or any Google error — the widget silently shows the curated reviews.

Demo widgets (`demo-logo-ticker`, `demo-slider`, `demo-reviews`, `demo-coming-soon`, placeholder content only, no client branding) are seeded by migration and shown on `/demo.html` in the same shell: types in the left navigation (Coming Soon last), only the selected widget in the preview pane; deep-link with a hash, e.g. `/demo.html#reviews`.

## Deploy on Dokploy
Application → Provider: GitHub `ionhtx/widgets.ionstack`, branch `main`, Build type: **Dockerfile**.
- **Environment:** `PB_ADMIN_EMAIL=…`, `PB_ADMIN_PASSWORD=…` (seeds the editor login on first start only; later changes to these do NOT change an existing login — use Forgot password, or force-reset in the Dokploy terminal: `/pb/pocketbase superuser upsert <email> <new-password> --dir=/pb/pb_data`).
- **Password-reset email (optional, needed for Forgot password):** `PB_SMTP_HOST=…`, `PB_SMTP_PORT=587`, `PB_SMTP_USERNAME=…`, `PB_SMTP_PASSWORD=…`, `PB_SMTP_TLS=false` (`true` for port 465), `PB_MAIL_SENDER_ADDRESS=…`, `PB_MAIL_SENDER_NAME=ionstack widgets`, `PB_APP_URL=https://widgets.ionstack.dev`. Applied from env on every start; without `PB_SMTP_HOST` no reset email is sent.
- **Optional:** `GOOGLE_PLACES_API_KEY=…` enables live Google reviews for Reviews widgets (see above). Without it, Reviews uses curated reviews only.
- **Volume:** mount a volume at `/pb/pb_data`. It holds the database, and without it widgets are lost on redeploy.
- **Domain:** `widgets.ionstack.dev`, container port **8090**, HTTPS on.

## Run locally
```bash
mkdir -p bin && curl -sSL https://github.com/pocketbase/pocketbase/releases/download/v0.39.10/pocketbase_0.39.10_linux_amd64.zip -o /tmp/pb.zip && unzip -o /tmp/pb.zip pocketbase -d bin
PB_ADMIN_EMAIL=you@example.com PB_ADMIN_PASSWORD=change-me-123 ./dev.sh   # http://127.0.0.1:8090/editor/
```
`public/demo.html` is the demo shell described above.

## Roadmap (lean: each step ends in a working demo)
1. **Loader + widget format.** Coming Soon is type #1. ✅
2. **PocketBase + editor with live preview.** ✅
3. **Phase 1 types:** logo ticker, slider, reviews (+ editor list field, Google Places proxy). ✅
4. **Next:** translator, AI assistant, Instagram feed (replacing the remaining Elfsight widgets); promo widgets (banner/top bar, popup, countdown) after that.

Out of scope: form/lead-capture widgets (the site builder handles those), client accounts, billing.
