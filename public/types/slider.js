/* Widget type: slider — hero slides with headline, text and CTA; arrows, dots, optional autoplay. */
(function () {
IonWidgets.define("slider", {
  name: "Slider",
  schema: [
    { key: "slides", label: "Slides", type: "list", group: "Content", itemLabel: "Slide", maxItems: 12,
      fields: [
        { key: "image", label: "Image URL", type: "url", "default": "" },
        { key: "headline", label: "Headline", type: "text", "default": "" },
        { key: "text", label: "Text", type: "textarea", "default": "" },
        { key: "ctaLabel", label: "Button label", type: "text", "default": "" },
        { key: "ctaLink", label: "Button link", type: "url", "default": "" }
      ],
      "default": [
        { image: "https://widgets.ionstack.dev/demo/slide-1.svg", headline: "Demo headline one", text: "Placeholder slide — replace the image, headline and text in the editor.", ctaLabel: "Demo button", ctaLink: "https://example.com" },
        { image: "https://widgets.ionstack.dev/demo/slide-2.svg", headline: "Demo headline two", text: "Second placeholder slide, to show the arrows, dots and autoplay.", ctaLabel: "", ctaLink: "" },
        { image: "https://widgets.ionstack.dev/demo/slide-3.svg", headline: "Demo headline three", text: "", ctaLabel: "Demo button", ctaLink: "https://example.com" }
      ] },
    { key: "autoplay", label: "Autoplay", type: "toggle", group: "Behaviour", "default": true },
    { key: "interval", label: "Autoplay interval (seconds)", type: "number", group: "Behaviour", min: 2, max: 30, "default": 6 },
    { key: "showArrows", label: "Show arrows", type: "toggle", group: "Behaviour", "default": true },
    { key: "showDots", label: "Show dots", type: "toggle", group: "Behaviour", "default": true },
    { key: "height", label: "Height (px)", type: "number", group: "Style", min: 240, max: 900, "default": 520 },
    { key: "radius", label: "Corner radius (px)", type: "number", group: "Style", min: 0, max: 48, "default": 12 },
    { key: "accent", label: "Button colour", type: "color", group: "Style", "default": "#f97316" },
    { key: "headingFont", label: "Heading font", type: "font", group: "Style", "default": "Inter" },
    { key: "bodyFont", label: "Body font", type: "font", group: "Style", "default": "Inter" }
  ],

  render: function (s, ui) {
    var slides = (s.slides || []).filter(function (sl) { return sl.image || sl.headline; });
    var hf = ui.font(s.headingFont, "system-ui,sans-serif"), bf = ui.font(s.bodyFont, "system-ui,sans-serif");
    var css =
      ".sl{position:relative;width:100%;height:" + s.height + "px;max-height:92vh;border-radius:" + s.radius + "px;overflow:hidden;background:#101828;color:#fff;font:400 16px/1.55 " + bf + "}" +
      ".sl-slide{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity .6s ease,visibility .6s}" +
      ".sl-slide.on{opacity:1;visibility:visible}" +
      ".sl-slide img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}" +
      ".sl-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,12,24,.72),rgba(8,12,24,.25) 60%,transparent)}" +
      ".sl-copy{position:relative;height:100%;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:14px;padding:clamp(24px,6vw,72px);max-width:680px}" +
      ".sl-copy h2{margin:0;font-family:" + hf + ";font-size:clamp(30px,5vw,52px);line-height:1.08;font-weight:700;text-wrap:balance}" +
      ".sl-copy p{margin:0;font-size:clamp(15px,2vw,19px);color:rgba(255,255,255,.9);text-wrap:pretty}" +
      ".sl-cta{display:inline-block;margin-top:6px;padding:12px 24px;border-radius:8px;background:" + s.accent + ";color:#fff;font-weight:600;text-decoration:none}" +
      ".sl-cta:hover{filter:brightness(1.08)}.sl-cta:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
      ".sl-arrow{position:absolute;top:50%;transform:translateY(-50%);z-index:2;width:44px;height:44px;border:0;border-radius:50%;background:rgba(8,12,24,.45);color:#fff;font-size:22px;line-height:1;cursor:pointer;-webkit-appearance:none;appearance:none}" +
      ".sl-arrow:hover{background:rgba(8,12,24,.7)}.sl-arrow:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
      ".sl-prev{left:16px}.sl-next{right:16px}" +
      ".sl-dots{position:absolute;left:0;right:0;bottom:18px;z-index:2;display:flex;justify-content:center;gap:8px}" +
      ".sl-dot{width:10px;height:10px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.45);cursor:pointer;-webkit-appearance:none;appearance:none}" +
      ".sl-dot.on{background:#fff}.sl-dot:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
      "@media (prefers-reduced-motion:reduce){.sl-slide{transition:none}}";

    if (!slides.length) return { css: css, html: '<div class="sl"></div>' };

    var many = slides.length > 1;
    var html =
      '<div class="sl" role="region" aria-roledescription="carousel" aria-label="Slideshow">' +
        slides.map(function (sl, i) {
          return '<div class="sl-slide' + (i === 0 ? " on" : "") + '" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + " of " + slides.length + '">' +
            (sl.image ? '<img src="' + ui.esc(sl.image) + '" alt=""' + (i ? ' loading="lazy"' : "") + ">" : "") +
            '<div class="sl-shade"></div>' +
            '<div class="sl-copy">' +
              (sl.headline ? "<h2>" + ui.esc(sl.headline) + "</h2>" : "") +
              (sl.text ? "<p>" + ui.text(sl.text) + "</p>" : "") +
              (sl.ctaLabel && sl.ctaLink ? '<a class="sl-cta" href="' + ui.esc(sl.ctaLink) + '">' + ui.esc(sl.ctaLabel) + "</a>" : "") +
            "</div></div>";
        }).join("") +
        (many && s.showArrows
          ? '<button class="sl-arrow sl-prev" type="button" aria-label="Previous slide">‹</button>' +
            '<button class="sl-arrow sl-next" type="button" aria-label="Next slide">›</button>'
          : "") +
        (many && s.showDots
          ? '<div class="sl-dots">' + slides.map(function (_, i) {
              return '<button class="sl-dot' + (i === 0 ? " on" : "") + '" type="button" aria-label="Go to slide ' + (i + 1) + '"></button>';
            }).join("") + "</div>"
          : "") +
      "</div>";
    return { css: css, html: html };
  },

  mount: function (root, s) {
    var box = root.querySelector(".sl");
    var slides = root.querySelectorAll(".sl-slide");
    if (!box || slides.length < 2) return null;
    var dots = root.querySelectorAll(".sl-dot");
    var idx = 0, timer = null;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function show(n) {
      idx = (n + slides.length) % slides.length;
      for (var i = 0; i < slides.length; i++) slides[i].classList.toggle("on", i === idx);
      for (var j = 0; j < dots.length; j++) dots[j].classList.toggle("on", j === idx);
    }
    function play() {
      stop();
      if (s.autoplay && !reduced) timer = setInterval(function () { show(idx + 1); }, Math.max(2, s.interval) * 1000);
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }

    var prev = root.querySelector(".sl-prev"), next = root.querySelector(".sl-next");
    function onPrev() { show(idx - 1); play(); }
    function onNext() { show(idx + 1); play(); }
    if (prev) prev.addEventListener("click", onPrev);
    if (next) next.addEventListener("click", onNext);
    var dotHandlers = [];
    for (var d = 0; d < dots.length; d++) {
      (function (n) {
        var h = function () { show(n); play(); };
        dotHandlers.push(h);
        dots[d].addEventListener("click", h);
      })(d);
    }
    function onKey(ev) {
      if (ev.key === "ArrowLeft") onPrev();
      else if (ev.key === "ArrowRight") onNext();
    }
    box.addEventListener("keydown", onKey);
    box.addEventListener("mouseenter", stop);
    box.addEventListener("mouseleave", play);
    box.addEventListener("focusin", stop);
    box.addEventListener("focusout", play);

    var touchX = null;
    function onTouchStart(ev) { touchX = ev.changedTouches[0].clientX; }
    function onTouchEnd(ev) {
      if (touchX == null) return;
      var dx = ev.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 40) { show(idx + (dx < 0 ? 1 : -1)); play(); }
    }
    box.addEventListener("touchstart", onTouchStart, { passive: true });
    box.addEventListener("touchend", onTouchEnd, { passive: true });

    play();
    return function destroy() {
      stop();
      box.removeEventListener("keydown", onKey);
      box.removeEventListener("mouseenter", stop);
      box.removeEventListener("mouseleave", play);
      box.removeEventListener("focusin", stop);
      box.removeEventListener("focusout", play);
      box.removeEventListener("touchstart", onTouchStart);
      box.removeEventListener("touchend", onTouchEnd);
    };
  }
});
})();
