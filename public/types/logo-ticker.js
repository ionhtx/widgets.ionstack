/* Widget type: logo-ticker — infinite scrolling row of logos (pause on hover, grayscale toggle). */
(function () {
IonWidgets.define("logo-ticker", {
  name: "Logo Ticker",
  schema: [
    { key: "heading", label: "Heading (optional)", type: "text", group: "Content", "default": "" },
    { key: "logos", label: "Logos", type: "list", group: "Content", itemLabel: "Logo", maxItems: 40,
      fields: [
        { key: "image", label: "Logo image URL", type: "url", "default": "" },
        { key: "alt", label: "Alt text (brand name)", type: "text", "default": "" },
        { key: "link", label: "Link (optional)", type: "url", "default": "" }
      ],
      "default": [
        { image: "https://widgets.ionstack.dev/demo/logo-1.svg", alt: "Demo logo 1", link: "" },
        { image: "https://widgets.ionstack.dev/demo/logo-2.svg", alt: "Demo logo 2", link: "" },
        { image: "https://widgets.ionstack.dev/demo/logo-3.svg", alt: "Demo logo 3", link: "" },
        { image: "https://widgets.ionstack.dev/demo/logo-4.svg", alt: "Demo logo 4", link: "" },
        { image: "https://widgets.ionstack.dev/demo/logo-5.svg", alt: "Demo logo 5", link: "" },
        { image: "https://widgets.ionstack.dev/demo/logo-6.svg", alt: "Demo logo 6", link: "" }
      ] },
    { key: "grayscale", label: "Grayscale logos (colour on hover)", type: "toggle", group: "Style", "default": true },
    { key: "pauseOnHover", label: "Pause on hover", type: "toggle", group: "Style", "default": true },
    { key: "duration", label: "Loop duration (seconds, lower = faster)", type: "number", group: "Style", min: 8, max: 180, "default": 32 },
    { key: "logoHeight", label: "Logo height (px)", type: "number", group: "Style", min: 20, max: 140, "default": 48 },
    { key: "gap", label: "Gap between logos (px)", type: "number", group: "Style", min: 8, max: 160, "default": 56 },
    { key: "background", label: "Background", type: "select", group: "Style",
      options: [["transparent", "Transparent"], ["#ffffff", "White"], ["#f6f6f4", "Light grey"], ["#101828", "Dark navy"]],
      "default": "transparent" },
    { key: "headingColor", label: "Heading colour", type: "color", group: "Style", "default": "#605d5d" },
    { key: "bodyFont", label: "Font", type: "font", group: "Style", "default": "Inter" }
  ],

  render: function (s, ui) {
    var logos = (s.logos || []).filter(function (l) { return l.image; });
    var css =
      ".lt{width:100%;padding:20px 0;background:" + s.background + ";font:400 16px/1.5 " + ui.font(s.bodyFont, "system-ui,sans-serif") + "}" +
      ".lt h3{margin:0 0 16px;text-align:center;font-size:12px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:" + s.headingColor + "}" +
      ".lt-view{overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}" +
      ".lt-track{display:flex;width:max-content;animation:lt-scroll " + s.duration + "s linear infinite}" +
      (s.pauseOnHover ? ".lt-view:hover .lt-track,.lt-view:focus-within .lt-track{animation-play-state:paused}" : "") +
      ".lt-set{display:flex;align-items:center;gap:" + s.gap + "px;padding-right:" + s.gap + "px}" +
      ".lt-set img{display:block;height:" + s.logoHeight + "px;width:auto;max-width:220px;object-fit:contain}" +
      (s.grayscale
        ? ".lt-set img{filter:grayscale(1);opacity:.65;transition:filter .25s,opacity .25s}.lt-set a:hover img,.lt-set a:focus-visible img{filter:none;opacity:1}"
        : "") +
      ".lt-set a{display:block;border-radius:4px}.lt-set a:focus-visible{outline:2px solid " + s.headingColor + ";outline-offset:3px}" +
      "@keyframes lt-scroll{to{transform:translateX(-50%)}}" +
      "@media (prefers-reduced-motion:reduce){.lt-track{animation:none;width:auto}.lt-view{overflow:visible;-webkit-mask-image:none;mask-image:none}.lt-set{flex-wrap:wrap;justify-content:center;padding-right:0}.lt-set[aria-hidden]{display:none}}";

    if (!logos.length) return { css: css, html: '<div class="lt"></div>' };

    function set(hidden) {
      var items = logos.map(function (l) {
        var img = '<img src="' + ui.esc(l.image) + '" alt="' + ui.esc(hidden ? "" : l.alt) + '" loading="lazy">';
        return l.link
          ? '<a href="' + ui.esc(l.link) + '" target="_blank" rel="noopener"' + (hidden ? ' tabindex="-1"' : "") + ">" + img + "</a>"
          : img;
      }).join("");
      return '<div class="lt-set"' + (hidden ? ' aria-hidden="true"' : "") + ">" + items + "</div>";
    }

    var html =
      '<div class="lt">' +
        (s.heading ? "<h3>" + ui.esc(s.heading) + "</h3>" : "") +
        '<div class="lt-view"><div class="lt-track">' + set(false) + set(true) + "</div></div>" +
      "</div>";
    return { css: css, html: html };
  }
});
})();
