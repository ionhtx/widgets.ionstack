/// <reference path="../pb_data/types.d.ts" />
// Demo layout (Dec 2026): demo.html is now an Elfsight-style shell (nav left,
// preview right, Coming Soon last) and must never show client branding.
// - Seeds a generic demo-coming-soon only if absent (existing records, incl.
//   the real client Coming Soon widget, are never touched).
// - Fixes the demo-reviews header average: placeholder cards are 5/5/4, so
//   the header should read 4.7, not 5.0. Only the demo-reviews record, and
//   only when its average is missing or still the old 5 default.
migrate((app) => {
  const widgets = app.findCollectionByNameOrId("widgets");

  try {
    app.findFirstRecordByData("widgets", "slug", "demo-coming-soon");
  } catch (_) {
    const r = new Record(widgets);
    r.set("slug", "demo-coming-soon");
    r.set("name", "Demo — Coming Soon");
    r.set("type", "coming-soon");
    r.set("settings", {
      kicker: "Launching this winter",
      title: "Almost",
      titleItalic: "there",
      body: "A second widget from the same code, configured only by its settings.",
      showDivider: false,
      accent: "#2f6f62",
      accentDark: "#1d4a41",
      headingFont: "Playfair Display",
      bodyFont: "DM Sans"
    });
    app.save(r);
  }

  try {
    const demo = app.findFirstRecordByData("widgets", "slug", "demo-reviews");
    // JSON fields come back as raw bytes in the JSVM; decode defensively.
    let s = demo.get("settings");
    if (s && typeof s === "object" && typeof s.length === "number" && !Array.isArray(s.reviews)) {
      try { s = String.fromCharCode.apply(null, Array.prototype.slice.call(s)); } catch (_) {}
    }
    if (typeof s === "string") { try { s = JSON.parse(s); } catch (_) { s = null; } }
    s = s && typeof s === "object" ? s : {};
    if (s.average === undefined || s.average === null || s.average === 5) {
      s.average = 4.7;
      demo.set("settings", s);
      app.save(demo);
    }
  } catch (_) { /* no demo-reviews record: nothing to fix */ }
}, (app) => {
  // No down migration: demo-coming-soon may have pre-existed this migration,
  // and reverting the demo average would reintroduce the inconsistency.
});
