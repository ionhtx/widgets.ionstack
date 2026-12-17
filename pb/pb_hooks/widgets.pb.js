/// <reference path="../pb_data/types.d.ts" />

// Editor login is ENABLED (TEMP_LOGIN_DISABLED = false, restored Dec 16 after
// a temporary testing disable). To disable again, change BOTH literals to
// `true` and redeploy (literals because PocketBase JSVM handlers can't see
// top-level variables). While true: the widgets collection API rules are opened
// (anyone with the editor URL can list/create/edit/delete widgets) and the
// editor skips its login screen. While false: the original superuser-only rules
// (null) are restored and the editor requires login again. Rules are applied on
// bootstrap and again on every /editor-auth.json request (the editor calls it
// before listing widgets), so a fresh database works too. Do NOT just
// revert/remove this block while the rules are open — flip the literals first
// and load the editor once so the rules are restored. PocketBase admin UI (/_/)
// auth and the reviews proxy allowlist are unaffected either way.
onBootstrap((e) => {
  const TEMP_LOGIN_DISABLED = false; // login enabled — see block comment above.
  e.next();
  try {
    const widgets = e.app.findCollectionByNameOrId("widgets");
    const rule = TEMP_LOGIN_DISABLED ? "" : null;
    if (widgets.listRule !== rule || widgets.viewRule !== rule ||
        widgets.createRule !== rule || widgets.updateRule !== rule ||
        widgets.deleteRule !== rule) {
      widgets.listRule = rule;
      widgets.viewRule = rule;
      widgets.createRule = rule;
      widgets.updateRule = rule;
      widgets.deleteRule = rule;
      e.app.save(widgets);
    }
  } catch (err) {
    // Fresh database: migrations haven't created the collection yet. The
    // /editor-auth.json handler below applies the rules on first editor load.
    console.log("TEMP_LOGIN_DISABLED: rules not applied on bootstrap:", err);
  }
});

// Tells the editor whether to skip its login screen, and makes sure the widgets
// API rules match the flag before the editor lists anything (see block above).
routerAdd("GET", "/editor-auth.json", (e) => {
  const TEMP_LOGIN_DISABLED = false; // login enabled — keep in sync with onBootstrap above.
  try {
    const widgets = e.app.findCollectionByNameOrId("widgets");
    const rule = TEMP_LOGIN_DISABLED ? "" : null;
    if (widgets.listRule !== rule || widgets.viewRule !== rule ||
        widgets.createRule !== rule || widgets.updateRule !== rule ||
        widgets.deleteRule !== rule) {
      widgets.listRule = rule;
      widgets.viewRule = rule;
      widgets.createRule = rule;
      widgets.updateRule = rule;
      widgets.deleteRule = rule;
      e.app.save(widgets);
    }
  } catch (err) {
    console.log("TEMP_LOGIN_DISABLED: could not apply widgets rules:", err);
    return e.json(500, { message: "Could not apply editor auth mode." });
  }
  e.response.header().set("Cache-Control", "no-cache");
  return e.json(200, { loginDisabled: TEMP_LOGIN_DISABLED });
});

// Password-reset email settings from environment (Dokploy), applied on every
// bootstrap so no mail credentials ever live in the repo or have to be typed
// into the PocketBase admin UI. Set PB_SMTP_HOST (+ PORT/USERNAME/PASSWORD/
// TLS/AUTH_METHOD), PB_MAIL_SENDER_ADDRESS/NAME and PB_APP_URL in Dokploy;
// without PB_SMTP_HOST, PocketBase mail settings are left untouched and
// reset emails will not send (PocketBase default: SMTP disabled).
onBootstrap((e) => {
  e.next();
  try {
    const host = $os.getenv("PB_SMTP_HOST");
    const appURL = $os.getenv("PB_APP_URL");
    if (!host && !appURL) return;
    const settings = e.app.settings();
    if (appURL) settings.meta.appURL = appURL.replace(/\/+$/, "");
    if (host) {
      settings.smtp.enabled = true;
      settings.smtp.host = host;
      settings.smtp.port = parseInt($os.getenv("PB_SMTP_PORT") || "587", 10);
      settings.smtp.username = $os.getenv("PB_SMTP_USERNAME") || "";
      settings.smtp.password = $os.getenv("PB_SMTP_PASSWORD") || "";
      settings.smtp.authMethod = $os.getenv("PB_SMTP_AUTH_METHOD") || "PLAIN";
      settings.smtp.tls = ($os.getenv("PB_SMTP_TLS") || "").toLowerCase() === "true";
      const sender = $os.getenv("PB_MAIL_SENDER_ADDRESS");
      if (sender) settings.meta.senderAddress = sender;
      const senderName = $os.getenv("PB_MAIL_SENDER_NAME");
      if (senderName) settings.meta.senderName = senderName;
    }
    e.app.save(settings);
  } catch (err) {
    console.log("mail settings from env not applied:", err);
  }
});

// Point superuser password-reset emails at the editor's own reset page
// instead of the PocketBase admin UI. The token is PocketBase's; the page
// posts it to /api/collections/_superusers/confirm-password-reset.
onMailerRecordPasswordResetSend((e) => {
  try {
    const token = e.meta && e.meta.token;
    if (token) {
      const base = ($os.getenv("PB_APP_URL") || e.app.settings().meta.appURL || "").replace(/\/+$/, "");
      const url = base + "/editor/reset.html?token=" + encodeURIComponent(token);
      e.message.subject = "Reset your ionstack widgets editor password";
      e.message.html = "<p>Someone requested a password reset for the ionstack widgets editor.</p>" +
        '<p><a href="' + url + '">Set a new password</a></p>' +
        "<p>If you did not request this, ignore this email — your password stays unchanged.</p>";
      e.message.text = "Someone requested a password reset for the ionstack widgets editor.\n\n" +
        "Set a new password: " + url + "\n\n" +
        "If you did not request this, ignore this email.";
    }
  } catch (err) {
    console.log("password reset mail rewrite failed:", err);
  }
  e.next();
}, "_superusers");

// Public, read-only settings endpoint used by platform.js: GET /w/<slug>.json -> { type, settings }
routerAdd("GET", "/w/{file}", (e) => {
  const slug = e.request.pathValue("file").replace(/\.json$/, "");
  if (!/^[a-z0-9-]+$/.test(slug)) return e.json(404, { message: "Not found." });

  let rec;
  try {
    rec = e.app.findFirstRecordByData("widgets", "slug", slug);
  } catch (_) {
    return e.json(404, { message: "Not found." });
  }

  // Always revalidate, so edits show up on the next page load.
  e.response.header().set("Cache-Control", "no-cache");
  return e.json(200, { type: rec.get("type"), settings: rec.get("settings") });
});

// Google Places reviews proxy: GET /reviews.json?place_id=<id>
// The API key lives only in the GOOGLE_PLACES_API_KEY env var (Dokploy), never in code
// or the browser. Without a key this returns 503 and the reviews widget keeps showing
// its curated reviews. Only Place IDs configured on a reviews widget are served, so the
// endpoint can't be used to burn quota on arbitrary places. Responses are cached in the
// reviews_cache collection for 6 hours (Places returns at most 5 reviews).
routerAdd("GET", "/reviews.json", (e) => {
  // JSON fields come back as raw bytes in the JSVM; decode defensively.
  const jsonField = (rec, name) => {
    let v = rec.get(name);
    if (v && typeof v === "object" && typeof v.length === "number" && !Array.isArray(v.reviews)) {
      try { v = String.fromCharCode.apply(null, Array.prototype.slice.call(v)); } catch (_) {}
    }
    if (typeof v === "string") { try { return JSON.parse(v); } catch (_) { return null; } }
    return v && typeof v === "object" ? v : null;
  };
  const placeId = e.request.url.query().get("place_id") || "";
  if (!/^[A-Za-z0-9_-]{10,255}$/.test(placeId)) return e.json(400, { message: "Invalid place_id." });

  const key = $os.getenv("GOOGLE_PLACES_API_KEY");
  if (!key) return e.json(503, { message: "Google reviews are not configured on the server." });

  // Allowlist: the Place ID must belong to a reviews widget with live fetch enabled.
  let allowed = false;
  try {
    const widgets = e.app.findRecordsByFilter("widgets", "type = 'reviews'", "", 500, 0);
    for (const w of widgets) {
      const s = jsonField(w, "settings");
      if (s && s.useGoogle && s.placeId === placeId) { allowed = true; break; }
    }
  } catch (_) {}
  if (!allowed) return e.json(404, { message: "Not found." });

  const TTL_MS = 6 * 60 * 60 * 1000;
  let cacheRec = null;
  try { cacheRec = e.app.findFirstRecordByData("reviews_cache", "place_id", placeId); } catch (_) {}
  if (cacheRec) {
    const fetchedAt = new Date(cacheRec.getString("fetched_at")).getTime();
    if (Date.now() - fetchedAt < TTL_MS) {
      const payload = jsonField(cacheRec, "payload");
      if (payload) {
        e.response.header().set("Cache-Control", "public, max-age=3600");
        return e.json(200, payload);
      }
    }
  }

  let res;
  try {
    res = $http.send({
      url: "https://places.googleapis.com/v1/places/" + encodeURIComponent(placeId),
      method: "GET",
      headers: {
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "id,displayName,rating,userRatingCount,googleMapsUri,reviews"
      },
      timeout: 10
    });
  } catch (_) {
    return e.json(502, { message: "Could not reach Google." });
  }
  if (res.statusCode !== 200 || !res.json) return e.json(502, { message: "Google Places request failed." });

  const p = res.json;
  const payload = {
    businessName: (p.displayName && p.displayName.text) || "",
    average: typeof p.rating === "number" ? p.rating : null,
    count: typeof p.userRatingCount === "number" ? p.userRatingCount : null,
    googleMapsUri: p.googleMapsUri || "",
    reviews: (p.reviews || []).map((r) => ({
      author: (r.authorAttribution && r.authorAttribution.displayName) || "",
      rating: typeof r.rating === "number" ? r.rating : 5,
      text: (r.text && r.text.text) || "",
      date: r.relativePublishTimeDescription || "",
      source: "Google"
    }))
  };

  try {
    if (!cacheRec) {
      cacheRec = new Record(e.app.findCollectionByNameOrId("reviews_cache"));
      cacheRec.set("place_id", placeId);
    }
    cacheRec.set("payload", payload);
    cacheRec.set("fetched_at", new Date().toISOString());
    e.app.save(cacheRec);
  } catch (_) { /* cache is best-effort */ }

  e.response.header().set("Cache-Control", "public, max-age=3600");
  return e.json(200, payload);
});
