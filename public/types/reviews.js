/* Widget type: reviews — rating header + review cards.
 * Works fully from the curated list below. If "Fetch live Google reviews" is on and a
 * Place ID is set, mount() asks our server proxy (GET /reviews.json?place_id=…) and swaps
 * in Google's data; any failure (no API key on the server, quota, network) silently keeps
 * the curated reviews, so the widget never shows a broken box. */
(function () {
IonWidgets.define("reviews", {
  name: "Reviews",
  schema: [
    { key: "heading", label: "Heading (optional)", type: "text", group: "Content", "default": "What clients say" },
    { key: "businessName", label: "Business name", type: "text", group: "Content", "default": "Demo Business" },
    { key: "average", label: "Average rating (0–5)", type: "number", group: "Content", min: 0, max: 5, step: 0.1, "default": 4.7 },
    { key: "totalCount", label: "Total review count", type: "number", group: "Content", min: 0, max: 100000, "default": 3 },
    { key: "writeReviewUrl", label: "“Write a review” link (optional)", type: "url", group: "Content", "default": "" },
    { key: "sourceLabel", label: "Source label", type: "text", group: "Content", "default": "Google" },
    { key: "reviews", label: "Curated reviews (shown unless live Google data loads)", type: "list", group: "Content", itemLabel: "Review", maxItems: 24,
      fields: [
        { key: "author", label: "Author", type: "text", "default": "" },
        { key: "rating", label: "Rating (1–5)", type: "number", min: 1, max: 5, step: 1, "default": 5 },
        { key: "text", label: "Review text", type: "textarea", "default": "" },
        { key: "date", label: "Date (as shown, e.g. “2 weeks ago”)", type: "text", "default": "" },
        { key: "source", label: "Source (blank = source label above)", type: "text", "default": "" }
      ],
      "default": [
        { author: "Demo Reviewer 1", rating: 5, text: "Placeholder review text for layout preview only — replace with a real, approved review in the editor.", date: "Demo", source: "" },
        { author: "Demo Reviewer 2", rating: 5, text: "Second placeholder card, so the grid and spacing can be judged before real reviews are added.", date: "Demo", source: "" },
        { author: "Demo Reviewer 3", rating: 4, text: "Third placeholder card. Nothing here is a real client testimonial.", date: "Demo", source: "" }
      ] },
    { key: "useGoogle", label: "Fetch live Google reviews (needs Place ID + server API key)", type: "toggle", group: "Google", "default": false },
    { key: "placeId", label: "Google Place ID", type: "text", group: "Google", "default": "" },
    { key: "accent", label: "Accent / button colour", type: "color", group: "Style", "default": "#f97316" },
    { key: "starColor", label: "Star colour", type: "color", group: "Style", "default": "#f59e0b" },
    { key: "ink", label: "Text colour", type: "color", group: "Style", "default": "#1f1f1d" },
    { key: "cardBackground", label: "Card background", type: "color", group: "Style", "default": "#ffffff" },
    { key: "headingFont", label: "Heading font", type: "font", group: "Style", "default": "Inter" },
    { key: "bodyFont", label: "Body font", type: "font", group: "Style", "default": "Inter" }
  ],

  render: function (s, ui) {
    return { css: css(s, ui), html: build(s, ui, null) };
  },

  mount: function (root, s, ui) {
    if (!s.useGoogle || !s.placeId) return null;
    var cancelled = false;
    fetch(ui.base + "reviews.json?place_id=" + encodeURIComponent(s.placeId), { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("reviews proxy " + r.status); return r.json(); })
      .then(function (data) {
        if (cancelled || !data || !Array.isArray(data.reviews) || !data.reviews.length) return;
        var box = root.querySelector(".rv");
        if (box) box.outerHTML = build(s, ui, data);
      })
      .catch(function () { /* keep curated reviews */ });
    return function destroy() { cancelled = true; };
  }
});

function stars(rating, ui) {
  var full = Math.round(Math.max(0, Math.min(5, rating || 0)));
  var out = "";
  for (var i = 1; i <= 5; i++) out += '<span class="rv-star' + (i <= full ? " on" : "") + '" aria-hidden="true">★</span>';
  return '<span class="rv-stars" role="img" aria-label="Rated ' + ui.esc(String(rating)) + ' out of 5">' + out + "</span>";
}

function build(s, ui, live) {
  var business = (live && live.businessName) || s.businessName;
  var average = live && typeof live.average === "number" ? live.average : s.average;
  var count = live && typeof live.count === "number" ? live.count : s.totalCount;
  var writeUrl = s.writeReviewUrl || (live && live.googleMapsUri) || "";
  var reviews = live ? live.reviews : (s.reviews || []).filter(function (r) { return r.author || r.text; });

  var header =
    '<div class="rv-head">' +
      (s.heading ? "<h3>" + ui.esc(s.heading) + "</h3>" : "") +
      '<div class="rv-summary">' +
        (business ? '<span class="rv-biz">' + ui.esc(business) + "</span>" : "") +
        stars(average, ui) +
        '<span class="rv-avg">' + ui.esc(average.toFixed(1)) + "</span>" +
        (count ? '<span class="rv-count">(' + ui.esc(String(count)) + " reviews" + (s.sourceLabel ? " on " + ui.esc(s.sourceLabel) : "") + ")</span>" : "") +
      "</div>" +
      (writeUrl ? '<a class="rv-write" href="' + ui.esc(writeUrl) + '" target="_blank" rel="noopener">Write a review</a>' : "") +
    "</div>";

  var cards = reviews.map(function (r) {
    var initial = (r.author || "?").trim().charAt(0).toUpperCase() || "?";
    var meta = [r.date, r.source || s.sourceLabel].filter(Boolean).join(" · ");
    return '<article class="rv-card">' +
      '<div class="rv-who"><span class="rv-ava" aria-hidden="true">' + ui.esc(initial) + "</span>" +
        '<span class="rv-name">' + ui.esc(r.author) + (meta ? '<small>' + ui.esc(meta) + "</small>" : "") + "</span></div>" +
      stars(r.rating, ui) +
      (r.text ? "<p>" + ui.text(r.text) + "</p>" : "") +
    "</article>";
  }).join("");

  return '<div class="rv">' + header + (cards ? '<div class="rv-grid">' + cards + "</div>" : "") + "</div>";
}

function css(s, ui) {
  var hf = ui.font(s.headingFont, "system-ui,sans-serif"), bf = ui.font(s.bodyFont, "system-ui,sans-serif");
  return ".rv{width:100%;padding:24px 16px;color:" + s.ink + ";font:400 15px/1.55 " + bf + "}" +
    ".rv-head{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin-bottom:18px}" +
    ".rv-head h3{margin:0;font-family:" + hf + ";font-size:clamp(22px,3vw,30px);line-height:1.15;width:100%}" +
    ".rv-summary{display:flex;flex-wrap:wrap;align-items:center;gap:8px}" +
    ".rv-biz{font-weight:700}.rv-avg{font-weight:700}.rv-count{opacity:.65}" +
    ".rv-stars{display:inline-flex;gap:1px;font-size:17px;line-height:1}" +
    ".rv-star{color:rgba(127,127,127,.35)}.rv-star.on{color:" + s.starColor + "}" +
    ".rv-write{margin-left:auto;padding:9px 18px;border-radius:8px;background:" + s.accent + ";color:#fff;font-weight:600;text-decoration:none}" +
    ".rv-write:hover{filter:brightness(1.08)}.rv-write:focus-visible{outline:2px solid " + s.accent + ";outline-offset:2px}" +
    ".rv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}" +
    ".rv-card{background:" + s.cardBackground + ";border:1px solid rgba(127,127,127,.22);border-radius:12px;padding:18px;display:flex;flex-direction:column;gap:10px}" +
    ".rv-card p{margin:0;text-wrap:pretty}" +
    ".rv-who{display:flex;align-items:center;gap:10px}" +
    ".rv-ava{flex:none;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:" + s.accent + ";color:#fff;font-weight:700}" +
    ".rv-name{font-weight:600;line-height:1.25}.rv-name small{display:block;font-weight:400;opacity:.6}";
}
})();
