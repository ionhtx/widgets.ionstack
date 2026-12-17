/// <reference path="../pb_data/types.d.ts" />

// TEMPORARY Dec 16: login disabled for testing at owner's request — re-enable by
// changing BOTH `true` literals in this block to `false` and redeploying (this
// file only; they are literals because PocketBase JSVM handlers can't see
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
  const TEMP_LOGIN_DISABLED = true; // TEMPORARY Dec 16 — see block comment above.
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
  const TEMP_LOGIN_DISABLED = true; // TEMPORARY Dec 16 — keep in sync with onBootstrap above.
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
