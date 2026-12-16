/// <reference path="../pb_data/types.d.ts" />
// Phase 1 (Dec 2026): reviews_cache collection for the Google Places proxy, plus demo
// widgets for the three new types (logo-ticker, slider, reviews) so they can be previewed
// on /demo.html and in the editor. Demo settings are placeholders only — no real logos,
// slides or testimonials. Existing widgets are never touched: demos seed only if absent.
migrate((app) => {
  try {
    app.findCollectionByNameOrId("reviews_cache");
  } catch (_) {
    const cache = new Collection({
      type: "base",
      name: "reviews_cache",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "place_id", type: "text", required: true, max: 255 },
        { name: "payload", type: "json", maxSize: 200000 },
        { name: "fetched_at", type: "text", max: 64 },
        { name: "created", type: "autodate", onCreate: true },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true }
      ],
      indexes: ["CREATE UNIQUE INDEX idx_reviews_cache_place ON reviews_cache (place_id)"]
    });
    app.save(cache);
  }

  const widgets = app.findCollectionByNameOrId("widgets");
  const seed = [
    { slug: "demo-logo-ticker", name: "Demo — Logo Ticker", type: "logo-ticker", settings: { heading: "Demo logos" } },
    { slug: "demo-slider", name: "Demo — Slider", type: "slider", settings: {} },
    { slug: "demo-reviews", name: "Demo — Reviews", type: "reviews", settings: {} }
  ];
  seed.forEach((w) => {
    try {
      app.findFirstRecordByData("widgets", "slug", w.slug);
    } catch (_) {
      const r = new Record(widgets);
      r.set("slug", w.slug);
      r.set("name", w.name);
      r.set("type", w.type);
      r.set("settings", w.settings);
      app.save(r);
    }
  });
}, (app) => {
  ["demo-logo-ticker", "demo-slider", "demo-reviews"].forEach((slug) => {
    try { app.delete(app.findFirstRecordByData("widgets", "slug", slug)); } catch (_) {}
  });
  try { app.delete(app.findCollectionByNameOrId("reviews_cache")); } catch (_) {}
});
